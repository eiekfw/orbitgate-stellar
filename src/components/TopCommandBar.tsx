"use client";

import { useState } from "react";
import {
  Check,
  Eye,
  ExternalLink,
  Link2,
  Radio,
  RotateCcw,
  Shield,
  Wallet,
} from "lucide-react";
import {
  STELLAR_CONFIG,
  explorerContractUrl,
  truncateAddress,
} from "@/lib/stellar/config";

export interface NetworkTelemetry {
  ok: boolean;
  latestLedger: number | null;
  protocolVersion: number | null;
  rpcStatus: string;
}

interface TopCommandBarProps {
  network: NetworkTelemetry;
  vaultId: string | null;
  ownerMode: "sandbox" | "freighter" | "auditor" | null;
  onResetSession: () => void;
  busy: boolean;
}

export function TopCommandBar({
  network,
  vaultId,
  ownerMode,
  onResetSession,
  busy,
}: TopCommandBarProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const contractId = STELLAR_CONFIG.contractId;

  const handleCopyAuditorLink = async () => {
    if (!vaultId || typeof window === "undefined") return;
    try {
      const shareUrl = `${window.location.origin}/?vault=${encodeURIComponent(vaultId)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-hairline)] bg-[var(--bg-ground)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand mark */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-amber-500/40 bg-amber-500/10">
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="text-amber-400"
            >
              <circle
                cx="12"
                cy="12"
                r="9"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray="4 2.5"
              />
              <path
                d="M8.5 7.5V16.5M15.5 7.5V16.5M6.5 12H17.5"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
              <circle cx="12" cy="12" r="2.2" fill="#F59E0B" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[var(--text-primary)]">
                OrbitGate
              </span>
              <span className="rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-[11px] font-medium text-sky-300">
                x402 + Soroban
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)]">
              On-chain payment firewall for autonomous Stellar AI agents
            </p>
          </div>
        </div>

        {/* Live Stellar Testnet Telemetry & Session */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <div
            className="flex items-center gap-2 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs"
            title="Live Stellar Testnet Soroban RPC status"
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                network.ok ? "text-emerald-400" : "text-rose-400"
              }`}
              aria-hidden="true"
            />
            <span className="font-medium text-[var(--text-primary)]">
              Stellar Testnet
            </span>
            {network.latestLedger ? (
              <span className="tabular-nums font-[family-name:var(--font-mono)] text-[var(--text-secondary)]">
                #{network.latestLedger.toLocaleString()}
                {network.protocolVersion ? ` (P${network.protocolVersion})` : ""}
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">Connecting...</span>
            )}
          </div>

          {contractId && (
            <a
              href={explorerContractUrl(contractId)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[var(--text-secondary)] transition-colors hover:border-amber-500/50 hover:text-amber-300"
              title={`Inspect deployed OrbitGateVault contract ${contractId} on Stellar Expert`}
            >
              <Shield className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              <span>{truncateAddress(contractId, 5, 5)}</span>
              <ExternalLink className="h-3 w-3 opacity-70" aria-hidden="true" />
            </a>
          )}

          {vaultId && (
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                  ownerMode === "auditor"
                    ? "border-sky-500/45 bg-sky-500/15 text-sky-200"
                    : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                }`}
              >
                {ownerMode === "auditor" ? (
                  <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  Vault #{vaultId} (
                  {ownerMode === "freighter"
                    ? "Freighter"
                    : ownerMode === "auditor"
                      ? "Read-Only Audit"
                      : "Sandbox"}
                  )
                </span>
              </span>

              <button
                type="button"
                onClick={handleCopyAuditorLink}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-sky-400/60 hover:text-sky-200"
                title="Copy shareable read-only on-chain auditor URL (?vault=...)"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span className="hidden sm:inline">Copied URL</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">Share Audit</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onResetSession}
                disabled={busy}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-panel)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
                title="Return to vault launcher"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">
                  {ownerMode === "auditor" ? "Exit Audit" : "New Vault"}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
