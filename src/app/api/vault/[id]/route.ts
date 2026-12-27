import { NextRequest, NextResponse } from "next/server";
import { scValToNative } from "@stellar/stellar-sdk";
import { STELLAR_CONFIG } from "@/lib/stellar/config";
import {
  createRpcServer,
  fetchVaultReceipts,
  fetchVaultState,
} from "@/lib/stellar/soroban";
import { getX402Endpoints } from "@/lib/x402/endpoints";

export interface DecodedContractEvent {
  id: string;
  ledger: number;
  ledgerClosedAt: string;
  txHash: string;
  eventType: string;
  summary: string;
}

function formatEventSummary(topicName: string, rawVal: unknown): string {
  if (rawVal && typeof rawVal === "object") {
    const obj = rawVal as Record<string, unknown>;
    if (obj.amount !== undefined) {
      const xlm = (Number(BigInt(obj.amount as bigint | string | number)) / 1e7).toFixed(2);
      if (obj.resource_tag) {
        return `Settled ${xlm} XLM for ${String(obj.resource_tag)}`;
      }
      return `Amount ${xlm} XLM`;
    }
    if (obj.initial_deposit !== undefined) {
      const xlm = (
        Number(BigInt(obj.initial_deposit as bigint | string | number)) / 1e7
      ).toFixed(2);
      return `Vault initialized with ${xlm} XLM escrow`;
    }
    if (obj.max_per_call !== undefined) {
      const cap = (Number(BigInt(obj.max_per_call as bigint | string | number)) / 1e7).toFixed(2);
      return `Policy updated (max ${cap} XLM/call)`;
    }
    if (obj.frozen !== undefined) {
      return obj.frozen ? "Emergency Kill-Switch ENGAGED" : "Vault UNFROZEN";
    }
  }
  return topicName;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!/^\d+$/.test(id) || BigInt(id) <= 0n) {
    return NextResponse.json(
      { error: "Vault ID must be a positive integer." },
      { status: 400 }
    );
  }

  const probeAccount = getX402Endpoints()[0]?.recipient;
  if (!probeAccount || !STELLAR_CONFIG.contractId) {
    return NextResponse.json(
      { error: "Contract configuration missing on server." },
      { status: 503 }
    );
  }

  try {
    const [vault, receipts] = await Promise.all([
      fetchVaultState(probeAccount, id),
      fetchVaultReceipts(probeAccount, id),
    ]);

    if (!vault) {
      return NextResponse.json(
        { error: `Vault #${id} was not found on Stellar Testnet contract ${STELLAR_CONFIG.contractId}.` },
        { status: 404 }
      );
    }

    // Fetch recent real contract events from Stellar Testnet Soroban RPC
    let events: DecodedContractEvent[] = [];
    try {
      const server = createRpcServer();
      const latest = await server.getLatestLedger();
      const startLedger = Math.max(1, latest.sequence - 2500);
      const evResp = await server.getEvents({
        startLedger,
        filters: [
          {
            type: "contract",
            contractIds: [STELLAR_CONFIG.contractId],
          },
        ],
        limit: 20,
      });

      events = (evResp.events || [])
        .map((ev) => {
          let topicName = "ContractEvent";
          let matchedVault = false;
          try {
            const decodedTopics = ev.topic.map((t) => scValToNative(t));
            if (decodedTopics[0]) topicName = String(decodedTopics[0]);
            if (decodedTopics.some((t) => String(t) === id)) {
              matchedVault = true;
            }
          } catch {
            // Keep default topicName
          }

          let summary = topicName;
          try {
            const decodedVal = scValToNative(ev.value);
            summary = formatEventSummary(topicName, decodedVal);
          } catch {
            // Keep fallback
          }

          return {
            id: ev.id,
            ledger: ev.ledger,
            ledgerClosedAt: ev.ledgerClosedAt,
            txHash: ev.txHash,
            eventType: topicName,
            summary,
            matchedVault,
          };
        })
        .filter((e) => e.matchedVault)
        .slice(-12)
        .reverse()
        .map((e) => ({
          id: e.id,
          ledger: e.ledger,
          ledgerClosedAt: e.ledgerClosedAt,
          txHash: e.txHash,
          eventType: e.eventType,
          summary: e.summary,
        }));
    } catch {
      // Event indexing is best-effort if ledger window rolled
      events = [];
    }

    return NextResponse.json(
      {
        ok: true,
        contractId: STELLAR_CONFIG.contractId,
        vault,
        receipts,
        events,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: "Failed to query Stellar Testnet Soroban RPC.",
        details: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
