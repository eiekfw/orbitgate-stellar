"use client";

import { useState } from "react";
import {
  Activity,
  CheckCircle2,
  ExternalLink,
  Network,
  ShieldAlert,
  Terminal,
} from "lucide-react";
import { STELLAR_CONFIG, explorerTxUrl, truncateAddress } from "@/lib/stellar/config";
import type { VaultErrorInfo } from "@/lib/stellar/errors";
import type { VaultState } from "@/lib/stellar/soroban";
import type { X402Challenge } from "@/lib/x402/protocol";
import {
  OrbitalTopologySvg,
  type TopologyNodeAction,
} from "./OrbitalTopologySvg";
import { UnlockedPayloadCard } from "./UnlockedPayloadCard";

export type PipelineStage =
  | "idle"
  | "requesting_402"
  | "signing_soroban"
  | "verifying_api"
  | "settled"
  | "blocked";

export interface ExecutionTrace {
  id: string;
  timestamp: string;
  endpointName: string;
  endpointPath: string;
  amountXlm: string;
  recipient: string;
  stage: PipelineStage;
  challenge?: X402Challenge;
  txHash?: string;
  ledger?: number;
  latencyMs?: number;
  unlockedPayload?: Record<string, unknown>;
  vaultError?: VaultErrorInfo | null;
  rawError?: string;
  isHeistProbe?: boolean;
}

interface ProtocolPipelineProps {
  vault: VaultState;
  activeTrace: ExecutionTrace | null;
  blockedTotalXlm: number;
  onNodeClick?: (node: TopologyNodeAction) => void;
  readOnly?: boolean;
}

export function ProtocolPipeline({
  vault,
  activeTrace,
  blockedTotalXlm,
  onNodeClick,
  readOnly = false,
}: ProtocolPipelineProps) {
  const [showWireDiff, setShowWireDiff] = useState(false);
  const stage = activeTrace?.stage ?? "idle";

  return (
    <section
      aria-label="Live orbital x402 and Soroban firewall topology"
      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4 sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]">
            Live Orbital Payment Firewall Topology
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {stage === "idle" && (
            <span className="rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] px-2.5 py-0.5 text-[var(--text-secondary)]">
              {readOnly
                ? "Read-only on-chain audit snapshot from Stellar Testnet"
                : "Click a node on the diagram or run a mission below"}
            </span>
          )}
          {(stage === "requesting_402" ||
            stage === "signing_soroban" ||
            stage === "verifying_api") && (
            <span className="rounded border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 font-medium text-sky-300">
              {stage === "requesting_402" && "1/3 Fetching HTTP 402 invoice challenge..."}
              {stage === "signing_soroban" &&
                "2/3 Evaluating pay_x402 inside Stellar Testnet Soroban VM..."}
              {stage === "verifying_api" &&
                "3/3 Verifying on-chain receipt via Soroban RPC..."}
            </span>
          )}
          {stage === "settled" && (
            <span className="inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              Settled on Stellar Testnet ({activeTrace?.latencyMs} ms)
            </span>
          )}
          {stage === "blocked" && (
            <span className="inline-flex items-center gap-1 rounded border border-rose-500/60 bg-rose-500/15 px-2.5 py-0.5 font-medium text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Deflected by Soroban VM — 0.00 XLM leaked
            </span>
          )}
        </div>
      </div>

      {/* Interactive Live SVG Firewall Topology */}
      <OrbitalTopologySvg
        vault={vault}
        activeTrace={activeTrace}
        blockedTotalXlm={blockedTotalXlm}
        onNodeClick={onNodeClick}
        readOnly={readOnly}
      />

      {/* Detailed Wire Output & Visual Unlocked Intelligence */}
      {activeTrace && (
        <div
          className={`mt-4 rounded-md border p-3.5 text-xs ${
            stage === "blocked"
              ? "border-rose-500/45 bg-rose-950/25"
              : stage === "settled"
                ? "border-emerald-500/40 bg-emerald-950/20"
                : "border-[var(--border-hairline)] bg-[var(--bg-inset)]"
          }`}
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
            <div className="flex flex-wrap items-center gap-2">
              <Terminal className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span className="font-semibold text-[var(--text-primary)]">
                {activeTrace.endpointName}
              </span>
              <span className="font-[family-name:var(--font-mono)] text-[var(--text-secondary)]">
                {activeTrace.endpointPath}
              </span>
              <span className="tabular-nums rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-amber-300">
                {activeTrace.amountXlm} XLM
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowWireDiff((v) => !v)}
                aria-expanded={showWireDiff}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-medium text-sky-300 transition-colors hover:border-sky-400"
              >
                <Network className="h-3 w-3" aria-hidden="true" />
                <span>{showWireDiff ? "Hide HTTP 402 Wire" : "Inspect HTTP 402 Wire"}</span>
              </button>

              {activeTrace.txHash && (
                <a
                  href={explorerTxUrl(activeTrace.txHash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex cursor-pointer items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
                >
                  <span>Verify on Stellar Expert</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          {/* 3-Frame HTTP 402 <-> Soroban Wire Inspector */}
          {showWireDiff && (
            <div className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-3">
              <div className="rounded border border-sky-500/35 bg-[var(--bg-ground)] p-2.5 font-[family-name:var(--font-mono)] text-[11px]">
                <div className="mb-1 flex items-center justify-between text-sky-300">
                  <span className="font-semibold">Frame 1 · HTTP 402</span>
                  <span>Challenge</span>
                </div>
                <pre className="overflow-x-auto text-[10px] leading-relaxed text-[var(--text-secondary)]">
{`GET ${activeTrace.endpointPath}
<- HTTP/1.1 402 Payment Required
X-PAYMENT-PROTOCOL: x402-stellar-v1
amount: ${activeTrace.amountXlm} XLM
invoice: ${activeTrace.challenge ? truncateAddress(activeTrace.challenge.invoiceId, 8, 6) : "direct_call"}`}
                </pre>
              </div>

              <div className="rounded border border-amber-500/35 bg-[var(--bg-ground)] p-2.5 font-[family-name:var(--font-mono)] text-[11px]">
                <div className="mb-1 flex items-center justify-between text-amber-300">
                  <span className="font-semibold">Frame 2 · Soroban VM</span>
                  <span>{stage === "blocked" ? "REVERTED" : "INVOKED"}</span>
                </div>
                <pre className="overflow-x-auto text-[10px] leading-relaxed text-[var(--text-secondary)]">
{`contract: ${truncateAddress(STELLAR_CONFIG.contractId, 6, 5)}
fn: ${activeTrace.isHeistProbe ? "withdraw_vault" : "pay_x402"}(vault=${vault.id})
to: ${truncateAddress(activeTrace.recipient, 6, 5)}
result: ${
  stage === "blocked"
    ? activeTrace.vaultError
      ? `Error(Contract, #${activeTrace.vaultError.code})`
      : "REJECTED"
    : activeTrace.txHash
      ? `OK (${truncateAddress(activeTrace.txHash, 6, 5)})`
      : "PENDING"
}`}
                </pre>
              </div>

              <div
                className={`rounded border p-2.5 font-[family-name:var(--font-mono)] text-[11px] ${
                  stage === "settled"
                    ? "border-emerald-500/40 bg-[var(--bg-ground)]"
                    : "border-rose-500/40 bg-[var(--bg-ground)]"
                }`}
              >
                <div
                  className={`mb-1 flex items-center justify-between ${
                    stage === "settled" ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  <span className="font-semibold">
                    Frame 3 · {stage === "settled" ? "HTTP 200 OK" : "Blocked"}
                  </span>
                  <span>RPC Verify</span>
                </div>
                <pre className="overflow-x-auto text-[10px] leading-relaxed text-[var(--text-secondary)]">
{stage === "settled"
  ? `GET ${activeTrace.endpointPath}
X-ORBITGATE-VAULT-ID: ${vault.id}
<- HTTP/1.1 200 OK
X-PAYMENT-VERIFIED: true
ledger: #${activeTrace.ledger ?? "confirmed"}`
  : `API retry skipped.
Soroban VM enforced policy:
0.00 XLM moved on-chain.`}
                </pre>
              </div>
            </div>
          )}

          {activeTrace.challenge && !showWireDiff && (
            <div className="mt-2.5 grid grid-cols-1 gap-2 font-[family-name:var(--font-mono)] text-[11px] text-[var(--text-secondary)] sm:grid-cols-3">
              <div>
                <span className="text-[var(--text-muted)]">Invoice ID: </span>
                <span className="text-[var(--text-primary)]">
                  {truncateAddress(activeTrace.challenge.invoiceId, 10, 8)}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Recipient: </span>
                <span className="text-[var(--text-primary)]">
                  {truncateAddress(activeTrace.recipient, 6, 6)}
                </span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">HTTP Challenge: </span>
                <span className="text-sky-300">402 Payment Required</span>
              </div>
            </div>
          )}

          {/* Blocked diagnostic */}
          {stage === "blocked" && (
            <div className="mt-3 rounded border border-rose-500/40 bg-[var(--bg-ground)]/80 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[11px] font-semibold text-rose-300">
                  {activeTrace.vaultError
                    ? `Error(Contract, #${activeTrace.vaultError.code}) ${activeTrace.vaultError.variant}`
                    : "Soroban VM Rejected"}
                </span>
                <span className="font-semibold text-rose-100">
                  {activeTrace.vaultError?.title || "On-chain policy check failed"}
                </span>
              </div>
              <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">
                {activeTrace.vaultError?.explanation || activeTrace.rawError}
              </p>
              {activeTrace.rawError && (
                <details className="mt-2">
                  <summary className="cursor-pointer text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
                    Inspect raw Soroban RPC host diagnostic
                  </summary>
                  <pre className="mt-1.5 overflow-x-auto rounded bg-[var(--bg-inset)] p-2 font-[family-name:var(--font-mono)] text-[11px] text-rose-200/90">
                    {activeTrace.rawError}
                  </pre>
                </details>
              )}
            </div>
          )}

          {/* Settled Visual Intelligence Card */}
          {stage === "settled" && activeTrace.unlockedPayload && (
            <UnlockedPayloadCard
              endpointPath={activeTrace.endpointPath}
              payload={activeTrace.unlockedPayload}
              ledger={activeTrace.ledger}
            />
          )}
        </div>
      )}
    </section>
  );
}
