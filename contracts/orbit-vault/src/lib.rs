#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, token, Address, BytesN,
    Env, Symbol, Vec,
};

const PERSISTENT_TTL_THRESHOLD: u32 = 17_280; // ~1 day of ledgers
const PERSISTENT_TTL_BUMP: u32 = 518_400; // ~30 days of ledgers
const INSTANCE_TTL_THRESHOLD: u32 = 17_280;
const INSTANCE_TTL_BUMP: u32 = 518_400;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum VaultError {
    VaultNotFound = 1,
    UnauthorizedOwner = 2,
    UnauthorizedAgent = 3,
    VaultFrozen = 4,
    InvalidAmount = 5,
    InvalidPolicy = 6,
    ExceedsPerCallCap = 7,
    ExceedsWindowBudget = 8,
    RecipientNotAllowlisted = 9,
    InvoiceAlreadyPaid = 10,
    InsufficientVaultBalance = 11,
    ArithmeticOverflow = 12,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum DataKey {
    NextVaultId,
    Vault(u64),
    Receipt(u64, BytesN<32>),
    VaultReceipts(u64),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultConfig {
    pub id: u64,
    pub owner: Address,
    pub agent: Address,
    pub token: Address,
    pub balance: i128,
    pub max_per_call: i128,
    pub max_window_budget: i128,
    pub window_ledgers: u32,
    pub window_start_ledger: u32,
    pub spent_in_window: i128,
    pub total_spent: i128,
    pub tx_count: u32,
    pub frozen: bool,
    pub allowlist: Vec<Address>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PaymentReceipt {
    pub vault_id: u64,
    pub invoice_id: BytesN<32>,
    pub agent: Address,
    pub recipient: Address,
    pub amount: i128,
    pub resource_tag: Symbol,
    pub ledger: u32,
    pub timestamp: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultCreated {
    #[topic]
    pub vault_id: u64,
    pub owner: Address,
    pub agent: Address,
    pub initial_deposit: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultFunded {
    #[topic]
    pub vault_id: u64,
    pub amount: i128,
    pub new_balance: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultWithdrawn {
    #[topic]
    pub vault_id: u64,
    pub amount: i128,
    pub new_balance: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PolicyUpdated {
    #[topic]
    pub vault_id: u64,
    pub max_per_call: i128,
    pub max_window_budget: i128,
    pub window_ledgers: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VaultFreezeToggled {
    #[topic]
    pub vault_id: u64,
    pub frozen: bool,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct X402Paid {
    #[topic]
    pub vault_id: u64,
    #[topic]
    pub invoice_id: BytesN<32>,
    pub recipient: Address,
    pub amount: i128,
    pub resource_tag: Symbol,
}

#[contract]
pub struct OrbitGateVault;

impl OrbitGateVault {
    fn bump_instance(env: &Env) {
        env.storage()
            .instance()
            .extend_ttl(INSTANCE_TTL_THRESHOLD, INSTANCE_TTL_BUMP);
    }

    fn load_vault(env: &Env, vault_id: u64) -> Result<VaultConfig, VaultError> {
        let key = DataKey::Vault(vault_id);
        let vault = env
            .storage()
            .persistent()
            .get::<DataKey, VaultConfig>(&key)
            .ok_or(VaultError::VaultNotFound)?;
        env.storage()
            .persistent()
            .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_BUMP);
        Ok(vault)
    }

    fn save_vault(env: &Env, vault: &VaultConfig) {
        let key = DataKey::Vault(vault.id);
        env.storage().persistent().set(&key, vault);
        env.storage()
            .persistent()
            .extend_ttl(&key, PERSISTENT_TTL_THRESHOLD, PERSISTENT_TTL_BUMP);
    }

    fn is_allowlisted(allowlist: &Vec<Address>, recipient: &Address) -> bool {
        for addr in allowlist.iter() {
            if addr == *recipient {
                return true;
            }
        }
        false
    }
}

#[contractimpl]
impl OrbitGateVault {
    /// Creates an isolated policy vault funded by `owner` and delegated to `agent`.
    /// Only `owner` can withdraw principal, modify policy rules, or toggle freeze.
    /// `agent` can only invoke `pay_x402` within the enforced on-chain guardrails.
    #[allow(clippy::too_many_arguments)]
    pub fn create_vault(
        env: Env,
        owner: Address,
        agent: Address,
        token: Address,
        max_per_call: i128,
        max_window_budget: i128,
        window_ledgers: u32,
        allowlist: Vec<Address>,
        initial_deposit: i128,
    ) -> Result<u64, VaultError> {
        owner.require_auth();

        if max_per_call <= 0
            || max_window_budget <= 0
            || max_per_call > max_window_budget
            || window_ledgers == 0
        {
            return Err(VaultError::InvalidPolicy);
        }
        if initial_deposit < 0 {
            return Err(VaultError::InvalidAmount);
        }

        Self::bump_instance(&env);

        let next_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextVaultId)
            .unwrap_or(1u64);
        let updated_next = next_id
            .checked_add(1)
            .ok_or(VaultError::ArithmeticOverflow)?;
        env.storage()
            .instance()
            .set(&DataKey::NextVaultId, &updated_next);

        if initial_deposit > 0 {
            let token_client = token::Client::new(&env, &token);
            token_client.transfer(&owner, &env.current_contract_address(), &initial_deposit);
        }

        let current_ledger = env.ledger().sequence();
        let vault = VaultConfig {
            id: next_id,
            owner: owner.clone(),
            agent: agent.clone(),
            token,
            balance: initial_deposit,
            max_per_call,
            max_window_budget,
            window_ledgers,
            window_start_ledger: current_ledger,
            spent_in_window: 0,
            total_spent: 0,
            tx_count: 0,
            frozen: false,
            allowlist,
        };

        Self::save_vault(&env, &vault);
        let receipts_key = DataKey::VaultReceipts(next_id);
        let empty_receipts: Vec<BytesN<32>> = Vec::new(&env);
        env.storage().persistent().set(&receipts_key, &empty_receipts);
        env.storage().persistent().extend_ttl(
            &receipts_key,
            PERSISTENT_TTL_THRESHOLD,
            PERSISTENT_TTL_BUMP,
        );

        VaultCreated {
            vault_id: next_id,
            owner,
            agent,
            initial_deposit,
        }
        .publish(&env);

        Ok(next_id)
    }

    /// Deposits additional tokens from `owner` into the vault.
    pub fn fund_vault(
        env: Env,
        owner: Address,
        vault_id: u64,
        amount: i128,
    ) -> Result<i128, VaultError> {
        owner.require_auth();
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }

        let mut vault = Self::load_vault(&env, vault_id)?;
        if vault.owner != owner {
            return Err(VaultError::UnauthorizedOwner);
        }

        let token_client = token::Client::new(&env, &vault.token);
        token_client.transfer(&owner, &env.current_contract_address(), &amount);

        vault.balance = vault
            .balance
            .checked_add(amount)
            .ok_or(VaultError::ArithmeticOverflow)?;
        Self::save_vault(&env, &vault);

        VaultFunded {
            vault_id,
            amount,
            new_balance: vault.balance,
        }
        .publish(&env);

        Ok(vault.balance)
    }

    /// Withdraws tokens from the vault back to `owner`.
    /// Agents cannot call this function even if compromised.
    pub fn withdraw_vault(
        env: Env,
        owner: Address,
        vault_id: u64,
        amount: i128,
    ) -> Result<i128, VaultError> {
        owner.require_auth();
        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }

        let mut vault = Self::load_vault(&env, vault_id)?;
        if vault.owner != owner {
            return Err(VaultError::UnauthorizedOwner);
        }
        if amount > vault.balance {
            return Err(VaultError::InsufficientVaultBalance);
        }

        vault.balance = vault
            .balance
            .checked_sub(amount)
            .ok_or(VaultError::ArithmeticOverflow)?;
        Self::save_vault(&env, &vault);

        let token_client = token::Client::new(&env, &vault.token);
        token_client.transfer(&env.current_contract_address(), &owner, &amount);

        VaultWithdrawn {
            vault_id,
            amount,
            new_balance: vault.balance,
        }
        .publish(&env);

        Ok(vault.balance)
    }

    /// Updates spending limits, window duration, and recipient allowlist. Owner-only.
    pub fn update_policy(
        env: Env,
        owner: Address,
        vault_id: u64,
        max_per_call: i128,
        max_window_budget: i128,
        window_ledgers: u32,
        allowlist: Vec<Address>,
    ) -> Result<VaultConfig, VaultError> {
        owner.require_auth();
        if max_per_call <= 0
            || max_window_budget <= 0
            || max_per_call > max_window_budget
            || window_ledgers == 0
        {
            return Err(VaultError::InvalidPolicy);
        }

        let mut vault = Self::load_vault(&env, vault_id)?;
        if vault.owner != owner {
            return Err(VaultError::UnauthorizedOwner);
        }

        vault.max_per_call = max_per_call;
        vault.max_window_budget = max_window_budget;
        vault.window_ledgers = window_ledgers;
        vault.allowlist = allowlist;
        Self::save_vault(&env, &vault);

        PolicyUpdated {
            vault_id,
            max_per_call,
            max_window_budget,
            window_ledgers,
        }
        .publish(&env);

        Ok(vault)
    }

    /// Emergency circuit-breaker kill switch. Owner-only.
    pub fn set_frozen(
        env: Env,
        owner: Address,
        vault_id: u64,
        frozen: bool,
    ) -> Result<bool, VaultError> {
        owner.require_auth();

        let mut vault = Self::load_vault(&env, vault_id)?;
        if vault.owner != owner {
            return Err(VaultError::UnauthorizedOwner);
        }

        vault.frozen = frozen;
        Self::save_vault(&env, &vault);

        VaultFreezeToggled { vault_id, frozen }.publish(&env);

        Ok(frozen)
    }

    /// Executes an x402 HTTP 402 micropayment on behalf of the delegated AI agent.
    /// Enforces freeze status, per-call cap, rolling ledger window budget,
    /// strict recipient allowlist, invoice replay protection, and vault solvency.
    pub fn pay_x402(
        env: Env,
        agent: Address,
        vault_id: u64,
        invoice_id: BytesN<32>,
        recipient: Address,
        amount: i128,
        resource_tag: Symbol,
    ) -> Result<PaymentReceipt, VaultError> {
        agent.require_auth();

        if amount <= 0 {
            return Err(VaultError::InvalidAmount);
        }

        let mut vault = Self::load_vault(&env, vault_id)?;
        if vault.agent != agent {
            return Err(VaultError::UnauthorizedAgent);
        }
        if vault.frozen {
            return Err(VaultError::VaultFrozen);
        }
        if amount > vault.max_per_call {
            return Err(VaultError::ExceedsPerCallCap);
        }
        if !Self::is_allowlisted(&vault.allowlist, &recipient) {
            return Err(VaultError::RecipientNotAllowlisted);
        }

        let receipt_key = DataKey::Receipt(vault_id, invoice_id.clone());
        if env.storage().persistent().has(&receipt_key) {
            return Err(VaultError::InvoiceAlreadyPaid);
        }

        // Roll spending window if enough ledgers have elapsed
        let current_ledger = env.ledger().sequence();
        if current_ledger.saturating_sub(vault.window_start_ledger) >= vault.window_ledgers {
            vault.window_start_ledger = current_ledger;
            vault.spent_in_window = 0;
        }

        let next_window_spent = vault
            .spent_in_window
            .checked_add(amount)
            .ok_or(VaultError::ArithmeticOverflow)?;
        if next_window_spent > vault.max_window_budget {
            return Err(VaultError::ExceedsWindowBudget);
        }

        if amount > vault.balance {
            return Err(VaultError::InsufficientVaultBalance);
        }

        // Effects before interaction
        vault.balance = vault
            .balance
            .checked_sub(amount)
            .ok_or(VaultError::ArithmeticOverflow)?;
        vault.spent_in_window = next_window_spent;
        vault.total_spent = vault
            .total_spent
            .checked_add(amount)
            .ok_or(VaultError::ArithmeticOverflow)?;
        vault.tx_count = vault
            .tx_count
            .checked_add(1)
            .ok_or(VaultError::ArithmeticOverflow)?;

        let receipt = PaymentReceipt {
            vault_id,
            invoice_id: invoice_id.clone(),
            agent: agent.clone(),
            recipient: recipient.clone(),
            amount,
            resource_tag: resource_tag.clone(),
            ledger: current_ledger,
            timestamp: env.ledger().timestamp(),
        };

        Self::save_vault(&env, &vault);
        env.storage().persistent().set(&receipt_key, &receipt);
        env.storage().persistent().extend_ttl(
            &receipt_key,
            PERSISTENT_TTL_THRESHOLD,
            PERSISTENT_TTL_BUMP,
        );

        let receipts_key = DataKey::VaultReceipts(vault_id);
        let mut receipt_ids = env
            .storage()
            .persistent()
            .get::<DataKey, Vec<BytesN<32>>>(&receipts_key)
            .unwrap_or_else(|| Vec::new(&env));
        receipt_ids.push_back(invoice_id.clone());
        env.storage().persistent().set(&receipts_key, &receipt_ids);
        env.storage().persistent().extend_ttl(
            &receipts_key,
            PERSISTENT_TTL_THRESHOLD,
            PERSISTENT_TTL_BUMP,
        );

        // Settle real token transfer from contract custody to recipient
        let token_client = token::Client::new(&env, &vault.token);
        token_client.transfer(&env.current_contract_address(), &recipient, &amount);

        X402Paid {
            vault_id,
            invoice_id,
            recipient,
            amount,
            resource_tag,
        }
        .publish(&env);

        Ok(receipt)
    }

    /// Reads the live configuration and balance of a vault.
    pub fn get_vault(env: Env, vault_id: u64) -> Result<VaultConfig, VaultError> {
        Self::load_vault(&env, vault_id)
    }

    /// Reads a cryptographic x402 payment receipt by `(vault_id, invoice_id)`.
    /// Used by HTTP 402 resource servers to verify on-chain settlement before returning 200 OK.
    pub fn get_receipt(env: Env, vault_id: u64, invoice_id: BytesN<32>) -> Option<PaymentReceipt> {
        let key = DataKey::Receipt(vault_id, invoice_id);
        env.storage().persistent().get(&key)
    }

    /// Returns all settled payment receipts for a given vault.
    pub fn get_vault_receipts(env: Env, vault_id: u64) -> Vec<PaymentReceipt> {
        let receipts_key = DataKey::VaultReceipts(vault_id);
        let ids = env
            .storage()
            .persistent()
            .get::<DataKey, Vec<BytesN<32>>>(&receipts_key)
            .unwrap_or_else(|| Vec::new(&env));

        let mut results: Vec<PaymentReceipt> = Vec::new(&env);
        for id in ids.iter() {
            if let Some(receipt) = env
                .storage()
                .persistent()
                .get::<DataKey, PaymentReceipt>(&DataKey::Receipt(vault_id, id))
            {
                results.push_back(receipt);
            }
        }
        results
    }

    /// Returns total vaults created on this contract.
    pub fn get_vault_count(env: Env) -> u64 {
        let next_id: u64 = env
            .storage()
            .instance()
            .get(&DataKey::NextVaultId)
            .unwrap_or(1u64);
        next_id.saturating_sub(1)
    }
}

#[cfg(test)]
mod test;
