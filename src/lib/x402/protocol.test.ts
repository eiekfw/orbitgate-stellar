import { describe, expect, it } from "vitest";
import { stroopsToXlm, xlmToStroops, truncateAddress } from "@/lib/stellar/config";
import { parseSorobanVaultError } from "@/lib/stellar/errors";
import {
  decodeChallengeHeader,
  encodeChallengeHeader,
  generateInvoiceIdHex,
  hexToBytes32,
  isValidInvoiceIdHex,
  type X402Challenge,
} from "./protocol";

describe("Stellar stroop & formatting utilities", () => {
  it("converts XLM to stroops accurately using BigInt", () => {
    expect(xlmToStroops("0.5")).toBe(5_000_000n);
    expect(xlmToStroops("1.25")).toBe(12_500_000n);
    expect(xlmToStroops(500)).toBe(5_000_000_000n);
    expect(xlmToStroops("0.0000001")).toBe(1n);
  });

  it("rejects malformed XLM values", () => {
    expect(() => xlmToStroops("-5")).toThrow();
    expect(() => xlmToStroops("1.12345678")).toThrow();
    expect(() => xlmToStroops("abc")).toThrow();
  });

  it("formats stroops back to readable XLM strings", () => {
    expect(stroopsToXlm(5_000_000n)).toBe("0.50");
    expect(stroopsToXlm(7_500_000n)).toBe("0.75");
    expect(stroopsToXlm(1_000_000_000n)).toBe("100.00");
    expect(stroopsToXlm(0n)).toBe("0.00");
  });

  it("truncates Stellar addresses cleanly", () => {
    const addr = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
    expect(truncateAddress(addr, 6, 6)).toBe("GAAAAA...AAAWHF");
  });
});

describe("x402 protocol invoice & header serialization", () => {
  it("generates valid 32-byte hex invoice IDs and round-trips to bytes", () => {
    const id = generateInvoiceIdHex();
    expect(isValidInvoiceIdHex(id)).toBe(true);
    expect(hexToBytes32(id)).toHaveLength(32);
  });

  it("encodes and decodes base64 PAYMENT-REQUIRED challenge headers", () => {
    const challenge: X402Challenge = {
      protocol: "x402-stellar-v1",
      network: "stellar:testnet",
      contractId: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM",
      assetContract: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
      assetCode: "XLM",
      invoiceId: generateInvoiceIdHex(),
      recipient: "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF",
      amountStroops: "5000000",
      amountXlm: "0.50",
      resourceTag: "fx_oracle",
      endpoint: "/api/x402/fx-oracle",
      description: "Live FX feed",
      expiresAt: "2026-12-30T00:00:00.000Z",
    };

    const encoded = encodeChallengeHeader(challenge);
    const decoded = decodeChallengeHeader(encoded);
    expect(decoded).toEqual(challenge);
  });
});

describe("Soroban VaultError parser", () => {
  it("maps Soroban VM host error codes to structured firewall diagnostics", () => {
    const capErr = parseSorobanVaultError("HostError: Error(Contract, #7)");
    expect(capErr?.variant).toBe("ExceedsPerCallCap");
    expect(capErr?.code).toBe(7);

    const allowErr = parseSorobanVaultError("Transaction simulation failed: Error(Contract, #9)");
    expect(allowErr?.variant).toBe("RecipientNotAllowlisted");

    const replayErr = parseSorobanVaultError("Error(Contract, #10)");
    expect(replayErr?.variant).toBe("InvoiceAlreadyPaid");

    const frozenErr = parseSorobanVaultError("Error(Contract, #4)");
    expect(frozenErr?.variant).toBe("VaultFrozen");

    const ownerErr = parseSorobanVaultError("Error(Contract, #2)");
    expect(ownerErr?.variant).toBe("UnauthorizedOwner");
  });
});
