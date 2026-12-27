export const STELLAR_CONFIG = {
  networkName: process.env.NEXT_PUBLIC_STELLAR_NETWORK || "TESTNET",
  networkPassphrase: "Test SDF Network ; September 2015",
  sorobanRpcUrl:
    process.env.NEXT_PUBLIC_SOROBAN_RPC_URL ||
    "https://soroban-testnet.stellar.org",
  horizonUrl:
    process.env.NEXT_PUBLIC_HORIZON_URL ||
    "https://horizon-testnet.stellar.org",
  friendbotUrl:
    process.env.NEXT_PUBLIC_FRIENDBOT_URL ||
    "https://friendbot.stellar.org",
  explorerBaseUrl:
    process.env.NEXT_PUBLIC_STELLAR_EXPERT_URL ||
    "https://stellar.expert/explorer/testnet",
  contractId:
    process.env.NEXT_PUBLIC_ORBITGATE_CONTRACT_ID ||
    "CBLUX7PWUQPSZZ6U3ZIDWD2JVOREZENMUGHMM6FJS54FHQKPKTVVBGRX",
  xlmSacId:
    process.env.NEXT_PUBLIC_XLM_SAC_ID ||
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
} as const;

export const STROOPS_PER_XLM = 10_000_000n;

export function xlmToStroops(xlm: number | string): bigint {
  const normalized = String(xlm).trim();
  if (!/^\d+(\.\d{1,7})?$/.test(normalized)) {
    throw new Error(`Invalid XLM amount: ${xlm}`);
  }
  const [wholePart, fracPart = ""] = normalized.split(".");
  const paddedFrac = fracPart.padEnd(7, "0").slice(0, 7);
  return BigInt(wholePart) * STROOPS_PER_XLM + BigInt(paddedFrac);
}

export function stroopsToXlm(stroops: bigint | string | number): string {
  const value = BigInt(stroops);
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const whole = abs / STROOPS_PER_XLM;
  const frac = (abs % STROOPS_PER_XLM).toString().padStart(7, "0");
  const trimmedFrac = frac.replace(/0+$/, "");
  const formatted = trimmedFrac.length > 0 ? `${whole}.${trimmedFrac}` : `${whole}.00`;
  if (trimmedFrac.length === 1) {
    return `${negative ? "-" : ""}${whole}.${trimmedFrac}0`;
  }
  return `${negative ? "-" : ""}${formatted}`;
}

export function formatXlmCompact(stroops: bigint | string | number): string {
  const num = Number(BigInt(stroops)) / 10_000_000;
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  });
}

export function truncateAddress(addr: string, head = 6, tail = 6): string {
  if (!addr || addr.length <= head + tail + 3) return addr;
  return `${addr.slice(0, head)}...${addr.slice(-tail)}`;
}

export function explorerTxUrl(txHash: string): string {
  return `${STELLAR_CONFIG.explorerBaseUrl}/tx/${txHash}`;
}

export function explorerAccountUrl(address: string): string {
  return `${STELLAR_CONFIG.explorerBaseUrl}/account/${address}`;
}

export function explorerContractUrl(contractId: string): string {
  return `${STELLAR_CONFIG.explorerBaseUrl}/contract/${contractId}`;
}
