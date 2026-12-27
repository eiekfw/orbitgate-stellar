import { NextRequest, NextResponse } from "next/server";
import { STELLAR_CONFIG, explorerTxUrl } from "@/lib/stellar/config";
import { createRpcServer, fetchOnChainReceipt } from "@/lib/stellar/soroban";
import { getEndpointBySlug, type X402EndpointSpec } from "@/lib/x402/endpoints";
import {
  encodeChallengeHeader,
  generateInvoiceIdHex,
  isValidInvoiceIdHex,
  type X402Challenge,
} from "@/lib/x402/protocol";
import { rpc } from "@stellar/stellar-sdk";

function buildUnlockedData(endpoint: X402EndpointSpec, ledger: number) {
  const timestamp = new Date().toISOString();
  switch (endpoint.slug) {
    case "fx-oracle":
      return {
        feed: "Stellar SDEX + Anchor FX Mid-Market Snapshot",
        ledger,
        timestamp,
        corridors: [
          { pair: "USD/MXN", anchorRate: 17.428, sdexSpreadBps: 4.2, depthUsd: "$482,000" },
          { pair: "EUR/USDC", anchorRate: 1.0864, sdexSpreadBps: 2.8, depthUsd: "$1,190,000" },
          { pair: "USDC/XLM", anchorRate: 8.641, sdexSpreadBps: 3.1, depthUsd: "$915,000" },
        ],
        recommendedRoute: "USDC -> EURC via SDEX Path Payment (est. 0.04% slippage)",
      };
    case "sanctions-kyb":
      return {
        feed: "Institutional Counterparty Sanctions & KYB Attestation",
        ledger,
        timestamp,
        screeningStatus: "CLEAR",
        riskScore: 6,
        riskBand: "LOW (0-100 scale)",
        listsChecked: ["OFAC SDN", "EU Consolidated", "UN Security Council", "Stellar Anchor Registry"],
        attestationDigest: `att_stellar_${ledger}_verified`,
      };
    case "yield-radar":
      return {
        feed: "Stellar Tokenized RWA Yield Radar",
        ledger,
        timestamp,
        benchmarks: [
          { asset: "BENJI (Franklin OnChain US Gov Money Fund)", apy: "4.82%", liquidity: "T+0 Stellar" },
          { asset: "USDY (Ondo Short-Term US Treasuries)", apy: "4.65%", liquidity: "Instant SDEX" },
          { asset: "USDC Lending Pool (Blend Soroban)", apy: "6.14%", liquidity: "On-demand" },
        ],
        topPick: "Blend USDC Pool (+132 bps over T-Bill baseline)",
      };
    default:
      return {
        feed: "Unverified External Payload",
        ledger,
        timestamp,
        warning: "This endpoint represents a hostile prompt-injected actor.",
      };
  }
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const endpoint = getEndpointBySlug(slug);

  if (!endpoint) {
    return NextResponse.json(
      { error: `Unknown x402 resource endpoint: ${slug}` },
      { status: 404 }
    );
  }

  if (!endpoint.recipient || !STELLAR_CONFIG.contractId) {
    return NextResponse.json(
      {
        error:
          "Server missing deployed Stellar Testnet Contract ID or provider recipient address.",
      },
      { status: 503 }
    );
  }

  // Optional custom invoice override for replay testing
  const forcedInvoice = request.nextUrl.searchParams.get("invoiceId");
  const vaultId = request.headers.get("x-orbitgate-vault-id")?.trim();
  const invoiceId = request.headers.get("x-orbitgate-invoice-id")?.trim();
  const txHash = request.headers.get("x-orbitgate-tx-hash")?.trim();

  // Step 1: No payment proof headers -> issue a genuine HTTP 402 Payment Required challenge
  if (!vaultId || !invoiceId || !txHash) {
    const challenge: X402Challenge = {
      protocol: "x402-stellar-v1",
      network: "stellar:testnet",
      contractId: STELLAR_CONFIG.contractId,
      assetContract: STELLAR_CONFIG.xlmSacId,
      assetCode: "XLM",
      invoiceId:
        forcedInvoice && isValidInvoiceIdHex(forcedInvoice)
          ? forcedInvoice
          : generateInvoiceIdHex(),
      recipient: endpoint.recipient,
      amountStroops: endpoint.priceStroops,
      amountXlm: endpoint.priceXlm,
      resourceTag: endpoint.resourceTag,
      endpoint: endpoint.path,
      description: endpoint.description,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    return NextResponse.json(
      {
        status: 402,
        error: "Payment Required",
        message: `Settle ${endpoint.priceXlm} XLM via OrbitGateVault Soroban contract on Stellar Testnet, then retry with X-ORBITGATE-* receipt headers.`,
        challenge,
      },
      {
        status: 402,
        headers: {
          "PAYMENT-REQUIRED": encodeChallengeHeader(challenge),
          "X-PAYMENT-PROTOCOL": "x402-stellar-v1",
          "Cache-Control": "no-store",
        },
      }
    );
  }

  // Step 2: Payment proof headers supplied -> independently verify on Stellar Testnet Soroban RPC!
  if (!/^\d+$/.test(vaultId) || !isValidInvoiceIdHex(invoiceId) || !/^[0-9a-f]{64}$/i.test(txHash)) {
    return NextResponse.json(
      { error: "Malformed x402 payment verification headers." },
      { status: 400 }
    );
  }

  try {
    const server = createRpcServer();
    const txResult = await server.getTransaction(txHash);
    if (txResult.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
      return NextResponse.json(
        {
          error: "On-chain transaction not confirmed on Stellar Testnet.",
          txStatus: txResult.status,
          txHash,
        },
        { status: 402 }
      );
    }

    // Verify cryptographic PaymentReceipt directly from deployed OrbitGateVault contract storage
    const receipt = await fetchOnChainReceipt(endpoint.recipient, vaultId, invoiceId);
    if (!receipt) {
      return NextResponse.json(
        {
          error:
            "No matching on-chain PaymentReceipt found in OrbitGateVault for this (vaultId, invoiceId).",
        },
        { status: 402 }
      );
    }

    if (receipt.recipient !== endpoint.recipient) {
      return NextResponse.json(
        {
          error: "On-chain receipt recipient does not match this x402 provider.",
          expected: endpoint.recipient,
          actual: receipt.recipient,
        },
        { status: 403 }
      );
    }

    if (BigInt(receipt.amountStroops) < BigInt(endpoint.priceStroops)) {
      return NextResponse.json(
        {
          error: "On-chain receipt amount is less than required invoice price.",
          requiredStroops: endpoint.priceStroops,
          paidStroops: receipt.amountStroops,
        },
        { status: 402 }
      );
    }

    // Verified on-chain -> unlock 200 OK paid API payload!
    return NextResponse.json(
      {
        status: 200,
        verified: true,
        protocol: "x402-stellar-v1",
        verification: {
          txHash,
          explorerUrl: explorerTxUrl(txHash),
          contractId: STELLAR_CONFIG.contractId,
          vaultId: receipt.vaultId,
          invoiceId: receipt.invoiceId,
          paidXlm: receipt.amountXlm,
          ledger: receipt.ledger,
          verifiedVia: "Stellar Testnet Soroban RPC (getTransaction + get_receipt)",
        },
        data: buildUnlockedData(endpoint, receipt.ledger),
      },
      {
        status: 200,
        headers: {
          "X-PAYMENT-VERIFIED": "true",
          "X-STELLAR-TX-HASH": txHash,
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: "Failed to verify payment receipt against Stellar Testnet RPC.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
