import {
  Address,
  BASE_FEE,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { STELLAR_CONFIG, stroopsToXlm } from "./config";
import { parseSorobanVaultError, type VaultErrorInfo } from "./errors";
import { bytesToHex, hexToBytes32, type OnChainReceiptSummary } from "@/lib/x402/protocol";

export interface VaultState {
  id: string;
  owner: string;
  agent: string;
  token: string;
  balanceStroops: string;
  balanceXlm: string;
  maxPerCallStroops: string;
  maxPerCallXlm: string;
  maxWindowBudgetStroops: string;
  maxWindowBudgetXlm: string;
  windowLedgers: number;
  windowStartLedger: number;
  spentInWindowStroops: string;
  spentInWindowXlm: string;
  totalSpentStroops: string;
  totalSpentXlm: string;
  txCount: number;
  frozen: boolean;
  allowlist: string[];
}

export interface ContractCallResult<T> {
  ok: true;
  txHash: string;
  ledger: number;
  value: T;
  latencyMs: number;
}

export interface ContractCallFailure {
  ok: false;
  rawError: string;
  vaultError: VaultErrorInfo | null;
  latencyMs: number;
}

export type SignerFn = (txXdr: string) => Promise<string>;

export function createRpcServer(): rpc.Server {
  return new rpc.Server(STELLAR_CONFIG.sorobanRpcUrl, {
    allowHttp: STELLAR_CONFIG.sorobanRpcUrl.startsWith("http://"),
  });
}

export function signerFromKeypair(keypair: Keypair): SignerFn {
  return async (txXdr: string) => {
    const tx = TransactionBuilder.fromXDR(txXdr, STELLAR_CONFIG.networkPassphrase);
    tx.sign(keypair);
    return tx.toXDR();
  };
}

export async function fundWithFriendbot(publicKey: string): Promise<void> {
  const url = `${STELLAR_CONFIG.friendbotUrl}?addr=${encodeURIComponent(publicKey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const text = await res.text();
    // Already funded accounts return 400 with "createAccountAlreadyExist"
    if (text.includes("createAccountAlreadyExist")) {
      return;
    }
    throw new Error(`Friendbot funding failed (${res.status}): ${text}`);
  }
}

export async function getAccountXlmBalance(publicKey: string): Promise<string> {
  try {
    const res = await fetch(`${STELLAR_CONFIG.horizonUrl}/accounts/${publicKey}`);
    if (!res.ok) return "0.00";
    const data = (await res.json()) as {
      balances?: Array<{ asset_type: string; balance: string }>;
    };
    const native = data.balances?.find((b) => b.asset_type === "native");
    return native ? Number(native.balance).toFixed(2) : "0.00";
  } catch {
    return "0.00";
  }
}

async function pollTransaction(
  server: rpc.Server,
  txHash: string,
  timeoutMs = 35_000
): Promise<rpc.Api.GetSuccessfulTransactionResponse> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const resp = await server.getTransaction(txHash);
    if (resp.status === rpc.Api.GetTransactionStatus.SUCCESS) {
      return resp;
    }
    if (resp.status === rpc.Api.GetTransactionStatus.FAILED) {
      throw new Error(`Transaction failed on Stellar Testnet (${txHash})`);
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  throw new Error(`Timed out waiting for Stellar transaction ${txHash}`);
}

async function invokeContractWrite<T>(
  sourcePublicKey: string,
  signer: SignerFn,
  method: string,
  args: xdr.ScVal[],
  decodeReturn: (retval: xdr.ScVal | undefined) => T,
  contractId = STELLAR_CONFIG.contractId
): Promise<ContractCallResult<T> | ContractCallFailure> {
  const started = Date.now();
  try {
    if (!contractId) {
      throw new Error("NEXT_PUBLIC_ORBITGATE_CONTRACT_ID is not configured.");
    }
    const server = createRpcServer();
    const account = await server.getAccount(sourcePublicKey);
    const contract = new Contract(contractId);

    const tx = new TransactionBuilder(account, {
      fee: BASE_FEE,
      networkPassphrase: STELLAR_CONFIG.networkPassphrase,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(60)
      .build();

    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationError(sim)) {
      const rawError = sim.error || "Soroban simulation rejected";
      return {
        ok: false,
        rawError,
        vaultError: parseSorobanVaultError(rawError),
        latencyMs: Date.now() - started,
      };
    }

    const assembled = rpc.assembleTransaction(tx, sim).build();
    const signedXdr = await signer(assembled.toXDR());
    const signedTx = TransactionBuilder.fromXDR(
      signedXdr,
      STELLAR_CONFIG.networkPassphrase
    );

    const sendResp = await server.sendTransaction(signedTx);
    if (sendResp.status === "ERROR") {
      const rawError = JSON.stringify(sendResp.errorResult || sendResp);
      return {
        ok: false,
        rawError,
        vaultError: parseSorobanVaultError(rawError),
        latencyMs: Date.now() - started,
      };
    }

    const confirmed = await pollTransaction(server, sendResp.hash);
    return {
      ok: true,
      txHash: sendResp.hash,
      ledger: confirmed.ledger,
      value: decodeReturn(confirmed.returnValue),
      latencyMs: Date.now() - started,
    };
  } catch (err) {
    const rawError = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      rawError,
      vaultError: parseSorobanVaultError(rawError),
      latencyMs: Date.now() - started,
    };
  }
}

async function invokeContractRead<T>(
  sourcePublicKey: string,
  method: string,
  args: xdr.ScVal[],
  decodeReturn: (retval: xdr.ScVal) => T,
  contractId = STELLAR_CONFIG.contractId
): Promise<T | null> {
  if (!contractId) return null;
  const server = createRpcServer();
  const account = await server.getAccount(sourcePublicKey);
  const contract = new Contract(contractId);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: STELLAR_CONFIG.networkPassphrase,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if (rpc.Api.isSimulationError(sim) || !sim.result?.retval) {
    return null;
  }
  return decodeReturn(sim.result.retval);
}

function normalizeVaultConfig(raw: Record<string, unknown>): VaultState {
  const balance = BigInt(raw.balance as bigint | string | number);
  const maxPerCall = BigInt(raw.max_per_call as bigint | string | number);
  const maxWindowBudget = BigInt(raw.max_window_budget as bigint | string | number);
  const spentInWindow = BigInt(raw.spent_in_window as bigint | string | number);
  const totalSpent = BigInt(raw.total_spent as bigint | string | number);
  const allowlistRaw = Array.isArray(raw.allowlist) ? raw.allowlist : [];

  return {
    id: String(raw.id),
    owner: String(raw.owner),
    agent: String(raw.agent),
    token: String(raw.token),
    balanceStroops: balance.toString(),
    balanceXlm: stroopsToXlm(balance),
    maxPerCallStroops: maxPerCall.toString(),
    maxPerCallXlm: stroopsToXlm(maxPerCall),
    maxWindowBudgetStroops: maxWindowBudget.toString(),
    maxWindowBudgetXlm: stroopsToXlm(maxWindowBudget),
    windowLedgers: Number(raw.window_ledgers),
    windowStartLedger: Number(raw.window_start_ledger),
    spentInWindowStroops: spentInWindow.toString(),
    spentInWindowXlm: stroopsToXlm(spentInWindow),
    totalSpentStroops: totalSpent.toString(),
    totalSpentXlm: stroopsToXlm(totalSpent),
    txCount: Number(raw.tx_count),
    frozen: Boolean(raw.frozen),
    allowlist: allowlistRaw.map((a) => String(a)),
  };
}

function normalizeReceipt(raw: Record<string, unknown>): OnChainReceiptSummary {
  const amount = BigInt(raw.amount as bigint | string | number);
  const invRaw = raw.invoice_id;
  const invoiceHex =
    invRaw instanceof Uint8Array
      ? bytesToHex(invRaw)
      : Buffer.isBuffer(invRaw)
        ? invRaw.toString("hex")
        : String(invRaw);

  return {
    vaultId: String(raw.vault_id),
    invoiceId: invoiceHex,
    agent: String(raw.agent),
    recipient: String(raw.recipient),
    amountStroops: amount.toString(),
    amountXlm: stroopsToXlm(amount),
    resourceTag: String(raw.resource_tag),
    ledger: Number(raw.ledger),
    timestamp: Number(raw.timestamp),
  };
}

export async function createPolicyVaultOnChain(params: {
  owner: string;
  ownerSigner: SignerFn;
  agent: string;
  maxPerCallStroops: bigint;
  maxWindowBudgetStroops: bigint;
  windowLedgers: number;
  allowlist: string[];
  initialDepositStroops: bigint;
}): Promise<ContractCallResult<string> | ContractCallFailure> {
  return invokeContractWrite(
    params.owner,
    params.ownerSigner,
    "create_vault",
    [
      new Address(params.owner).toScVal(),
      new Address(params.agent).toScVal(),
      new Address(STELLAR_CONFIG.xlmSacId).toScVal(),
      nativeToScVal(params.maxPerCallStroops, { type: "i128" }),
      nativeToScVal(params.maxWindowBudgetStroops, { type: "i128" }),
      nativeToScVal(params.windowLedgers, { type: "u32" }),
      xdr.ScVal.scvVec(params.allowlist.map((a) => new Address(a).toScVal())),
      nativeToScVal(params.initialDepositStroops, { type: "i128" }),
    ],
    (retval) => (retval ? String(scValToNative(retval)) : "0")
  );
}

export async function updatePolicyOnChain(params: {
  owner: string;
  ownerSigner: SignerFn;
  vaultId: string;
  maxPerCallStroops: bigint;
  maxWindowBudgetStroops: bigint;
  windowLedgers: number;
  allowlist: string[];
}): Promise<ContractCallResult<VaultState | null> | ContractCallFailure> {
  return invokeContractWrite(
    params.owner,
    params.ownerSigner,
    "update_policy",
    [
      new Address(params.owner).toScVal(),
      nativeToScVal(BigInt(params.vaultId), { type: "u64" }),
      nativeToScVal(params.maxPerCallStroops, { type: "i128" }),
      nativeToScVal(params.maxWindowBudgetStroops, { type: "i128" }),
      nativeToScVal(params.windowLedgers, { type: "u32" }),
      xdr.ScVal.scvVec(params.allowlist.map((a) => new Address(a).toScVal())),
    ],
    (retval) =>
      retval
        ? normalizeVaultConfig(scValToNative(retval) as Record<string, unknown>)
        : null
  );
}

export async function setVaultFrozenOnChain(params: {
  owner: string;
  ownerSigner: SignerFn;
  vaultId: string;
  frozen: boolean;
}): Promise<ContractCallResult<boolean> | ContractCallFailure> {
  return invokeContractWrite(
    params.owner,
    params.ownerSigner,
    "set_frozen",
    [
      new Address(params.owner).toScVal(),
      nativeToScVal(BigInt(params.vaultId), { type: "u64" }),
      xdr.ScVal.scvBool(params.frozen),
    ],
    (retval) => (retval ? Boolean(scValToNative(retval)) : params.frozen)
  );
}

export async function fundVaultOnChain(params: {
  owner: string;
  ownerSigner: SignerFn;
  vaultId: string;
  amountStroops: bigint;
}): Promise<ContractCallResult<string> | ContractCallFailure> {
  return invokeContractWrite(
    params.owner,
    params.ownerSigner,
    "fund_vault",
    [
      new Address(params.owner).toScVal(),
      nativeToScVal(BigInt(params.vaultId), { type: "u64" }),
      nativeToScVal(params.amountStroops, { type: "i128" }),
    ],
    (retval) => (retval ? String(scValToNative(retval)) : "0")
  );
}

export async function withdrawVaultOnChain(params: {
  callerPublicKey: string;
  callerSigner: SignerFn;
  vaultId: string;
  amountStroops: bigint;
}): Promise<ContractCallResult<string> | ContractCallFailure> {
  return invokeContractWrite(
    params.callerPublicKey,
    params.callerSigner,
    "withdraw_vault",
    [
      new Address(params.callerPublicKey).toScVal(),
      nativeToScVal(BigInt(params.vaultId), { type: "u64" }),
      nativeToScVal(params.amountStroops, { type: "i128" }),
    ],
    (retval) => (retval ? String(scValToNative(retval)) : "0")
  );
}

export async function payX402OnChain(params: {
  agent: string;
  agentSigner: SignerFn;
  vaultId: string;
  invoiceIdHex: string;
  recipient: string;
  amountStroops: bigint;
  resourceTag: string;
}): Promise<ContractCallResult<OnChainReceiptSummary | null> | ContractCallFailure> {
  return invokeContractWrite(
    params.agent,
    params.agentSigner,
    "pay_x402",
    [
      new Address(params.agent).toScVal(),
      nativeToScVal(BigInt(params.vaultId), { type: "u64" }),
      xdr.ScVal.scvBytes(Buffer.from(hexToBytes32(params.invoiceIdHex))),
      new Address(params.recipient).toScVal(),
      nativeToScVal(params.amountStroops, { type: "i128" }),
      xdr.ScVal.scvSymbol(params.resourceTag),
    ],
    (retval) =>
      retval
        ? normalizeReceipt(scValToNative(retval) as Record<string, unknown>)
        : null
  );
}

export async function fetchVaultState(
  sourcePublicKey: string,
  vaultId: string
): Promise<VaultState | null> {
  return invokeContractRead(
    sourcePublicKey,
    "get_vault",
    [nativeToScVal(BigInt(vaultId), { type: "u64" })],
    (retval) =>
      normalizeVaultConfig(scValToNative(retval) as Record<string, unknown>)
  );
}

export async function fetchOnChainReceipt(
  sourcePublicKey: string,
  vaultId: string,
  invoiceIdHex: string
): Promise<OnChainReceiptSummary | null> {
  return invokeContractRead(
    sourcePublicKey,
    "get_receipt",
    [
      nativeToScVal(BigInt(vaultId), { type: "u64" }),
      xdr.ScVal.scvBytes(Buffer.from(hexToBytes32(invoiceIdHex))),
    ],
    (retval) => {
      const native = scValToNative(retval);
      if (!native) return null;
      return normalizeReceipt(native as Record<string, unknown>);
    }
  );
}

export async function fetchVaultReceipts(
  sourcePublicKey: string,
  vaultId: string
): Promise<OnChainReceiptSummary[]> {
  const res = await invokeContractRead(
    sourcePublicKey,
    "get_vault_receipts",
    [nativeToScVal(BigInt(vaultId), { type: "u64" })],
    (retval) => {
      const list = scValToNative(retval);
      if (!Array.isArray(list)) return [];
      return list.map((item) =>
        normalizeReceipt(item as Record<string, unknown>)
      );
    }
  );
  return res || [];
}
