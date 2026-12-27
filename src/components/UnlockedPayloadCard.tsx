"use client";

import { CheckCircle2, ShieldCheck, TrendingUp, ArrowRightLeft } from "lucide-react";

interface UnlockedPayloadCardProps {
  endpointPath: string;
  payload: Record<string, unknown>;
  ledger?: number;
}

export function UnlockedPayloadCard({
  endpointPath,
  payload,
  ledger,
}: UnlockedPayloadCardProps) {
  const data = (payload.data || {}) as Record<string, unknown>;

  const renderVisualIntel = () => {
    // 1. FX Corridor Oracle Visual Cards
    if (endpointPath.includes("fx-oracle") && Array.isArray(data.corridors)) {
      const corridors = data.corridors as Array<{
        pair: string;
        anchorRate: number;
        sdexSpreadBps: number;
        depthUsd: string;
      }>;
      return (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{String(data.feed || "FX Oracle Snapshot")}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {corridors.map((c) => (
              <div
                key={c.pair}
                className="rounded border border-emerald-500/25 bg-[var(--bg-inset)] p-2.5"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--text-primary)]">{c.pair}</span>
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[10px] text-emerald-300">
                    {c.sdexSpreadBps} bps
                  </span>
                </div>
                <p className="mt-1 font-[family-name:var(--font-display)] text-lg font-bold tabular-nums text-[var(--text-primary)]">
                  {c.anchorRate}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  SDEX Depth: <span className="text-[var(--text-secondary)]">{c.depthUsd}</span>
                </p>
              </div>
            ))}
          </div>
          {Boolean(data.recommendedRoute) && (
            <p className="rounded bg-emerald-500/10 px-2.5 py-1.5 text-[11px] text-emerald-200">
              Optimal Route: {String(data.recommendedRoute)}
            </p>
          )}
        </div>
      );
    }

    // 2. Sanctions & KYB Risk Gauge Card
    if (endpointPath.includes("sanctions-kyb") && typeof data.riskScore === "number") {
      const score = data.riskScore;
      const lists = Array.isArray(data.listsChecked) ? (data.listsChecked as string[]) : [];
      return (
        <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-12">
          <div className="flex items-center gap-3 rounded border border-emerald-500/30 bg-[var(--bg-inset)] p-3 sm:col-span-5">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
              <svg viewBox="0 0 48 48" className="h-14 w-14 -rotate-90" aria-hidden="true">
                <circle cx="24" cy="24" r="19" fill="none" stroke="#1E2F4D" strokeWidth="5" />
                <circle
                  cx="24"
                  cy="24"
                  r="19"
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="5"
                  strokeDasharray={2 * Math.PI * 19}
                  strokeDashoffset={2 * Math.PI * 19 * (1 - score / 100)}
                  strokeLinecap="round"
                />
              </svg>
              <span className="absolute font-[family-name:var(--font-mono)] text-xs font-bold text-emerald-300">
                {score}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-1 text-xs font-bold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{String(data.screeningStatus || "CLEAR")}</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)]">
                Risk {score}/100 · Low Risk
              </p>
              <p className="mt-0.5 font-[family-name:var(--font-mono)] text-[10px] text-[var(--text-muted)]">
                {String(data.attestationDigest || "")}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:col-span-7">
            {lists.map((item) => (
              <div
                key={item}
                className="flex items-center gap-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] px-2.5 py-2 text-[11px] text-[var(--text-primary)]"
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                <span className="truncate">{item}</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    // 3. Tokenized RWA Yield Radar Bar Comparison
    if (endpointPath.includes("yield-radar") && Array.isArray(data.benchmarks)) {
      const benchmarks = data.benchmarks as Array<{
        asset: string;
        apy: string;
        liquidity: string;
      }>;
      return (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{String(data.feed || "Tokenized RWA Yield Radar")}</span>
          </div>
          <div className="space-y-2">
            {benchmarks.map((b) => {
              const apyNum = parseFloat(b.apy) || 0;
              const widthPct = Math.min(100, (apyNum / 7.5) * 100);
              return (
                <div
                  key={b.asset}
                  className="rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--text-primary)]">{b.asset}</span>
                    <span className="tabular-nums font-[family-name:var(--font-mono)] font-semibold text-emerald-300">
                      {b.apy} APY
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--bg-ground)]">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)]">{b.liquidity}</span>
                  </div>
                </div>
              );
            })}
          </div>
          {Boolean(data.topPick) && (
            <p className="rounded bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-200">
              Top Allocation Signal: {String(data.topPick)}
            </p>
          )}
        </div>
      );
    }

    return null;
  };

  const visualIntel = renderVisualIntel();

  return (
    <div className="mt-3 rounded border border-emerald-500/35 bg-[var(--bg-ground)]/85 p-3">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-hairline)] pb-2">
        <span className="font-semibold text-emerald-300">
          HTTP 200 OK — Unlocked Intelligence (On-Chain Receipt Verified)
        </span>
        {ledger && (
          <span className="tabular-nums font-[family-name:var(--font-mono)] text-[11px] text-[var(--text-muted)]">
            Ledger #{ledger.toLocaleString()}
          </span>
        )}
      </div>

      {visualIntel}

      <details className="mt-2.5">
        <summary className="cursor-pointer text-[11px] text-[var(--text-muted)] hover:text-[var(--text-secondary)]">
          Inspect raw JSON payload &amp; Soroban RPC verification proof
        </summary>
        <pre className="mt-1.5 max-h-44 overflow-auto rounded bg-[var(--bg-inset)] p-2.5 font-[family-name:var(--font-mono)] text-[11px] leading-relaxed text-emerald-100/90">
          {JSON.stringify(payload, null, 2)}
        </pre>
      </details>
    </div>
  );
}
