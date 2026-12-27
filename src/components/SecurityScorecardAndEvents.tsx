"use client";

import {
  CheckCircle2,
  ExternalLink,
  Radio,
  RefreshCw,
  Shield,
  ShieldCheck,
} from "lucide-react";
import { explorerTxUrl, truncateAddress } from "@/lib/stellar/config";
import type { DecodedContractEvent } from "@/app/api/vault/[id]/route";

export interface InvariantSpec {
  code: number;
  label: string;
  rule: string;
}

export const FIREWALL_INVARIANTS: InvariantSpec[] = [
  { code: 7, label: "#7 Per-Call Cap", rule: "Stops 500 XLM drain" },
  { code: 8, label: "#8 Window Budget", rule: "Stops retry loops" },
  { code: 9, label: "#9 Allowlist", rule: "Stops unlisted wallets" },
  { code: 10, label: "#10 Replay Guard", rule: "Blocks duplicate 32B ID" },
  { code: 2, label: "#2 Owner Auth", rule: "Blocks agent heist" },
  { code: 4, label: "#4 Kill-Switch", rule: "Instant on-chain freeze" },
];

interface SecurityScorecardAndEventsProps {
  provenErrorCodes: number[];
  events: DecodedContractEvent[];
  loadingEvents: boolean;
  onRefreshEvents: () => void;
}

export function SecurityScorecardAndEvents({
  provenErrorCodes,
  events,
  loadingEvents,
  onRefreshEvents,
}: SecurityScorecardAndEventsProps) {
  const provenSet = new Set(provenErrorCodes);
  const provenCount = FIREWALL_INVARIANTS.filter((i) =>
    provenSet.has(i.code)
  ).length;

  return (
    <section
      aria-label="Soroban firewall invariant scorecard and live contract event stream"
      className="grid grid-cols-1 gap-4 xl:grid-cols-12"
    >
      {/* 6-Invariant Live Firewall Scorecard */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4 xl:col-span-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-[var(--text-primary)]">
              Soroban VM Security Scorecard
            </h2>
          </div>
          <span
            className={`tabular-nums rounded px-2 py-0.5 font-[family-name:var(--font-mono)] text-[11px] font-semibold ${
              provenCount === FIREWALL_INVARIANTS.length
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-[var(--bg-elevated)] text-amber-300"
            }`}
          >
            {provenCount}/{FIREWALL_INVARIANTS.length} Proven Live
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {FIREWALL_INVARIANTS.map((inv) => {
            const proven = provenSet.has(inv.code);
            return (
              <div
                key={inv.code}
                className={`rounded-md border p-2.5 text-xs transition-colors ${
                  proven
                    ? "border-emerald-500/45 bg-emerald-500/10"
                    : "border-[var(--border-hairline)] bg-[var(--bg-inset)]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`font-[family-name:var(--font-mono)] text-[11px] font-semibold ${
                      proven ? "text-emerald-300" : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {inv.label}
                  </span>
                  {proven ? (
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                  ) : (
                    <Shield
                      className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                  {inv.rule}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Soroban RPC Contract Event Stream */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4 xl:col-span-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Radio className="h-4 w-4 text-sky-400" aria-hidden="true" />
            <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-[var(--text-primary)]">
              Live Soroban Contract Events (RPC)
            </h2>
          </div>
          <button
            type="button"
            onClick={onRefreshEvents}
            disabled={loadingEvents}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:border-sky-400 hover:text-sky-200 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3 w-3 ${loadingEvents ? "animate-spin" : ""}`}
              aria-hidden="true"
            />
            <span>Sync</span>
          </button>
        </div>

        {events.length === 0 ? (
          <div className="rounded-md border border-dashed border-[var(--border-hairline)] bg-[var(--bg-inset)] px-3 py-6 text-center text-xs text-[var(--text-muted)]">
            No recent Soroban contract events indexed yet — execute any vault action and click Sync.
          </div>
        ) : (
          <ul className="max-h-40 space-y-1.5 overflow-y-auto pr-1 text-xs">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="flex items-center justify-between gap-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] px-2.5 py-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] font-semibold text-sky-300">
                      {ev.eventType}
                    </span>
                    <span className="truncate text-[11px] text-[var(--text-primary)]">
                      {ev.summary}
                    </span>
                  </div>
                </div>
                <a
                  href={explorerTxUrl(ev.txHash)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1 font-[family-name:var(--font-mono)] text-[10px] text-amber-300 hover:underline"
                  title={`Ledger #${ev.ledger} · ${ev.txHash}`}
                >
                  <span>#{ev.ledger}</span>
                  <span className="hidden sm:inline">
                    ({truncateAddress(ev.txHash, 4, 4)})
                  </span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
