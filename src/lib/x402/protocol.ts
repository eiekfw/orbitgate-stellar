export interface X402Challenge {
  protocol: "x402-stellar-v1";
  network: "stellar:testnet";
  contractId: string;
  assetContract: string;
  assetCode: "XLM";
  invoiceId: string; // 64-char hex representing BytesN<32>
  recipient: string;
  amountStroops: string;
  amountXlm: string;
  resourceTag: string;
  endpoint: string;
  description: string;
  expiresAt: string;
}

export interface X402PaymentHeaders {
  vaultId: string;
  invoiceId: string;
  txHash: string;
}

export interface OnChainReceiptSummary {
  vaultId: string;
  invoiceId: string;
  agent: string;
  recipient: string;
  amountStroops: string;
  amountXlm: string;
  resourceTag: string;
  ledger: number;
  timestamp: number;
}

export function generateInvoiceIdHex(): string {
  const bytes = new Uint8Array(32);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 32; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function isValidInvoiceIdHex(value: string): boolean {
  return /^[0-9a-f]{64}$/i.test(value);
}

export function hexToBytes32(hex: string): Uint8Array {
  if (!isValidInvoiceIdHex(hex)) {
    throw new Error(`Invalid 32-byte invoice hex: ${hex}`);
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function encodeChallengeHeader(challenge: X402Challenge): string {
  return Buffer.from(JSON.stringify(challenge), "utf-8").toString("base64");
}

export function decodeChallengeHeader(headerValue: string): X402Challenge | null {
  try {
    const json =
      typeof window !== "undefined"
        ? atob(headerValue)
        : Buffer.from(headerValue, "base64").toString("utf-8");
    const parsed = JSON.parse(json) as X402Challenge;
    if (
      parsed.protocol === "x402-stellar-v1" &&
      isValidInvoiceIdHex(parsed.invoiceId) &&
      parsed.recipient
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}
