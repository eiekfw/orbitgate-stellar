export interface VaultErrorInfo {
  code: number;
  variant: string;
  title: string;
  explanation: string;
  category: "policy" | "auth" | "security" | "solvency" | "system";
}

export const VAULT_ERRORS: Record<number, VaultErrorInfo> = {
  1: {
    code: 1,
    variant: "VaultNotFound",
    title: "Vault ID not found",
    explanation: "No Soroban policy vault exists for the requested vault ID.",
    category: "system",
  },
  2: {
    code: 2,
    variant: "UnauthorizedOwner",
    title: "Owner authorization required",
    explanation:
      "Blocked by Soroban VM: only the vault Owner key can withdraw principal, update policy rules, or toggle freeze. Delegated Agent keys are permanently denied.",
    category: "auth",
  },
  3: {
    code: 3,
    variant: "UnauthorizedAgent",
    title: "Unauthorized agent signer",
    explanation:
      "The transaction signer does not match this vault's delegated Agent key.",
    category: "auth",
  },
  4: {
    code: 4,
    variant: "VaultFrozen",
    title: "Emergency kill-switch active",
    explanation:
      "Blocked by Soroban VM: the Owner has frozen this vault. All autonomous x402 spending is halted until unfrozen on-chain.",
    category: "security",
  },
  5: {
    code: 5,
    variant: "InvalidAmount",
    title: "Invalid payment amount",
    explanation: "Requested amount must be strictly greater than zero stroops.",
    category: "policy",
  },
  6: {
    code: 6,
    variant: "InvalidPolicy",
    title: "Invalid policy configuration",
    explanation:
      "Per-call cap must be positive and cannot exceed the rolling window budget.",
    category: "policy",
  },
  7: {
    code: 7,
    variant: "ExceedsPerCallCap",
    title: "Per-call spending cap exceeded",
    explanation:
      "Blocked by Soroban VM: the x402 invoice amount exceeds this vault's maximum XLM per single API call. Zero funds left the vault.",
    category: "policy",
  },
  8: {
    code: 8,
    variant: "ExceedsWindowBudget",
    title: "Rolling window budget exceeded",
    explanation:
      "Blocked by Soroban VM: approving this invoice would breach the vault's cumulative spending ceiling for the current ledger window.",
    category: "policy",
  },
  9: {
    code: 9,
    variant: "RecipientNotAllowlisted",
    title: "Recipient not on allowlist",
    explanation:
      "Blocked by Soroban VM: the x402 invoice recipient address is not approved in this vault's on-chain allowlist. Zero funds left the vault.",
    category: "security",
  },
  10: {
    code: 10,
    variant: "InvoiceAlreadyPaid",
    title: "Duplicate invoice replay blocked",
    explanation:
      "Blocked by Soroban VM: this 32-byte x402 invoice ID already has a settled on-chain receipt. Replay double-charging is impossible.",
    category: "security",
  },
  11: {
    code: 11,
    variant: "InsufficientVaultBalance",
    title: "Insufficient vault balance",
    explanation:
      "The vault's escrowed XLM balance is lower than the requested payment or withdrawal.",
    category: "solvency",
  },
  12: {
    code: 12,
    variant: "ArithmeticOverflow",
    title: "Arithmetic overflow guard",
    explanation: "Checked integer arithmetic prevented an overflow condition.",
    category: "system",
  },
};

export function parseSorobanVaultError(rawMessage: string): VaultErrorInfo | null {
  const match = rawMessage.match(/Error\(Contract,\s*#(\d+)\)/i);
  if (match) {
    const code = Number(match[1]);
    if (VAULT_ERRORS[code]) {
      return VAULT_ERRORS[code];
    }
  }
  return null;
}
