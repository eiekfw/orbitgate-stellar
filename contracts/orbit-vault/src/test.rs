#![cfg(test)]

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger as _},
    token::{Client as TokenClient, StellarAssetClient},
    vec, Address, BytesN, Env, Symbol,
};

fn setup_env() -> (
    Env,
    OrbitGateVaultClient<'static>,
    Address,
    Address,
    Address,
    Address,
    Address,
) {
    let env = Env::default();
    env.mock_all_auths();

    let contract_id = env.register(OrbitGateVault, ());
    let client = OrbitGateVaultClient::new(&env, &contract_id);

    let token_admin = Address::generate(&env);
    let token_contract = env.register_stellar_asset_contract_v2(token_admin);
    let token_addr = token_contract.address();
    let token_sac = StellarAssetClient::new(&env, &token_addr);

    let owner = Address::generate(&env);
    let agent = Address::generate(&env);
    let provider_a = Address::generate(&env);
    let rogue_provider = Address::generate(&env);

    // Mint 1000 XLM (in stroops: 1 XLM = 10_000_000 stroops) to owner
    token_sac.mint(&owner, &10_000_000_000i128);

    (
        env,
        client,
        token_addr,
        owner,
        agent,
        provider_a,
        rogue_provider,
    )
}

fn invoice(env: &Env, seed: u8) -> BytesN<32> {
    BytesN::from_array(env, &[seed; 32])
}

#[test]
fn test_create_vault_and_compliant_x402_payment() {
    let (env, client, token_addr, owner, agent, provider_a, _) = setup_env();
    let token = TokenClient::new(&env, &token_addr);

    let allowlist = vec![&env, provider_a.clone()];
    let vault_id = client.create_vault(
        &owner,
        &agent,
        &token_addr,
        &20_000_000i128,  // max 2 XLM per call
        &100_000_000i128, // max 10 XLM per window
        &100u32,          // 100 ledgers window
        &allowlist,
        &500_000_000i128, // deposit 50 XLM
    );

    assert_eq!(vault_id, 1);
    assert_eq!(client.get_vault_count(), 1);
    assert_eq!(token.balance(&client.address), 500_000_000i128);

    let inv1 = invoice(&env, 1);
    let receipt = client.pay_x402(
        &agent,
        &vault_id,
        &inv1,
        &provider_a,
        &5_000_000i128, // 0.5 XLM
        &Symbol::new(&env, "fx_oracle"),
    );

    assert_eq!(receipt.vault_id, 1);
    assert_eq!(receipt.amount, 5_000_000i128);
    assert_eq!(receipt.recipient, provider_a);
    assert_eq!(token.balance(&provider_a), 5_000_000i128);

    let vault = client.get_vault(&vault_id);
    assert_eq!(vault.balance, 495_000_000i128);
    assert_eq!(vault.spent_in_window, 5_000_000i128);
    assert_eq!(vault.tx_count, 1);

    let fetched = client.get_receipt(&vault_id, &inv1).unwrap();
    assert_eq!(fetched, receipt);
    assert_eq!(client.get_vault_receipts(&vault_id).len(), 1);
}

#[test]
fn test_blocks_per_call_cap_violation() {
    let (env, client, token_addr, owner, agent, provider_a, _) = setup_env();
    let allowlist = vec![&env, provider_a.clone()];

    let vault_id = client.create_vault(
        &owner,
        &agent,
        &token_addr,
        &20_000_000i128,  // 2 XLM cap
        &100_000_000i128, // 10 XLM budget
        &100u32,
        &allowlist,
        &500_000_000i128,
    );

    // Attempt 50 XLM payment (exceeds 2 XLM cap)
    let res = client.try_pay_x402(
        &agent,
        &vault_id,
        &invoice(&env, 2),
        &provider_a,
        &500_000_000i128,
        &Symbol::new(&env, "rogue_drain"),
    );
    assert_eq!(res, Err(Ok(VaultError::ExceedsPerCallCap)));

    // Vault balance remains completely untouched
    assert_eq!(client.get_vault(&vault_id).balance, 500_000_000i128);
}

#[test]
fn test_blocks_unlisted_recipient() {
    let (env, client, token_addr, owner, agent, provider_a, rogue_provider) = setup_env();
    let allowlist = vec![&env, provider_a.clone()];

    let vault_id = client.create_vault(
        &owner,
        &agent,
        &token_addr,
        &20_000_000i128,
        &100_000_000i128,
        &100u32,
        &allowlist,
        &500_000_000i128,
    );

    let res = client.try_pay_x402(
        &agent,
        &vault_id,
        &invoice(&env, 3),
        &rogue_provider,
        &5_000_000i128,
        &Symbol::new(&env, "rogue_api"),
    );
    assert_eq!(res, Err(Ok(VaultError::RecipientNotAllowlisted)));
}

#[test]
fn test_blocks_invoice_replay_attack() {
    let (env, client, token_addr, owner, agent, provider_a, _) = setup_env();
    let allowlist = vec![&env, provider_a.clone()];

    let vault_id = client.create_vault(
        &owner,
        &agent,
        &token_addr,
        &20_000_000i128,
        &100_000_000i128,
        &100u32,
        &allowlist,
        &500_000_000i128,
    );

    let dup_invoice = invoice(&env, 42);
    client.pay_x402(
        &agent,
        &vault_id,
        &dup_invoice,
        &provider_a,
        &5_000_000i128,
        &Symbol::new(&env, "kyb"),
    );

    let res = client.try_pay_x402(
        &agent,
        &vault_id,
        &dup_invoice,
        &provider_a,
        &5_000_000i128,
        &Symbol::new(&env, "kyb"),
    );
    assert_eq!(res, Err(Ok(VaultError::InvoiceAlreadyPaid)));
}

#[test]
fn test_window_budget_enforcement_and_rolling_reset() {
    let (env, client, token_addr, owner, agent, provider_a, _) = setup_env();
    let allowlist = vec![&env, provider_a.clone()];

    let vault_id = client.create_vault(
        &owner,
        &agent,
        &token_addr,
        &20_000_000i128, // 2 XLM per call
        &30_000_000i128, // 3 XLM per 50-ledger window
        &50u32,
        &allowlist,
        &500_000_000i128,
    );

    client.pay_x402(
        &agent,
        &vault_id,
        &invoice(&env, 10),
        &provider_a,
        &20_000_000i128,
        &Symbol::new(&env, "fx"),
    );

    // Second 2 XLM call exceeds 3 XLM window budget
    let blocked = client.try_pay_x402(
        &agent,
        &vault_id,
        &invoice(&env, 11),
        &provider_a,
        &20_000_000i128,
        &Symbol::new(&env, "fx"),
    );
    assert_eq!(blocked, Err(Ok(VaultError::ExceedsWindowBudget)));

    // Advance ledger past 50-ledger window -> budget resets automatically
    env.ledger().with_mut(|li| {
        li.sequence_number += 51;
    });

    let receipt = client.pay_x402(
        &agent,
        &vault_id,
        &invoice(&env, 11),
        &provider_a,
        &20_000_000i128,
        &Symbol::new(&env, "fx"),
    );
    assert_eq!(receipt.amount, 20_000_000i128);
    assert_eq!(client.get_vault(&vault_id).spent_in_window, 20_000_000i128);
}

#[test]
fn test_emergency_freeze_kill_switch() {
    let (env, client, token_addr, owner, agent, provider_a, _) = setup_env();
    let allowlist = vec![&env, provider_a.clone()];

    let vault_id = client.create_vault(
        &owner,
        &agent,
        &token_addr,
        &20_000_000i128,
        &100_000_000i128,
        &100u32,
        &allowlist,
        &500_000_000i128,
    );

    assert!(client.set_frozen(&owner, &vault_id, &true));

    let blocked = client.try_pay_x402(
        &agent,
        &vault_id,
        &invoice(&env, 20),
        &provider_a,
        &5_000_000i128,
        &Symbol::new(&env, "fx"),
    );
    assert_eq!(blocked, Err(Ok(VaultError::VaultFrozen)));

    assert!(!client.set_frozen(&owner, &vault_id, &false));

    let ok_receipt = client.pay_x402(
        &agent,
        &vault_id,
        &invoice(&env, 20),
        &provider_a,
        &5_000_000i128,
        &Symbol::new(&env, "fx"),
    );
    assert_eq!(ok_receipt.amount, 5_000_000i128);
}

#[test]
fn test_agent_cannot_withdraw_or_change_policy() {
    let (env, client, token_addr, owner, agent, provider_a, rogue_provider) = setup_env();
    let allowlist = vec![&env, provider_a.clone()];

    let vault_id = client.create_vault(
        &owner,
        &agent,
        &token_addr,
        &20_000_000i128,
        &100_000_000i128,
        &100u32,
        &allowlist,
        &500_000_000i128,
    );

    // Agent attempts owner-only withdraw
    assert_eq!(
        client.try_withdraw_vault(&agent, &vault_id, &100_000_000i128),
        Err(Ok(VaultError::UnauthorizedOwner))
    );

    // Agent attempts owner-only policy escalation
    let rogue_list = vec![&env, rogue_provider.clone()];
    assert_eq!(
        client.try_update_policy(&agent, &vault_id, &500_000_000i128, &500_000_000i128, &100u32, &rogue_list),
        Err(Ok(VaultError::UnauthorizedOwner))
    );

    // Owner can safely withdraw principal back
    let remaining = client.withdraw_vault(&owner, &vault_id, &200_000_000i128);
    assert_eq!(remaining, 300_000_000i128);
}
