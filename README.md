# OrbitGate — On-Chain x402 Payment Firewall & Soroban Policy Vault

> **Stellar Hacks: Full Orbit (2026)** · Built on **Stellar Testnet (Protocol 30)** with **Rust Soroban Smart Contracts (`soroban-sdk v30.1.0`)**, **Native XLM SAC**, and **HTTP `402 Payment Required` (x402)**
>
> - **Live Demo App**: https://orbitgate-stellar-klmt.vercel.app
> - **Zero-Wait Public On-Chain Vault Auditor (Vault #4)**: https://orbitgate-stellar-klmt.vercel.app/?vault=4
> - **Demo Video (1080p, 1:44)**: https://youtu.be/keWnUOpARvY
> - **DoraHacks BUIDL Page**: https://dorahacks.io/build/56855

**OrbitGate** lets autonomous AI agents pay per API call over Stellar's x402 protocol **without ever trusting them with uncapped wallets or principal withdrawal keys**. Every HTTP `402` invoice is cryptographically validated, rate-limited, allowlisted, replay-protected, and settled (or deterministically blocked) inside a live **Soroban smart contract** on Stellar Testnet.

---

## Live Stellar Testnet Verification (Judges Start Here)

Every contract call and settlement in OrbitGate runs live on **Stellar Testnet** (`Test SDF Network ; September 2015`, Protocol 30):

| Artifact | Verifiable Stellar Testnet Identifier | Explorer Link |
|---|---|---|
| **Deployed Soroban Contract (`OrbitGateVault`)** | `CBLUX7PWUQPSZZ6U3ZIDWD2JVOREZENMUGHMM6FJS54FHQKPKTVVBGRX` | [Inspect Contract on Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBLUX7PWUQPSZZ6U3ZIDWD2JVOREZENMUGHMM6FJS54FHQKPKTVVBGRX) |
| **Native XLM Stellar Asset Contract (SAC)** | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | [Inspect XLM SAC](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |
| **Contract WASM Upload Tx** | `47be4e4c2110737c3d670d687742a26b02300d5d5bb84eb44a35a9c66d99df51` | [View Tx](https://stellar.expert/explorer/testnet/tx/47be4e4c2110737c3d670d687742a26b02300d5d5bb84eb44a35a9c66d99df51) |
| **Contract Deploy Tx** | `e43ac260e3e6596a0743c6d1fd85ec270f61500d652e76d3b06fa2dd264922e6` | [View Tx](https://stellar.expert/explorer/testnet/tx/e43ac260e3e6596a0743c6d1fd85ec270f61500d652e76d3b06fa2dd264922e6) |
| **Sample Vault Creation (`create_vault`, Vault #4, 50 XLM)** | `1186404bbeba35a48ebf257510d4d560e60cc7c1f16652fe49dd53660f24391a` | [View Tx](https://stellar.expert/explorer/testnet/tx/1186404bbeba35a48ebf257510d4d560e60cc7c1f16652fe49dd53660f24391a) |
| **Autonomous Mission — FX Oracle (`pay_x402`, 0.50 XLM, Ledger #6465767)** | `a007ee83d70cf38752359f364bae1de9bc08759ea82517ccce002c7e72ba4474` | [View Tx](https://stellar.expert/explorer/testnet/tx/a007ee83d70cf38752359f364bae1de9bc08759ea82517ccce002c7e72ba4474) |
| **Autonomous Mission — Sanctions KYB (`pay_x402`, 1.00 XLM, Ledger #6465768)** | `dbfdfc5349d3c07df0f3b941453d5d025db194367da2d3941c388c0e3e5a7113` | [View Tx](https://stellar.expert/explorer/testnet/tx/dbfdfc5349d3c07df0f3b941453d5d025db194367da2d3941c388c0e3e5a7113) |
| **Autonomous Mission — Yield Radar (`pay_x402`, 0.75 XLM, Ledger #6465769)** | `433e543b7992ae735761b5b44db6004a24a09137b7905322d8f451746a9183f8` | [View Tx](https://stellar.expert/explorer/testnet/tx/433e543b7992ae735761b5b44db6004a24a09137b7905322d8f451746a9183f8) |
| **On-Chain Policy Tightening (`update_policy`, 0.80 XLM cap)** | `406b0cb0a94d99ee43e445ddff5dba12ad7ab1ccb85d1a93b30562221fce4eef` | [View Tx](https://stellar.expert/explorer/testnet/tx/406b0cb0a94d99ee43e445ddff5dba12ad7ab1ccb85d1a93b30562221fce4eef) |
| **Emergency Kill-Switch Freeze (`set_frozen(true)`)** | `4e7ace0e784470b7b1931798899deb297c6ad0195e99b68b67979dc4a09b7aaf` | [View Tx](https://stellar.expert/explorer/testnet/tx/4e7ace0e784470b7b1931798899deb297c6ad0195e99b68b67979dc4a09b7aaf) |
| **Emergency Kill-Switch Unfreeze (`set_frozen(false)`)** | `92873f00ec9a8cf60da04032e9976abf4b08963cc32df4e29af7231af4b6513b` | [View Tx](https://stellar.expert/explorer/testnet/tx/92873f00ec9a8cf60da04032e9976abf4b08963cc32df4e29af7231af4b6513b) |

---

## Why OrbitGate Exists

Stellar's ~5-second finality, ~$0.00001 fees, and **x402 (HTTP 402 Payment Required)** standard make per-request AI agent micropayments practical for the first time. However, handing a raw wallet key to an autonomous agent creates an unacceptable security risk: a single **prompt injection**, **malicious 402 invoice**, **infinite retry loop**, or **invoice replay** can drain the entire wallet in seconds.

OrbitGate moves spending guardrails **out of fragile off-chain `if` statements and into the Soroban smart contract VM**:

1. **Dual-Key Separation (Owner vs. Delegated Agent)**: The human Owner funds the vault, updates policy rules, withdraws principal, and operates the kill-switch. The AI Agent only holds a low-privilege Ed25519 key that can call `pay_x402(...)` and can **never** withdraw principal (`#2 UnauthorizedOwner`).
2. **Real End-to-End HTTP 402 Protocol Loop**:
   - Paid Next.js endpoints (`/api/x402/fx-oracle`, `/api/x402/sanctions-kyb`, `/api/x402/yield-radar`, `/api/x402/rogue-drain`) return genuine `HTTP 402 Payment Required` responses with a base64 `PAYMENT-REQUIRED` invoice challenge.
   - The Agent submits `pay_x402(agent, vault_id, invoice_id, recipient, amount, resource_tag)` to `OrbitGateVault` on Stellar Testnet.
   - On approval, the contract transfers real Native XLM via SAC and stores a replay-proof 32-byte `PaymentReceipt` on-chain.
   - The resource API independently queries **Stellar Testnet Soroban RPC** (`getTransaction` + `get_receipt`) before unlocking `HTTP 200 OK` data.
3. **Deterministic On-Chain Firewall Error Codes**:
   - `#2 UnauthorizedOwner` — Agent attempts owner-only `withdraw_vault()` or `update_policy()`
   - `#4 VaultFrozen` — Emergency kill-switch active
   - `#7 ExceedsPerCallCap` — Invoice exceeds single-call XLM cap (e.g. 500 XLM prompt-injection drain)
   - `#8 ExceedsWindowBudget` — Cumulative spend exceeds rolling ledger window ceiling
   - `#9 RecipientNotAllowlisted` — Invoice recipient is not in the Owner's on-chain allowlist
   - `#10 InvoiceAlreadyPaid` — Duplicate 32-byte invoice replay attack blocked
4. **Zero-Friction Judge Testing**: Click **"Launch Testnet Vault (1-Click Friendbot)"** to auto-generate isolated Owner + Agent Testnet keys, fund both via official Stellar Friendbot, and initialize a personal vault on our deployed Soroban contract in ~10 seconds—no browser wallet extension required (Freighter Testnet wallet is also supported).

---

## How to Run Locally (1 Command Setup)

### Prerequisites
- **Node.js 20+** and **npm**
- *(Optional, only to recompile/test the Rust Soroban contract)*: Rust + `wasm32v1-none` target + `stellar-cli 30.x`

### 1. Install & Launch the Web App + x402 API Server
Public Stellar Testnet contract & provider defaults are already configured in `.env.example` and built-in fallbacks (no secret keys required):

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open **http://localhost:3000** and click **"Launch Testnet Vault (1-Click Friendbot)"**.

### 2. Run Automated Tests
```bash
# TypeScript x402 protocol & Soroban error parser unit tests (7 tests)
npm test

# Type check & ESLint
npm run typecheck
npm run lint

# Rust Soroban smart contract unit tests (7 tests covering all invariants & attack vectors)
npm run contract:test
```

### 3. Build & Deploy Your Own Soroban Contract (Optional)
```bash
cd contracts/orbit-vault
stellar contract build
stellar keys generate deployer --network testnet --fund
stellar contract deploy \
  --wasm target/wasm32v1-none/release/orbit_vault.wasm \
  --source deployer \
  --network testnet
```

---

## Architecture Overview

```text
contracts/
  orbit-vault/                 # Rust Soroban contract (soroban-sdk v30.1.0, 7 unit tests)
    src/lib.rs                 # OrbitGateVault multi-tenant policy vault & replay-proof receipts
    src/test.rs                # Full security & invariant test suite
src/
  app/
    api/network/route.ts       # Live Stellar Testnet Soroban RPC health & ledger telemetry
    api/x402/[slug]/route.ts   # Real HTTP 402 challenge & on-chain Soroban RPC receipt verifier
    page.tsx                   # OrbitGate Command Console entry
  components/
    OrbitGateConsole.tsx       # Main mission workspace, Friendbot sandbox, Freighter, Red-Team Arena
    ProtocolPipeline.tsx       # Live 4-stage x402 <-> Soroban Firewall Wire telemetry
    PolicyControlRail.tsx      # Owner escrow, kill-switch, & on-chain policy editor
    ReceiptLedgerAndAnalytics.tsx # Recharts Capital Protected chart & responsive audit ledger
    DeveloperKitPanel.tsx      # Live copyable cURL, Agent TS client, & RPC verifier snippets
  lib/
    stellar/                   # Soroban RPC v17.5.0 client, Freighter wrapper, VaultError parser
    x402/                      # HTTP 402 invoice serialization, endpoints, & Vitest unit tests
```
