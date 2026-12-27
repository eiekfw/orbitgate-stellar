"use client";

import type { VaultState } from "@/lib/stellar/soroban";
import type { ExecutionTrace } from "./ProtocolPipeline";

export type TopologyNodeAction = "vault" | "policy" | "verified_api" | "rogue_probe";

interface OrbitalTopologySvgProps {
  vault: VaultState;
  activeTrace: ExecutionTrace | null;
  blockedTotalXlm: number;
  onNodeClick?: (node: TopologyNodeAction) => void;
  readOnly?: boolean;
}

export function OrbitalTopologySvg({
  vault,
  activeTrace,
  blockedTotalXlm,
  onNodeClick,
  readOnly = false,
}: OrbitalTopologySvgProps) {
  const stage = activeTrace?.stage ?? "idle";
  const isFlying =
    stage === "requesting_402" ||
    stage === "signing_soroban" ||
    stage === "verifying_api";
  const isSettled = stage === "settled";
  const isBlocked = stage === "blocked";

  const balXlm = Number(BigInt(vault.balanceStroops)) / 1e7;
  const budgetCap = Number(BigInt(vault.maxWindowBudgetStroops)) / 1e7;
  const budgetSpent = Number(BigInt(vault.spentInWindowStroops)) / 1e7;
  const budgetRatio = budgetCap > 0 ? Math.min(1, budgetSpent / budgetCap) : 0;

  const ringCircumference = 2 * Math.PI * 28;
  const remainingPct = Math.max(0.08, Math.min(1, balXlm / 50));
  const ringOffset = ringCircumference * (1 - remainingPct);

  const failedCode = isBlocked ? activeTrace?.vaultError?.code : null;

  const lampColor = (kind: "cap" | "budget" | "allowlist" | "freeze") => {
    if (kind === "freeze") {
      return vault.frozen || failedCode === 4 ? "#F43F5E" : "#10B981";
    }
    if (kind === "cap") {
      return failedCode === 7 ? "#F43F5E" : isSettled ? "#10B981" : "#38BDF8";
    }
    if (kind === "budget") {
      return failedCode === 8 || budgetRatio >= 0.95
        ? "#F43F5E"
        : isSettled
          ? "#10B981"
          : "#38BDF8";
    }
    return failedCode === 9 || failedCode === 10 || failedCode === 2
      ? "#F43F5E"
      : isSettled
        ? "#10B981"
        : "#38BDF8";
  };

  const clickableClass = onNodeClick && !readOnly ? "cursor-pointer" : "";

  return (
    <div className="overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-2 sm:p-3">
      <svg
        viewBox="0 0 820 240"
        role="img"
        aria-label="Interactive orbital payment firewall topology showing Owner Vault, AI Agent, Soroban Firewall Gate, approved x402 API lane, and blocked exploit deflection lane"
        className="h-auto w-full select-none"
      >
        <defs>
          <linearGradient id="emeraldWire" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="1" />
          </linearGradient>
          <linearGradient id="crimsonWire" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#F43F5E" stopOpacity="1" />
            <stop offset="100%" stopColor="#F43F5E" stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="skyWire" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#F59E0B" stopOpacity="1" />
          </linearGradient>
        </defs>

        {/* Orbital Reference Arc */}
        <ellipse
          cx="410"
          cy="118"
          rx="360"
          ry="92"
          fill="none"
          stroke="#1E2F4D"
          strokeWidth="1"
          strokeDasharray="4 6"
        />

        {/* WIRE 1: Vault & Agent -> Soroban Gate */}
        <path
          d="M 164 82 C 235 82, 245 106, 306 108"
          fill="none"
          stroke={isFlying ? "url(#skyWire)" : isSettled ? "#10B981" : isBlocked ? "#F43F5E" : "#2D4670"}
          strokeWidth={isFlying || isSettled || isBlocked ? 2.5 : 1.75}
          strokeDasharray={isFlying ? "6 4" : undefined}
        />
        <path
          d="M 164 162 C 235 162, 245 130, 306 128"
          fill="none"
          stroke={isFlying ? "#38BDF8" : isSettled ? "#10B981" : isBlocked ? "#F43F5E" : "#2D4670"}
          strokeWidth={isFlying || isSettled || isBlocked ? 2.5 : 1.75}
          strokeDasharray={isFlying ? "6 4" : undefined}
        />

        {isFlying && (
          <circle r="5" fill="#38BDF8">
            <animateMotion
              dur="1.1s"
              repeatCount="indefinite"
              path="M 164 162 C 235 162, 245 130, 306 128"
            />
          </circle>
        )}

        {/* WIRE 2A (TOP): Soroban Gate -> Approved x402 API Settlement */}
        <path
          d="M 514 96 C 570 96, 580 68, 634 68"
          fill="none"
          stroke={isSettled ? "url(#emeraldWire)" : "#1E2F4D"}
          strokeWidth={isSettled ? 3 : 1.75}
        />
        {isSettled && (
          <circle r="5" fill="#10B981">
            <animateMotion
              dur="1.2s"
              repeatCount="indefinite"
              path="M 514 96 C 570 96, 580 68, 634 68"
            />
          </circle>
        )}

        {/* WIRE 2B (BOTTOM): Soroban Gate -> Blocked / Deflected Exploit */}
        <path
          d="M 514 142 C 562 142, 576 172, 634 172"
          fill="none"
          stroke={isBlocked ? "url(#crimsonWire)" : "#1E2F4D"}
          strokeWidth={isBlocked ? 2.5 : 1.5}
          strokeDasharray="5 5"
        />

        {isBlocked && (
          <g transform="translate(534, 146)">
            <circle r="11" fill="#4C0519" stroke="#F43F5E" strokeWidth="2" />
            <path
              d="M -4 -4 L 4 4 M 4 -4 L -4 4"
              stroke="#FDA4AF"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* NODE 1A: OWNER ESCROW VAULT (CLICKABLE) */}
        <g
          transform="translate(18, 22)"
          className={clickableClass}
          onClick={() => !readOnly && onNodeClick?.("vault")}
        >
          <title>Click to jump to Owner Escrow &amp; Policy Controls</title>
          <rect
            width="146"
            height="100"
            rx="8"
            fill="#111B2E"
            stroke="#2D4670"
            strokeWidth="1.5"
          />
          <text x="12" y="21" fill="#98ABC7" fontSize="10" fontWeight="600">
            OWNER VAULT #{vault.id}
          </text>
          <g transform="translate(42, 62)">
            <circle r="28" fill="none" stroke="#1E2F4D" strokeWidth="5" />
            <circle
              r="28"
              fill="none"
              stroke={vault.frozen ? "#F43F5E" : "#F59E0B"}
              strokeWidth="5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              transform="rotate(-90)"
            />
            <text
              x="0"
              y="-1"
              textAnchor="middle"
              fill="#ECF2F9"
              fontSize="11"
              fontWeight="700"
              fontFamily="monospace"
            >
              {balXlm.toFixed(1)}
            </text>
            <text
              x="0"
              y="12"
              textAnchor="middle"
              fill="#F59E0B"
              fontSize="8.5"
              fontWeight="600"
            >
              XLM
            </text>
          </g>
          <text x="80" y="54" fill="#ECF2F9" fontSize="10.5" fontWeight="600">
            Escrow
          </text>
          <text x="80" y="69" fill="#98ABC7" fontSize="9.5" fontFamily="monospace">
            Cap {vault.maxPerCallXlm}
          </text>
          <text x="80" y="83" fill="#6C82A3" fontSize="9">
            {vault.allowlist.length} allowed
          </text>
        </g>

        {/* NODE 1B: DELEGATED AI AGENT */}
        <g transform="translate(18, 134)">
          <rect
            width="146"
            height="76"
            rx="8"
            fill="#111B2E"
            stroke={isFlying ? "#38BDF8" : "#2D4670"}
            strokeWidth="1.5"
          />
          <text x="12" y="21" fill="#38BDF8" fontSize="10" fontWeight="600">
            DELEGATED AI AGENT
          </text>
          <text x="12" y="40" fill="#ECF2F9" fontSize="11" fontWeight="600">
            pay_x402() only
          </text>
          <text x="12" y="57" fill="#98ABC7" fontSize="9.5">
            Zero withdraw privileges
          </text>
        </g>

        {/* CENTERPIECE: SOROBAN POLICY FIREWALL GATE (CLICKABLE) */}
        <g
          transform="translate(306, 26)"
          className={clickableClass}
          onClick={() => !readOnly && onNodeClick?.("policy")}
        >
          <title>Click to edit On-Chain Soroban Policy Guardrails</title>
          <rect
            width="208"
            height="184"
            rx="10"
            fill={vault.frozen || isBlocked ? "#1F1020" : "#111B2E"}
            stroke={
              vault.frozen || isBlocked
                ? "#F43F5E"
                : isSettled
                  ? "#10B981"
                  : isFlying
                    ? "#F59E0B"
                    : "#3B5B8C"
            }
            strokeWidth="2"
          />

          <rect
            x="1"
            y="1"
            width="206"
            height="32"
            rx="9"
            fill={
              vault.frozen || isBlocked
                ? "#4C0519"
                : isSettled
                  ? "#064E3B"
                  : "#16233A"
            }
          />
          <text
            x="104"
            y="21"
            textAnchor="middle"
            fill={
              vault.frozen || isBlocked
                ? "#FDA4AF"
                : isSettled
                  ? "#6EE7B7"
                  : "#FBBF24"
            }
            fontSize="11"
            fontWeight="700"
          >
            {vault.frozen
              ? "SOROBAN GATE · FROZEN"
              : isBlocked
                ? "SOROBAN GATE · BLOCKED"
                : isSettled
                  ? "SOROBAN GATE · SETTLED"
                  : isFlying
                    ? "SOROBAN VM · EVALUATING"
                    : "SOROBAN POLICY GATE"}
          </text>

          {[
            { label: "Per-Call Cap", val: `${vault.maxPerCallXlm} XLM`, key: "cap" as const, y: 56 },
            { label: "Window Cap", val: `${vault.spentInWindowXlm}/${vault.maxWindowBudgetXlm}`, key: "budget" as const, y: 86 },
            { label: "Allowlist & Replay", val: `${vault.allowlist.length} verified`, key: "allowlist" as const, y: 116 },
            { label: "Kill-Switch", val: vault.frozen ? "ENGAGED" : "ARMED", key: "freeze" as const, y: 146 },
          ].map((rule) => (
            <g key={rule.key} transform={`translate(14, ${rule.y})`}>
              <rect
                width="180"
                height="22"
                rx="4"
                fill="#0B1220"
                stroke="#1E2F4D"
                strokeWidth="1"
              />
              <circle cx="12" cy="11" r="4" fill={lampColor(rule.key)} />
              <text x="23" y="14.5" fill="#ECF2F9" fontSize="10" fontWeight="500">
                {rule.label}
              </text>
              <text
                x="172"
                y="14.5"
                textAnchor="end"
                fill="#98ABC7"
                fontSize="9.5"
                fontFamily="monospace"
              >
                {rule.val}
              </text>
            </g>
          ))}
        </g>

        {/* NODE 3A (TOP RIGHT): APPROVED x402 APIs (CLICKABLE TO TRIGGER CALL) */}
        <g
          transform="translate(634, 22)"
          className={clickableClass}
          onClick={() => !readOnly && onNodeClick?.("verified_api")}
        >
          <title>Click to invoke a live verified x402 API call on Stellar Testnet</title>
          <rect
            width="168"
            height="92"
            rx="8"
            fill={isSettled ? "#063729" : "#111B2E"}
            stroke={isSettled ? "#10B981" : "#2D4670"}
            strokeWidth={isSettled ? 2 : 1.5}
          />
          <text x="12" y="21" fill="#10B981" fontSize="10" fontWeight="700">
            APPROVED x402 APIs
          </text>
          <text x="12" y="42" fill="#ECF2F9" fontSize="11.5" fontWeight="600">
            {isSettled && activeTrace
              ? activeTrace.endpointName.slice(0, 21)
              : "FX · KYB · Yield"}
          </text>
          <text x="12" y="61" fill="#6EE7B7" fontSize="10.5" fontFamily="monospace">
            {isSettled && activeTrace
              ? `+${activeTrace.amountXlm} XLM -> 200 OK`
              : `${vault.totalSpentXlm} XLM settled`}
          </text>
          <text x="12" y="79" fill="#98ABC7" fontSize="9">
            {readOnly ? "Native XLM SAC + RPC" : "Click to invoke 0.50 XLM"}
          </text>
        </g>

        {/* NODE 3B (BOTTOM RIGHT): DEFLECTED THREATS (CLICKABLE TO FIRE RED-TEAM PROBE) */}
        <g
          transform="translate(634, 128)"
          className={clickableClass}
          onClick={() => !readOnly && onNodeClick?.("rogue_probe")}
        >
          <title>Click to fire a live 500 XLM Rogue Prompt-Injection Attack</title>
          <rect
            width="168"
            height="84"
            rx="8"
            fill={isBlocked ? "#380A19" : "#111B2E"}
            stroke={isBlocked ? "#F43F5E" : "#2D4670"}
            strokeWidth={isBlocked ? 2 : 1.5}
          />
          <text x="12" y="21" fill="#FB7185" fontSize="10" fontWeight="700">
            DEFLECTED THREATS
          </text>
          <text x="12" y="41" fill="#ECF2F9" fontSize="11" fontWeight="600">
            {isBlocked && activeTrace?.vaultError
              ? `#${activeTrace.vaultError.code} ${activeTrace.vaultError.variant}`
              : "Rogue / Exploit Calls"}
          </text>
          <text x="12" y="60" fill="#FDA4AF" fontSize="10.5" fontFamily="monospace">
            0.00 XLM leaked
          </text>
          <text x="12" y="75" fill="#98ABC7" fontSize="9">
            {readOnly
              ? `${blockedTotalXlm.toFixed(2)} XLM saved`
              : "Click to test 500 XLM attack"}
          </text>
        </g>

        {/* Subtle interactive hint footer */}
        {!readOnly && (
          <text
            x="410"
            y="233"
            textAnchor="middle"
            fill="#6C82A3"
            fontSize="9.5"
          >
            Direct manipulation: click Approved APIs or Deflected Threats nodes to trigger live Stellar Testnet calls
          </text>
        )}
      </svg>
    </div>
  );
}
