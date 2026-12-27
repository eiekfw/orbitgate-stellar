"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { explorerTxUrl, truncateAddress } from "@/lib/stellar/config";

export interface AuditLedgerEntry {
  id: string;
  timestamp: string;
  resourceName: string;
  resourceTag: string;
  outcome: "settled" | "blocked";
  amountXlm: number;
  amountLabel: string;
  recipient: string;
  invoiceId: string;
  txHash?: string;
  ledger?: number;
  errorCode?: string;
  reason?: string;
}

interface ReceiptLedgerAndAnalyticsProps {
  entries: AuditLedgerEntry[];
  vaultId: string;
}

function escapeCsv(val: string | number | undefined): string {
  const s = String(val ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function ReceiptLedgerAndAnalytics({
  entries,
  vaultId,
}: ReceiptLedgerAndAnalyticsProps) {
  const settledTotal = entries
    .filter((e) => e.outcome === "settled")
    .reduce((sum, e) => sum + e.amountXlm, 0);
  const blockedTotal = entries
    .filter((e) => e.outcome === "blocked")
    .reduce((sum, e) => sum + e.amountXlm, 0);
  const settledCount = entries.filter((e) => e.outcome === "settled").length;
  const blockedCount = entries.filter((e) => e.outcome === "blocked").length;

  const chartData = [
    {
      label: "Settled (Allowed)",
      xlm: Number(settledTotal.toFixed(2)),
      color: "#10B981",
    },
    {
      label: "Blocked (Saved)",
      xlm: Number(blockedTotal.toFixed(2)),
      color: "#F43F5E",
    },
  ];

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      network: "stellar:testnet",
      vaultId,
      summary: {
        settledCount,
        settledXlm: Number(settledTotal.toFixed(4)),
        blockedCount,
        blockedCapitalSavedXlm: Number(blockedTotal.toFixed(4)),
      },
      entries,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orbitgate-vault-${vaultId}-audit.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const header = [
      "timestamp",
      "vault_id",
      "resource",
      "outcome",
      "amount_xlm",
      "recipient",
      "invoice_id",
      "tx_hash",
      "ledger",
      "error_code",
      "reason",
    ];
    const rows = entries.map((e) =>
      [
        e.timestamp,
        vaultId,
        e.resourceName,
        e.outcome,
        e.amountLabel,
        e.recipient,
        e.invoiceId,
        e.txHash || "",
        e.ledger || "",
        e.errorCode || "",
        e.reason || "",
      ]
        .map(escapeCsv)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orbitgate-vault-${vaultId}-ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="On-chain receipt audit log and capital protection analytics"
      className="space-y-4"
    >
      {/* Capital Protected Analytics Card */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]">
              Capital Settled vs. Exploits Deflected
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Counterfactual comparison of approved x402 API spend against unauthorized XLM stopped by the Soroban VM
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs">
            <div className="text-right">
              <p className="text-[var(--text-muted)]">Approved Spend</p>
              <p className="tabular-nums font-[family-name:var(--font-mono)] text-sm font-semibold text-emerald-300">
                {settledTotal.toFixed(2)} XLM ({settledCount})
              </p>
            </div>
            <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
            <div className="text-right">
              <p className="text-[var(--text-muted)]">Capital Protected</p>
              <p className="tabular-nums font-[family-name:var(--font-mono)] text-sm font-semibold text-rose-300">
                {blockedTotal.toFixed(2)} XLM ({blockedCount})
              </p>
            </div>
          </div>
        </div>

        {/* Counterfactual Impact Callout */}
        {blockedCount > 0 && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-500/35 bg-emerald-950/20 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-emerald-200">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                <strong>Counterfactual Protection:</strong> An unprotected AI agent wallet would have lost{" "}
                <span className="tabular-nums font-[family-name:var(--font-mono)] font-semibold text-rose-300">
                  {blockedTotal.toFixed(2)} XLM
                </span>{" "}
                across {blockedCount} hostile {blockedCount === 1 ? "attempt" : "attempts"}.
              </span>
            </span>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-[family-name:var(--font-mono)] text-[11px] font-semibold text-emerald-300">
              OrbitGate Loss: 0.00 XLM
            </span>
          </div>
        )}

        <div className="h-40 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              layout="vertical"
              margin={{ top: 6, right: 24, left: 16, bottom: 6 }}
            >
              <CartesianGrid stroke="#1E2F4D" strokeDasharray="3 3" horizontal={false} />
              <XAxis
                type="number"
                stroke="#6C82A3"
                tick={{ fill: "#98ABC7", fontSize: 11 }}
                unit=" XLM"
              />
              <YAxis
                type="category"
                dataKey="label"
                width={120}
                stroke="#6C82A3"
                tick={{ fill: "#ECF2F9", fontSize: 12 }}
              />
              <Tooltip
                cursor={{ fill: "rgba(255,255,255,0.03)" }}
                contentStyle={{
                  backgroundColor: "#0D1627",
                  border: "1px solid #2D4670",
                  borderRadius: "6px",
                  color: "#ECF2F9",
                  fontSize: "12px",
                }}
                formatter={(val: number) => [`${val.toFixed(2)} XLM`, "Volume"]}
              />
              <Bar dataKey="xlm" radius={[0, 4, 4, 0]} barSize={24}>
                {chartData.map((item) => (
                  <Cell key={item.label} fill={item.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Verifiable Receipt & Firewall Log Table */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2
              id="audit-table-caption"
              className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]"
            >
              Verifiable On-Chain Receipt &amp; Firewall Log
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={entries.length === 0}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-emerald-500/60 hover:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              disabled={entries.length === 0}
              className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-amber-500/60 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="rounded-md border border-dashed border-[var(--border-strong)] bg-[var(--bg-inset)] px-4 py-8 text-center">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No x402 transactions executed yet
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Run the 4-Step Autonomous Mission or click any x402 API / Red-Team Probe above to generate verifiable Stellar Testnet receipts and Soroban firewall blocks.
            </p>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="audit-table-caption"
            className="receipt-table-wrapper max-h-[360px]"
          >
            <table className="receipt-table text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-hairline)] text-[11px] font-semibold text-[var(--text-muted)]">
                  <th scope="col" className="px-3 py-2.5">
                    Resource
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Outcome
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Amount
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Stellar Proof / Diagnostic
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Invoice ID
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-[var(--bg-elevated)]/50"
                  >
                    <th scope="row" className="px-3 py-3 font-medium text-[var(--text-primary)]">
                      <div>{entry.resourceName}</div>
                      <div className="font-[family-name:var(--font-mono)] text-[11px] font-normal text-[var(--text-muted)]">
                        {entry.timestamp}
                      </div>
                    </th>
                    <td className="px-3 py-3">
                      {entry.outcome === "settled" ? (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Settled 200
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded border border-rose-500/50 bg-rose-500/15 px-2 py-0.5 font-medium text-rose-300">
                          <ShieldAlert className="h-3 w-3" aria-hidden="true" />
                          {entry.errorCode || "Blocked"}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 tabular-nums font-[family-name:var(--font-mono)] text-[var(--text-primary)]">
                      {entry.amountLabel} XLM
                    </td>
                    <td className="px-3 py-3">
                      {entry.txHash ? (
                        <a
                          href={explorerTxUrl(entry.txHash)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex cursor-pointer items-center gap-1 font-[family-name:var(--font-mono)] text-sky-300 hover:text-amber-300 hover:underline"
                        >
                          <span>
                            {truncateAddress(entry.txHash, 7, 6)}
                            {entry.ledger ? ` (#${entry.ledger})` : ""}
                          </span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      ) : entry.outcome === "settled" ? (
                        <span className="font-[family-name:var(--font-mono)] text-emerald-300">
                          {entry.ledger
                            ? `Verified on Ledger #${entry.ledger.toLocaleString()}`
                            : "Verified in Soroban storage"}
                        </span>
                      ) : (
                        <span className="text-rose-200/90">
                          {entry.reason || "Soroban VM rejected"}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-[family-name:var(--font-mono)] text-[var(--text-secondary)]">
                      {entry.invoiceId ? truncateAddress(entry.invoiceId, 8, 6) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
