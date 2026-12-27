"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Check,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Lock,
  Shield,
  Sliders,
  Unlock,
  Upload,
} from "lucide-react";
import {
  explorerAccountUrl,
  formatXlmCompact,
  truncateAddress,
} from "@/lib/stellar/config";
import type { VaultState } from "@/lib/stellar/soroban";
import type { X402EndpointSpec } from "@/lib/x402/endpoints";

interface PolicyControlRailProps {
  vault: VaultState;
  ownerBalanceXlm: string;
  endpoints: X402EndpointSpec[];
  busyAction: string | null;
  onUpdatePolicy: (params: {
    maxPerCallXlm: string;
    maxWindowBudgetXlm: string;
    windowLedgers: number;
    allowlist: string[];
  }) => Promise<void>;
  onToggleFreeze: (frozen: boolean) => Promise<void>;
  onFundVault: (amountXlm: string) => Promise<void>;
  onWithdrawVault: (amountXlm: string) => Promise<void>;
}

function formatLedgersAsHumanTime(ledgers: number): string {
  const seconds = ledgers * 5;
  if (seconds < 3600) {
    return `≈ ${Math.max(1, Math.round(seconds / 60))} min`;
  }
  const hours = seconds / 3600;
  return hours >= 24
    ? `≈ ${(hours / 24).toFixed(1)} days`
    : `≈ ${hours.toFixed(1)} hr`;
}

export function PolicyControlRail({
  vault,
  ownerBalanceXlm,
  endpoints,
  busyAction,
  onUpdatePolicy,
  onToggleFreeze,
  onFundVault,
  onWithdrawVault,
}: PolicyControlRailProps) {
  const [maxPerCall, setMaxPerCall] = useState(vault.maxPerCallXlm);
  const [maxBudget, setMaxBudget] = useState(vault.maxWindowBudgetXlm);
  const [windowLedgers, setWindowLedgers] = useState(String(vault.windowLedgers));
  const [allowlist, setAllowlist] = useState<string[]>(vault.allowlist);
  const [formError, setFormError] = useState<string | null>(null);
  const [importNote, setImportNote] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setMaxPerCall(vault.maxPerCallXlm);
    setMaxBudget(vault.maxWindowBudgetXlm);
    setWindowLedgers(String(vault.windowLedgers));
    setAllowlist(vault.allowlist);
  }, [
    vault.maxPerCallXlm,
    vault.maxWindowBudgetXlm,
    vault.windowLedgers,
    vault.allowlist,
  ]);

  const budgetCapNum = Number(BigInt(vault.maxWindowBudgetStroops)) / 1e7;
  const budgetSpentNum = Number(BigInt(vault.spentInWindowStroops)) / 1e7;
  const budgetPct =
    budgetCapNum > 0 ? Math.min(100, (budgetSpentNum / budgetCapNum) * 100) : 0;

  const verifiedProviders = endpoints.filter((e) => e.kind === "verified");
  const draftCapNum = Number(maxPerCall) || 0;
  const draftBudgetNum = Number(maxBudget) || 0;
  const draftLedgersNum = Number(windowLedgers) || 720;

  const isPolicyDirty =
    Number(maxPerCall) !== Number(vault.maxPerCallXlm) ||
    Number(maxBudget) !== Number(vault.maxWindowBudgetXlm) ||
    Number(windowLedgers) !== vault.windowLedgers ||
    allowlist.length !== vault.allowlist.length ||
    allowlist.some((a) => !vault.allowlist.includes(a));

  const handleCopy = async (label: string, val: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedKey(label);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  const applyPreset = (cap: string, budget: string, ledgers: string) => {
    setMaxPerCall(cap);
    setMaxBudget(budget);
    setWindowLedgers(ledgers);
    setFormError(null);
    setImportNote(null);
  };

  const toggleProvider = (recipient: string) => {
    setFormError(null);
    setAllowlist((prev) =>
      prev.includes(recipient)
        ? prev.filter((a) => a !== recipient)
        : [...prev, recipient]
    );
  };

  const handleExportPolicyJson = () => {
    const policyDoc = {
      schema: "orbitgate-policy-v1",
      network: "stellar:testnet",
      vaultId: vault.id,
      maxPerCallXlm: maxPerCall,
      maxWindowBudgetXlm: maxBudget,
      windowLedgers: Number(windowLedgers),
      allowlist,
    };
    const blob = new Blob([JSON.stringify(policyDoc, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `orbitgate-policy-vault-${vault.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPolicyFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<{
        maxPerCallXlm: string | number;
        maxWindowBudgetXlm: string | number;
        windowLedgers: number;
        allowlist: string[];
      }>;
      if (parsed.maxPerCallXlm !== undefined) {
        setMaxPerCall(String(parsed.maxPerCallXlm));
      }
      if (parsed.maxWindowBudgetXlm !== undefined) {
        setMaxBudget(String(parsed.maxWindowBudgetXlm));
      }
      if (parsed.windowLedgers !== undefined) {
        setWindowLedgers(String(parsed.windowLedgers));
      }
      if (Array.isArray(parsed.allowlist)) {
        setAllowlist(parsed.allowlist.filter((a) => typeof a === "string" && a.startsWith("G")));
      }
      setFormError(null);
      setImportNote(`Loaded policy draft from ${file.name} locally (click Save policy on-chain to commit).`);
    } catch {
      setFormError("Invalid policy JSON file. Expected { maxPerCallXlm, maxWindowBudgetXlm, windowLedgers, allowlist }.");
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const validateFields = (): string | null => {
    const cap = Number(maxPerCall);
    const budget = Number(maxBudget);
    const ledgers = Number(windowLedgers);
    if (!Number.isFinite(cap) || cap <= 0) {
      return "Per-call cap must be a positive XLM number.";
    }
    if (!Number.isFinite(budget) || budget <= 0) {
      return "Rolling window budget must be a positive XLM number.";
    }
    if (cap > budget) {
      return "Per-call cap cannot exceed the rolling window budget.";
    }
    if (!Number.isInteger(ledgers) || ledgers < 10) {
      return "Window duration must be an integer of at least 10 ledgers.";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateFields();
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setImportNote(null);
    await onUpdatePolicy({
      maxPerCallXlm: maxPerCall.trim(),
      maxWindowBudgetXlm: maxBudget.trim(),
      windowLedgers: Number(windowLedgers),
      allowlist,
    });
  };

  return (
    <aside
      aria-label="Owner vault controls and visual spending policy editor"
      className="space-y-4"
    >
      {/* Solvency & Dual-Actor Identity */}
      <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Soroban Vault Escrow Balance
            </p>
            <p className="mt-1 font-[family-name:var(--font-display)] text-3xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
              {formatXlmCompact(vault.balanceStroops)}{" "}
              <span className="text-base font-medium text-amber-400">XLM</span>
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-semibold ${
              vault.frozen
                ? "border-rose-500/50 bg-rose-500/15 text-rose-300"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
            }`}
          >
            {vault.frozen ? (
              <>
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                Frozen
              </>
            ) : (
              <>
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                Armed
              </>
            )}
          </span>
        </div>

        {/* Rolling Window Budget Meter */}
        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">Window budget used</span>
            <span className="tabular-nums font-[family-name:var(--font-mono)] text-[var(--text-primary)]">
              {vault.spentInWindowXlm} / {vault.maxWindowBudgetXlm} XLM
            </span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-inset)]"
            role="progressbar"
            aria-valuenow={Math.round(budgetPct)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Rolling window budget used"
          >
            <div
              className={`h-full transition-all duration-300 ${
                budgetPct >= 85
                  ? "bg-rose-500"
                  : budgetPct >= 55
                    ? "bg-amber-400"
                    : "bg-emerald-400"
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] text-[var(--text-muted)]">
            <span className="tabular-nums">Per-call cap: {vault.maxPerCallXlm} XLM</span>
            <span className="tabular-nums">
              {vault.txCount} settled · {formatLedgersAsHumanTime(vault.windowLedgers)}
            </span>
          </div>
        </div>

        {/* Owner vs Agent Dual-Key Separation */}
        <div className="mt-4 space-y-2 border-t border-[var(--border-hairline)] pt-3 text-xs">
          <div className="flex items-center justify-between gap-2 rounded bg-[var(--bg-inset)] px-2.5 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <KeyRound className="h-3 w-3 text-amber-400" aria-hidden="true" />
                <span>Owner (Custodian · {ownerBalanceXlm} XLM)</span>
              </div>
              <p className="truncate font-[family-name:var(--font-mono)] text-[var(--text-primary)]">
                {truncateAddress(vault.owner, 8, 8)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => handleCopy("owner", vault.owner)}
                className="cursor-pointer rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label="Copy owner Stellar address"
              >
                {copiedKey === "owner" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <a
                href={explorerAccountUrl(vault.owner)}
                target="_blank"
                rel="noopener noreferrer"
                className="cursor-pointer rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-amber-300"
                aria-label="View owner on Stellar Expert"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 rounded bg-[var(--bg-inset)] px-2.5 py-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                <Shield className="h-3 w-3 text-sky-400" aria-hidden="true" />
                <span>Delegated AI Agent (pay_x402 only)</span>
              </div>
              <p className="truncate font-[family-name:var(--font-mono)] text-[var(--text-primary)]">
                {truncateAddress(vault.agent, 8, 8)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => handleCopy("agent", vault.agent)}
                className="cursor-pointer rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label="Copy agent Stellar address"
              >
                {copiedKey === "agent" ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
              <a
                href={explorerAccountUrl(vault.agent)}
                target="_blank"
                rel="noopener noreferrer"
                className="cursor-pointer rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-sky-300"
                aria-label="View agent on Stellar Expert"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Owner Capital Actions */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => onFundVault("25")}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-amber-500/60 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            <span>{busyAction === "fund" ? "Funding..." : "+25 XLM Deposit"}</span>
          </button>
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => onWithdrawVault("10")}
            className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-amber-500/60 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ArrowUpFromLine className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>{busyAction === "withdraw" ? "Withdrawing..." : "Withdraw 10 XLM"}</span>
          </button>
        </div>
      </div>

      {/* Tactile Emergency Circuit Breaker Kill-Switch */}
      <div
        className={`rounded-lg border p-4 transition-colors ${
          vault.frozen
            ? "border-rose-500/70 bg-rose-950/35"
            : "border-[var(--border-hairline)] bg-[var(--bg-panel)]"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold text-[var(--text-primary)]">
              Emergency Circuit Breaker
            </h2>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {vault.frozen
                ? "Breaker tripped on-chain: all pay_x402 calls revert with #4 VaultFrozen."
                : "Flip to instantly lock Soroban contract spending."}
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => onToggleFreeze(!vault.frozen)}
            aria-pressed={vault.frozen}
            className={`inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
              vault.frozen
                ? "border-emerald-400 bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                : "border-rose-400/60 bg-rose-600 text-white hover:bg-rose-500"
            }`}
          >
            <span
              className={`inline-flex h-5 w-8 items-center rounded-full p-0.5 transition-colors ${
                vault.frozen ? "bg-slate-900/40 justify-end" : "bg-rose-950/60 justify-start"
              }`}
              aria-hidden="true"
            >
              <span className="h-4 w-4 rounded-full bg-white shadow" />
            </span>
            {vault.frozen ? (
              <span className="inline-flex items-center gap-1">
                <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === "freeze" ? "Updating..." : "Unfreeze Vault"}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                {busyAction === "freeze" ? "Freezing..." : "Freeze Vault"}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Visual Policy Sliders + Safe-Zone Impact Ruler */}
      <form
        onSubmit={handleSubmit}
        aria-labelledby="policy-form-heading"
        className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4"
        noValidate
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <h2
              id="policy-form-heading"
              className="font-[family-name:var(--font-display)] text-sm font-semibold text-[var(--text-primary)]"
            >
              Visual Policy Guardrails
            </h2>
          </div>

          <div className="flex items-center gap-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleImportPolicyFile}
              className="sr-only"
              aria-label="Import local policy JSON file"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:border-amber-500/50 hover:text-[var(--text-primary)]"
              title="Import local policy JSON config (parsed in browser)"
            >
              <Upload className="h-3 w-3" aria-hidden="true" />
              <span>Import</span>
            </button>
            <button
              type="button"
              onClick={handleExportPolicyJson}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] px-2 py-1 text-[11px] text-[var(--text-secondary)] hover:border-amber-500/50 hover:text-[var(--text-primary)]"
              title="Export current policy config as JSON"
            >
              <Download className="h-3 w-3" aria-hidden="true" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* 1-Click Scenario Presets */}
        <div className="mb-3.5 grid grid-cols-3 gap-1.5">
          {[
            { label: "Strict", sub: "0.80 XLM", cap: "0.80", budget: "5.00", ledgers: "720" },
            { label: "Balanced", sub: "2.00 XLM", cap: "2.00", budget: "10.00", ledgers: "720" },
            { label: "High-Vol", sub: "5.00 XLM", cap: "5.00", budget: "25.00", ledgers: "1440" },
          ].map((preset) => {
            const active =
              Number(maxPerCall) === Number(preset.cap) &&
              Number(maxBudget) === Number(preset.budget);
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => applyPreset(preset.cap, preset.budget, preset.ledgers)}
                className={`cursor-pointer rounded border px-2 py-1.5 text-center transition-colors ${
                  active
                    ? "border-amber-500/70 bg-amber-500/15 text-amber-200"
                    : "border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                }`}
              >
                <div className="text-[11px] font-semibold">{preset.label}</div>
                <div className="font-[family-name:var(--font-mono)] text-[10px] opacity-80">
                  {preset.sub}
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          {/* Per-Call Cap Slider + Live Safe-Zone API Preview */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label
                htmlFor="max-per-call"
                className="font-medium text-[var(--text-secondary)]"
              >
                Max per API call
              </label>
              <span className="tabular-nums font-[family-name:var(--font-mono)] font-semibold text-amber-300">
                {draftCapNum.toFixed(2)} XLM
              </span>
            </div>
            <input
              id="max-per-call"
              name="maxPerCall"
              type="range"
              min="0.25"
              max="5.00"
              step="0.05"
              value={Math.min(5, Math.max(0.25, draftCapNum || 0.25))}
              onChange={(e) => {
                const v = Number(e.target.value).toFixed(2);
                setMaxPerCall(v);
                if (Number(v) > draftBudgetNum) {
                  setMaxBudget(v);
                }
                setFormError(null);
              }}
              className="w-full cursor-pointer accent-amber-500"
            />

            {/* Live Safe-Zone Impact Ruler */}
            <div className="mt-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-2">
              <div className="mb-1.5 flex items-center justify-between text-[10px] text-[var(--text-muted)]">
                <span>Live policy preview (before committing on-chain)</span>
                <span>500 XLM Rogue → Blocked</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {verifiedProviders.map((ep) => {
                  const price = Number(ep.priceXlm);
                  const underCap = price <= draftCapNum;
                  const listed = allowlist.includes(ep.recipient);
                  const passes = underCap && listed;
                  return (
                    <div
                      key={ep.slug}
                      className={`rounded border px-1.5 py-1 text-center text-[10px] ${
                        passes
                          ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
                          : "border-rose-500/45 bg-rose-500/10 text-rose-300"
                      }`}
                    >
                      <div className="truncate font-semibold">
                        {ep.slug === "fx-oracle"
                          ? "FX 0.50"
                          : ep.slug === "sanctions-kyb"
                            ? "KYB 1.00"
                            : "Yield 0.75"}
                      </div>
                      <div className="font-[family-name:var(--font-mono)] text-[9px]">
                        {passes ? "PASS" : !underCap ? "BLOCK #7" : "BLOCK #9"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Rolling Window Budget Slider */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label
                htmlFor="max-window-budget"
                className="font-medium text-[var(--text-secondary)]"
              >
                Rolling window budget
              </label>
              <span className="tabular-nums font-[family-name:var(--font-mono)] font-semibold text-[var(--text-primary)]">
                {draftBudgetNum.toFixed(2)} XLM
              </span>
            </div>
            <input
              id="max-window-budget"
              name="maxWindowBudget"
              type="range"
              min="1.00"
              max="40.00"
              step="0.50"
              value={Math.min(40, Math.max(1, draftBudgetNum || 1))}
              onChange={(e) => {
                setMaxBudget(Number(e.target.value).toFixed(2));
                setFormError(null);
              }}
              className="w-full cursor-pointer accent-amber-500"
            />
          </div>

          {/* Window Duration Ledgers */}
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label
                htmlFor="window-ledgers"
                className="font-medium text-[var(--text-secondary)]"
              >
                Window duration
              </label>
              <span className="tabular-nums font-[family-name:var(--font-mono)] text-[11px] text-sky-300">
                {draftLedgersNum} ledgers ({formatLedgersAsHumanTime(draftLedgersNum)})
              </span>
            </div>
            <input
              id="window-ledgers"
              name="windowLedgers"
              type="range"
              min="60"
              max="2880"
              step="60"
              value={Math.min(2880, Math.max(60, draftLedgersNum))}
              onChange={(e) => {
                setWindowLedgers(e.target.value);
                setFormError(null);
              }}
              className="w-full cursor-pointer accent-sky-400"
            />
          </div>

          {/* Allowlist Toggle Checkboxes */}
          <fieldset className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-3">
            <legend className="px-1 text-xs font-medium text-[var(--text-secondary)]">
              Approved x402 provider allowlist
            </legend>
            <div className="mt-1 space-y-2">
              {verifiedProviders.map((provider) => {
                const checked = allowlist.includes(provider.recipient);
                return (
                  <label
                    key={provider.slug}
                    className="flex cursor-pointer items-center justify-between gap-2 text-xs text-[var(--text-primary)]"
                  >
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleProvider(provider.recipient)}
                        className="h-4 w-4 accent-amber-500"
                      />
                      <span>{provider.name}</span>
                    </span>
                    <span className="tabular-nums font-[family-name:var(--font-mono)] text-[11px] text-[var(--text-muted)]">
                      {provider.priceXlm} XLM
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {importNote && (
            <p className="rounded border border-sky-500/40 bg-sky-500/10 px-2.5 py-2 text-xs text-sky-200">
              {importNote}
            </p>
          )}

          {formError && (
            <p
              role="alert"
              className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-300"
            >
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={Boolean(busyAction)}
            className={`min-h-[44px] w-full cursor-pointer rounded-md px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              isPolicyDirty
                ? "bg-amber-500 text-slate-950 hover:bg-amber-400"
                : "border border-amber-500/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500 hover:text-slate-950"
            }`}
          >
            {busyAction === "policy"
              ? "Committing policy to Stellar Testnet..."
              : isPolicyDirty
                ? "Save updated policy on-chain"
                : "Save policy on-chain"}
          </button>
        </div>
      </form>
    </aside>
  );
}
