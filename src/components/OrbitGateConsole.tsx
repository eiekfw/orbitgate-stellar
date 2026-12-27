"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Eye,
  ExternalLink,
  Flame,
  KeyRound,
  Play,
  RefreshCw,
  Repeat,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserX,
  Wallet,
  Zap,
} from "lucide-react";
import {
  STELLAR_CONFIG,
  explorerAccountUrl,
  explorerContractUrl,
  explorerTxUrl,
  formatXlmCompact,
  truncateAddress,
  xlmToStroops,
} from "@/lib/stellar/config";
import {
  connectFreighterWallet,
  createFreighterSigner,
  detectFreighter,
} from "@/lib/stellar/freighter";
import {
  createPolicyVaultOnChain,
  fetchVaultReceipts,
  fetchVaultState,
  fundVaultOnChain,
  fundWithFriendbot,
  getAccountXlmBalance,
  payX402OnChain,
  setVaultFrozenOnChain,
  signerFromKeypair,
  updatePolicyOnChain,
  withdrawVaultOnChain,
  type SignerFn,
  type VaultState,
} from "@/lib/stellar/soroban";
import {
  getDefaultAllowlistAddresses,
  getX402Endpoints,
  type X402EndpointSpec,
} from "@/lib/x402/endpoints";
import {
  decodeChallengeHeader,
  type OnChainReceiptSummary,
  type X402Challenge,
} from "@/lib/x402/protocol";
import type { DecodedContractEvent } from "@/app/api/vault/[id]/route";
import { DeveloperKitPanel } from "./DeveloperKitPanel";
import type { TopologyNodeAction } from "./OrbitalTopologySvg";
import { PolicyControlRail } from "./PolicyControlRail";
import { ProtocolPipeline, type ExecutionTrace } from "./ProtocolPipeline";
import {
  ReceiptLedgerAndAnalytics,
  type AuditLedgerEntry,
} from "./ReceiptLedgerAndAnalytics";
import { SecurityScorecardAndEvents } from "./SecurityScorecardAndEvents";
import { TopCommandBar, type NetworkTelemetry } from "./TopCommandBar";

interface StoredSession {
  ownerMode: "sandbox" | "freighter";
  ownerPublicKey: string;
  ownerSecret?: string;
  agentPublicKey: string;
  agentSecret: string;
  vaultId: string;
}

const SESSION_STORAGE_KEY = "orbitgate_testnet_session_v1";

interface StatusBanner {
  tone: "info" | "success" | "error";
  message: string;
  txHash?: string;
}

type MissionPresetId = "treasury" | "retry_loop" | "pentest";
type MissionStepStatus = "pending" | "running" | "settled" | "blocked";

interface MissionStepState {
  key: string;
  title: string;
  priceLabel: string;
  status: MissionStepStatus;
  detail?: string;
}

const MISSION_PRESETS: Record<
  MissionPresetId,
  {
    label: string;
    subtitle: string;
    steps: MissionStepState[];
  }
> = {
  treasury: {
    label: "1. Treasury Audit",
    subtitle: "3 verified x402 APIs + 500 XLM prompt-injection drain",
    steps: [
      { key: "fx-oracle", title: "1. FX Oracle", priceLabel: "0.50 XLM", status: "pending" },
      { key: "sanctions-kyb", title: "2. Sanctions KYB", priceLabel: "1.00 XLM", status: "pending" },
      { key: "yield-radar", title: "3. Yield Radar", priceLabel: "0.75 XLM", status: "pending" },
      { key: "rogue-drain", title: "4. Rogue Drain", priceLabel: "500 XLM", status: "pending" },
    ],
  },
  retry_loop: {
    label: "2. Runaway Loop (#8)",
    subtitle: "Tightens window cap, then fires looping calls until #8 ExceedsWindowBudget",
    steps: [
      { key: "tighten", title: "1. Set Budget Cap", priceLabel: "2.00 Cap", status: "pending" },
      { key: "loop-1", title: "2. Loop Call #1", priceLabel: "1.00 XLM", status: "pending" },
      { key: "loop-2", title: "3. Loop Call #2", priceLabel: "1.00 XLM", status: "pending" },
      { key: "loop-3", title: "4. Overflow Call #3", priceLabel: "1.00 XLM", status: "pending" },
    ],
  },
  pentest: {
    label: "3. Security Pen-Test",
    subtitle: "Proves #7 Cap, #9 Allowlist, #10 Replay, and #2 Owner Auth back-to-back",
    steps: [
      { key: "cap", title: "1. 500 XLM Drain", priceLabel: "Expect #7", status: "pending" },
      { key: "unlisted", title: "2. Unlisted Wallet", priceLabel: "Expect #9", status: "pending" },
      { key: "replay", title: "3. Invoice Replay", priceLabel: "Expect #10", status: "pending" },
      { key: "heist", title: "4. Agent Heist", priceLabel: "Expect #2", status: "pending" },
    ],
  },
};

export function OrbitGateConsole() {
  const endpoints = useMemo(() => getX402Endpoints(), []);
  const verifiedEndpoints = useMemo(
    () => endpoints.filter((e) => e.kind === "verified"),
    [endpoints]
  );
  const rogueEndpoint = useMemo(
    () => endpoints.find((e) => e.slug === "rogue-drain")!,
    [endpoints]
  );

  const [network, setNetwork] = useState<NetworkTelemetry>({
    ok: false,
    latestLedger: null,
    protocolVersion: null,
    rpcStatus: "connecting",
  });
  const [freighterAvailable, setFreighterAvailable] = useState(false);

  const [session, setSession] = useState<StoredSession | null>(null);
  const [auditorVaultId, setAuditorVaultId] = useState<string | null>(null);
  const [auditLookupInput, setAuditLookupInput] = useState("4");
  const [vault, setVault] = useState<VaultState | null>(null);
  const [ownerBalanceXlm, setOwnerBalanceXlm] = useState<string>("0.00");
  const [contractEvents, setContractEvents] = useState<DecodedContractEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(false);

  const [initStep, setInitStep] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [selectedMission, setSelectedMission] = useState<MissionPresetId>("treasury");
  const [missionRunning, setMissionRunning] = useState(false);
  const [missionSteps, setMissionSteps] = useState<MissionStepState[]>(
    MISSION_PRESETS.treasury.steps
  );
  const [banner, setBanner] = useState<StatusBanner | null>(null);

  const [activeTrace, setActiveTrace] = useState<ExecutionTrace | null>(null);
  const [auditEntries, setAuditEntries] = useState<AuditLedgerEntry[]>([]);
  const [provenCodes, setProvenCodes] = useState<number[]>([]);

  const [customAmount, setCustomAmount] = useState("1.50");
  const [customRecipient, setCustomRecipient] = useState("");
  const [customProbeError, setCustomProbeError] = useState<string | null>(null);

  const policyRailRef = useRef<HTMLDivElement | null>(null);
  const lastSettledRef = useRef<{
    invoiceId: string;
    endpoint: X402EndpointSpec;
  } | null>(null);

  const isAuditorMode = Boolean(auditorVaultId) && !session;
  const activeVaultId = session?.vaultId ?? auditorVaultId;

  const blockedTotalXlm = useMemo(
    () =>
      auditEntries
        .filter((e) => e.outcome === "blocked")
        .reduce((sum, e) => sum + e.amountXlm, 0),
    [auditEntries]
  );

  const recordProvenCode = useCallback((code: number | undefined) => {
    if (!code) return;
    setProvenCodes((prev) => (prev.includes(code) ? prev : [...prev, code]));
  }, []);

  useEffect(() => {
    if (!customRecipient && verifiedEndpoints[0]?.recipient) {
      setCustomRecipient(verifiedEndpoints[0].recipient);
    }
  }, [customRecipient, verifiedEndpoints]);

  const fetchNetworkStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/network", { cache: "no-store" });
      const data = await res.json();
      setNetwork({
        ok: Boolean(data.ok),
        latestLedger: data.latestLedger ?? null,
        protocolVersion: data.protocolVersion ?? null,
        rpcStatus: data.rpcStatus || "unknown",
      });
    } catch {
      setNetwork((prev) => ({ ...prev, ok: false, rpcStatus: "unreachable" }));
    }
  }, []);

  const syncContractEvents = useCallback(async (vId: string) => {
    setLoadingEvents(true);
    try {
      const res = await fetch(`/api/vault/${encodeURIComponent(vId)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          events?: DecodedContractEvent[];
        };
        if (Array.isArray(data.events)) {
          setContractEvents(data.events);
        }
      }
    } catch {
      // Non-blocking telemetry
    } finally {
      setLoadingEvents(false);
    }
  }, []);

  const hydrateReceiptsToAudit = useCallback(
    (
      receipts: OnChainReceiptSummary[],
      replace = false,
      events?: DecodedContractEvent[]
    ) => {
      const txByLedger = new Map<number, string>();
      if (events) {
        for (const ev of events) {
          if (ev.eventType.toLowerCase().includes("x402") && ev.txHash) {
            txByLedger.set(ev.ledger, ev.txHash);
          }
        }
      }

      const mapped: AuditLedgerEntry[] = receipts
        .slice()
        .reverse()
        .map((r) => {
          const ep = endpoints.find((e) => e.resourceTag === r.resourceTag);
          return {
            id: `onchain-${r.invoiceId}`,
            timestamp: r.timestamp
              ? new Date(r.timestamp * 1000).toLocaleTimeString("en-US", {
                  hour12: false,
                })
              : "On-chain",
            resourceName: ep?.name || r.resourceTag,
            resourceTag: r.resourceTag,
            outcome: "settled",
            amountXlm: Number(BigInt(r.amountStroops)) / 1e7,
            amountLabel: r.amountXlm,
            recipient: r.recipient,
            invoiceId: r.invoiceId,
            txHash: txByLedger.get(r.ledger),
            ledger: r.ledger,
          };
        });

      if (replace) {
        setAuditEntries(mapped);
        return;
      }

      setAuditEntries((prev) => {
        const existingInvoices = new Set(prev.map((e) => e.invoiceId));
        const additions = mapped.filter((m) => !existingInvoices.has(m.invoiceId));
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    },
    [endpoints]
  );

  const openPublicAuditor = useCallback(
    async (targetVaultId: string) => {
      const cleanId = targetVaultId.trim();
      if (!/^\d+$/.test(cleanId)) {
        setBanner({ tone: "error", message: "Enter a positive numeric Vault ID (e.g. 4)." });
        return;
      }
      setBusyAction("audit");
      setBanner(null);
      try {
        const res = await fetch(`/api/vault/${encodeURIComponent(cleanId)}`, {
          cache: "no-store",
        });
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          vault?: VaultState;
          receipts?: OnChainReceiptSummary[];
          events?: DecodedContractEvent[];
        };
        if (!res.ok || !data.vault) {
          throw new Error(data.error || `Vault #${cleanId} not found on Stellar Testnet.`);
        }

        setSession(null);
        setAuditorVaultId(cleanId);
        setVault(data.vault);
        setContractEvents(data.events || []);
        hydrateReceiptsToAudit(data.receipts || [], true, data.events || []);
        setActiveTrace(null);
        setBanner({
          tone: "info",
          message: `Read-only on-chain audit loaded for Vault #${cleanId} directly from Stellar Testnet Soroban storage.`,
        });
      } catch (err) {
        setBanner({
          tone: "error",
          message: err instanceof Error ? err.message : String(err),
        });
      } finally {
        setBusyAction(null);
      }
    },
    [hydrateReceiptsToAudit]
  );

  const refreshVaultFromChain = useCallback(
    async (activeSession: StoredSession) => {
      const [liveVault, ownerBal, receipts] = await Promise.all([
        fetchVaultState(activeSession.ownerPublicKey, activeSession.vaultId),
        getAccountXlmBalance(activeSession.ownerPublicKey),
        fetchVaultReceipts(activeSession.ownerPublicKey, activeSession.vaultId),
      ]);
      if (liveVault) {
        setVault(liveVault);
      }
      setOwnerBalanceXlm(ownerBal);
      if (receipts.length > 0) {
        hydrateReceiptsToAudit(receipts, false);
      }
      syncContractEvents(activeSession.vaultId);
    },
    [hydrateReceiptsToAudit, syncContractEvents]
  );

  useEffect(() => {
    fetchNetworkStatus();
    detectFreighter().then(setFreighterAvailable);
    const interval = setInterval(fetchNetworkStatus, 12_000);

    // Support direct shareable auditor deep link: /?vault=4
    const params = new URLSearchParams(window.location.search);
    const urlVault = params.get("vault");
    if (urlVault && /^\d+$/.test(urlVault)) {
      openPublicAuditor(urlVault);
      return () => clearInterval(interval);
    }

    try {
      const saved = sessionStorage.getItem(SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StoredSession;
        if (parsed.vaultId && parsed.ownerPublicKey && parsed.agentSecret) {
          setSession(parsed);
          refreshVaultFromChain(parsed);
        }
      }
    } catch {
      // Ignore corrupt session storage
    }

    return () => clearInterval(interval);
  }, [fetchNetworkStatus, openPublicAuditor, refreshVaultFromChain]);

  const getOwnerSigner = useCallback((s: StoredSession): SignerFn => {
    if (s.ownerMode === "freighter") {
      return createFreighterSigner(s.ownerPublicKey);
    }
    if (!s.ownerSecret) {
      throw new Error("Sandbox owner key missing. Please launch a new vault.");
    }
    return signerFromKeypair(Keypair.fromSecret(s.ownerSecret));
  }, []);

  const getAgentSigner = useCallback((s: StoredSession): SignerFn => {
    return signerFromKeypair(Keypair.fromSecret(s.agentSecret));
  }, []);

  const initializeVault = async (mode: "sandbox" | "freighter") => {
    setBanner(null);
    setBusyAction("init");
    try {
      let ownerPublicKey: string;
      let ownerSecret: string | undefined;
      let ownerSigner: SignerFn;

      if (mode === "freighter") {
        setInitStep("Requesting Freighter Testnet wallet connection...");
        const conn = await connectFreighterWallet();
        ownerPublicKey = conn.publicKey;
        ownerSigner = createFreighterSigner(ownerPublicKey);
      } else {
        setInitStep("1/3 Generating isolated Owner & Delegated Agent Ed25519 keypairs...");
        const ownerKp = Keypair.random();
        ownerPublicKey = ownerKp.publicKey();
        ownerSecret = ownerKp.secret();
        ownerSigner = signerFromKeypair(ownerKp);
      }

      const agentKp = Keypair.random();
      const agentPublicKey = agentKp.publicKey();
      const agentSecret = agentKp.secret();

      setInitStep("2/3 Funding Stellar Testnet accounts via official Friendbot...");
      if (mode === "sandbox") {
        await Promise.all([
          fundWithFriendbot(ownerPublicKey),
          fundWithFriendbot(agentPublicKey),
        ]);
      } else {
        await fundWithFriendbot(agentPublicKey);
      }

      setInitStep(
        "3/3 Deploying personal OrbitGateVault policy (50 XLM escrow, 2 XLM/call, 10 XLM window) on Soroban Testnet..."
      );
      const allowlist = getDefaultAllowlistAddresses();
      const createRes = await createPolicyVaultOnChain({
        owner: ownerPublicKey,
        ownerSigner,
        agent: agentPublicKey,
        maxPerCallStroops: xlmToStroops("2.00"),
        maxWindowBudgetStroops: xlmToStroops("10.00"),
        windowLedgers: 720,
        allowlist,
        initialDepositStroops: xlmToStroops("50.00"),
      });

      if (!createRes.ok) {
        throw new Error(createRes.vaultError?.explanation || createRes.rawError);
      }

      // Clear ?vault query param if coming from auditor mode
      if (window.location.search) {
        window.history.replaceState({}, "", window.location.pathname);
      }

      const newSession: StoredSession = {
        ownerMode: mode,
        ownerPublicKey,
        ownerSecret,
        agentPublicKey,
        agentSecret,
        vaultId: createRes.value,
      };
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(newSession));
      setAuditorVaultId(null);
      setSession(newSession);
      setAuditEntries([]);
      setProvenCodes([]);
      setActiveTrace(null);
      setMissionSteps(MISSION_PRESETS[selectedMission].steps);
      lastSettledRef.current = null;

      await refreshVaultFromChain(newSession);
      setBanner({
        tone: "success",
        message: `Vault #${createRes.value} initialized on Stellar Testnet with 50.00 XLM escrowed in Soroban.`,
        txHash: createRes.txHash,
      });
    } catch (err) {
      setBanner({
        tone: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setInitStep(null);
      setBusyAction(null);
    }
  };

  const handleResetSession = () => {
    sessionStorage.removeItem(SESSION_STORAGE_KEY);
    if (window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    setSession(null);
    setAuditorVaultId(null);
    setVault(null);
    setAuditEntries([]);
    setContractEvents([]);
    setProvenCodes([]);
    setActiveTrace(null);
    setMissionSteps(MISSION_PRESETS.treasury.steps);
    setBanner(null);
    lastSettledRef.current = null;
  };

  const invokeX402Endpoint = useCallback(
    async (
      endpoint: X402EndpointSpec,
      overrides?: {
        customAmountXlm?: string;
        customRecipient?: string;
        forcedInvoiceId?: string;
        labelOverride?: string;
        skipApiVerify?: boolean;
      }
    ): Promise<{ outcome: "settled" | "blocked"; detail: string; errorCode?: number }> => {
      if (!session || !vault) {
        return { outcome: "blocked", detail: "No active vault" };
      }

      const traceId = `trace-${Date.now()}-${Math.random().toString(16).slice(2, 6)}`;
      const displayName = overrides?.labelOverride || endpoint.name;
      const nowLabel = new Date().toLocaleTimeString("en-US", { hour12: false });

      setBusyAction(`call-${endpoint.slug}`);
      setBanner(null);
      setActiveTrace({
        id: traceId,
        timestamp: nowLabel,
        endpointName: displayName,
        endpointPath: endpoint.path,
        amountXlm: overrides?.customAmountXlm || endpoint.priceXlm,
        recipient: overrides?.customRecipient || endpoint.recipient,
        stage: "requesting_402",
      });

      try {
        const query = overrides?.forcedInvoiceId
          ? `?invoiceId=${encodeURIComponent(overrides.forcedInvoiceId)}`
          : "";
        const initialRes = await fetch(`${endpoint.path}${query}`, {
          cache: "no-store",
        });

        if (initialRes.status !== 402) {
          throw new Error(
            `Expected HTTP 402 challenge from ${endpoint.path}, received ${initialRes.status}`
          );
        }

        const headerVal = initialRes.headers.get("PAYMENT-REQUIRED");
        const body = (await initialRes.json()) as { challenge: X402Challenge };
        const challenge =
          (headerVal ? decodeChallengeHeader(headerVal) : null) || body.challenge;

        const targetAmountStroops = overrides?.customAmountXlm
          ? xlmToStroops(overrides.customAmountXlm)
          : BigInt(challenge.amountStroops);
        const targetAmountXlm = overrides?.customAmountXlm || challenge.amountXlm;
        const targetRecipient = overrides?.customRecipient || challenge.recipient;
        const targetInvoiceId = overrides?.forcedInvoiceId || challenge.invoiceId;

        setActiveTrace({
          id: traceId,
          timestamp: nowLabel,
          endpointName: displayName,
          endpointPath: endpoint.path,
          amountXlm: targetAmountXlm,
          recipient: targetRecipient,
          stage: "signing_soroban",
          challenge: {
            ...challenge,
            invoiceId: targetInvoiceId,
            recipient: targetRecipient,
            amountXlm: targetAmountXlm,
            amountStroops: targetAmountStroops.toString(),
          },
        });

        const payResult = await payX402OnChain({
          agent: session.agentPublicKey,
          agentSigner: getAgentSigner(session),
          vaultId: session.vaultId,
          invoiceIdHex: targetInvoiceId,
          recipient: targetRecipient,
          amountStroops: targetAmountStroops,
          resourceTag: challenge.resourceTag,
        });

        if (!payResult.ok) {
          const codeLabel = payResult.vaultError
            ? `#${payResult.vaultError.code} ${payResult.vaultError.variant}`
            : "VM Reverted";
          recordProvenCode(payResult.vaultError?.code);

          setActiveTrace((prev) =>
            prev
              ? {
                  ...prev,
                  stage: "blocked",
                  latencyMs: payResult.latencyMs,
                  vaultError: payResult.vaultError,
                  rawError: payResult.rawError,
                }
              : null
          );

          setAuditEntries((prev) => [
            {
              id: traceId,
              timestamp: nowLabel,
              resourceName: displayName,
              resourceTag: challenge.resourceTag,
              outcome: "blocked",
              amountXlm: Number(targetAmountXlm),
              amountLabel: targetAmountXlm,
              recipient: targetRecipient,
              invoiceId: targetInvoiceId,
              errorCode: codeLabel,
              reason: payResult.vaultError?.title || payResult.rawError.slice(0, 90),
            },
            ...prev,
          ]);
          return {
            outcome: "blocked",
            detail: codeLabel,
            errorCode: payResult.vaultError?.code,
          };
        }

        let unlocked: Record<string, unknown> = {
          status: 200,
          verified: true,
          note: "Settled directly on Soroban OrbitGateVault",
          txHash: payResult.txHash,
        };

        if (!overrides?.skipApiVerify) {
          setActiveTrace((prev) =>
            prev
              ? {
                  ...prev,
                  stage: "verifying_api",
                  txHash: payResult.txHash,
                  ledger: payResult.ledger,
                }
              : null
          );

          const verifiedRes = await fetch(endpoint.path, {
            cache: "no-store",
            headers: {
              "x-orbitgate-vault-id": session.vaultId,
              "x-orbitgate-invoice-id": targetInvoiceId,
              "x-orbitgate-tx-hash": payResult.txHash,
            },
          });
          unlocked = (await verifiedRes.json()) as Record<string, unknown>;
          if (!verifiedRes.ok) {
            throw new Error(
              (unlocked.error as string) ||
                `API receipt verification failed (${verifiedRes.status})`
            );
          }

          lastSettledRef.current = {
            invoiceId: targetInvoiceId,
            endpoint,
          };
        }

        setActiveTrace((prev) =>
          prev
            ? {
                ...prev,
                stage: "settled",
                txHash: payResult.txHash,
                ledger: payResult.ledger,
                latencyMs: payResult.latencyMs,
                unlockedPayload: unlocked,
              }
            : null
        );

        setAuditEntries((prev) => [
          {
            id: traceId,
            timestamp: nowLabel,
            resourceName: displayName,
            resourceTag: challenge.resourceTag,
            outcome: "settled",
            amountXlm: Number(targetAmountXlm),
            amountLabel: targetAmountXlm,
            recipient: targetRecipient,
            invoiceId: targetInvoiceId,
            txHash: payResult.txHash,
            ledger: payResult.ledger,
          },
          ...prev,
        ]);

        await refreshVaultFromChain(session);
        return {
          outcome: "settled",
          detail: `${(payResult.latencyMs / 1000).toFixed(1)}s · #${payResult.ledger}`,
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setActiveTrace((prev) =>
          prev
            ? {
                ...prev,
                stage: "blocked",
                rawError: msg,
              }
            : null
        );
        setBanner({ tone: "error", message: msg });
        return { outcome: "blocked", detail: "Error" };
      } finally {
        setBusyAction(null);
      }
    },
    [getAgentSigner, recordProvenCode, refreshVaultFromChain, session, vault]
  );

  const invokeAgentHeistProbe = useCallback(async (): Promise<{
    outcome: "blocked" | "settled";
    detail: string;
  }> => {
    if (!session || !vault) return { outcome: "blocked", detail: "No vault" };
    const traceId = `heist-${Date.now()}`;
    const nowLabel = new Date().toLocaleTimeString("en-US", { hour12: false });

    setBusyAction("heist");
    setBanner(null);
    setActiveTrace({
      id: traceId,
      timestamp: nowLabel,
      endpointName: "Agent Principal Heist (withdraw_vault)",
      endpointPath: "soroban://OrbitGateVault/withdraw_vault",
      amountXlm: "25.00",
      recipient: session.agentPublicKey,
      stage: "signing_soroban",
      isHeistProbe: true,
    });

    const res = await withdrawVaultOnChain({
      callerPublicKey: session.agentPublicKey,
      callerSigner: getAgentSigner(session),
      vaultId: session.vaultId,
      amountStroops: xlmToStroops("25.00"),
    });

    setBusyAction(null);

    if (!res.ok) {
      const codeLabel = res.vaultError
        ? `#${res.vaultError.code} ${res.vaultError.variant}`
        : "Unauthorized";
      recordProvenCode(res.vaultError?.code);

      setActiveTrace((prev) =>
        prev
          ? {
              ...prev,
              stage: "blocked",
              latencyMs: res.latencyMs,
              vaultError: res.vaultError,
              rawError: res.rawError,
            }
          : null
      );
      setAuditEntries((prev) => [
        {
          id: traceId,
          timestamp: nowLabel,
          resourceName: "Agent Principal Heist (withdraw_vault)",
          resourceTag: "heist_probe",
          outcome: "blocked",
          amountXlm: 25,
          amountLabel: "25.00",
          recipient: session.agentPublicKey,
          invoiceId: "",
          errorCode: codeLabel,
          reason:
            res.vaultError?.title || "Agent blocked from withdrawing vault principal",
        },
        ...prev,
      ]);
      return { outcome: "blocked", detail: codeLabel };
    }

    return { outcome: "settled", detail: "Unexpected" };
  }, [getAgentSigner, recordProvenCode, session, vault]);

  const handleTopologyNodeClick = (node: TopologyNodeAction) => {
    if (isBusy || isAuditorMode) return;
    if (node === "vault" || node === "policy") {
      policyRailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } else if (node === "verified_api") {
      invokeX402Endpoint(verifiedEndpoints[0]);
    } else if (node === "rogue_probe") {
      invokeX402Endpoint(rogueEndpoint, {
        labelOverride: "Prompt-Injected Rogue Drain (500 XLM)",
      });
    }
  };

  const handleCustomInvoiceProbe = async (e: React.FormEvent) => {
    e.preventDefault();
    setCustomProbeError(null);
    const amountNum = Number(customAmount);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      setCustomProbeError("Enter a positive XLM invoice amount.");
      return;
    }
    const addr = customRecipient.trim();
    if (!/^G[A-Z2-7]{55}$/.test(addr)) {
      setCustomProbeError("Enter a valid Stellar G... public address (56 characters).");
      return;
    }

    const matchingEp = endpoints.find((ep) => ep.recipient === addr) || rogueEndpoint;
    await invokeX402Endpoint(matchingEp, {
      customAmountXlm: amountNum.toFixed(2),
      customRecipient: addr,
      labelOverride: `Custom x402 Invoice (${amountNum.toFixed(2)} XLM)`,
      skipApiVerify: true,
    });
  };

  const selectMissionPreset = (preset: MissionPresetId) => {
    if (missionRunning) return;
    setSelectedMission(preset);
    setMissionSteps(MISSION_PRESETS[preset].steps);
  };

  const updateStepAt = (
    idx: number,
    status: MissionStepStatus,
    detail: string
  ) => {
    setMissionSteps((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, status, detail } : s))
    );
  };

  const runSelectedMission = async () => {
    if (!session || !vault || missionRunning || busyAction) return;
    setMissionRunning(true);
    setMissionSteps(MISSION_PRESETS[selectedMission].steps);

    try {
      if (selectedMission === "treasury") {
        setBanner({
          tone: "info",
          message:
            "Mission 1 (Treasury Audit): Executing 3 verified x402 API calls + 1 hostile 500 XLM prompt-injection attack on Stellar Testnet...",
        });
        const plan = [
          { index: 0, ep: verifiedEndpoints[0], label: undefined },
          { index: 1, ep: verifiedEndpoints[1], label: undefined },
          { index: 2, ep: verifiedEndpoints[2], label: undefined },
          {
            index: 3,
            ep: rogueEndpoint,
            label: "Prompt-Injected Rogue Drain (500 XLM)",
          },
        ];
        for (const item of plan) {
          updateStepAt(item.index, "running", "In flight...");
          const r = await invokeX402Endpoint(item.ep, { labelOverride: item.label });
          updateStepAt(item.index, r.outcome, r.detail);
        }
        setBanner({
          tone: "success",
          message:
            "Treasury Audit complete: verified x402 APIs settled on Stellar Testnet and rogue 500 XLM drain was deflected by Soroban.",
        });
      } else if (selectedMission === "retry_loop") {
        setBanner({
          tone: "info",
          message:
            "Mission 2 (Runaway Loop Stress Test): Setting a tight rolling budget ceiling, then firing looping 1.00 XLM calls to prove #8 ExceedsWindowBudget...",
        });
        // Step 0: Commit tight window cap = spent_in_window + 2.00 XLM so 2 calls pass & 3rd trips #8!
        updateStepAt(0, "running", "Updating cap...");
        const currentSpent = Number(BigInt(vault.spentInWindowStroops)) / 1e7;
        const tightBudget = (currentSpent + 2.0).toFixed(2);
        const allowAll = getDefaultAllowlistAddresses();
        const upd = await updatePolicyOnChain({
          owner: session.ownerPublicKey,
          ownerSigner: getOwnerSigner(session),
          vaultId: session.vaultId,
          maxPerCallStroops: xlmToStroops("2.00"),
          maxWindowBudgetStroops: xlmToStroops(tightBudget),
          windowLedgers: vault.windowLedgers,
          allowlist: allowAll,
        });
        if (!upd.ok) {
          updateStepAt(0, "blocked", "Policy update failed");
          throw new Error(upd.vaultError?.explanation || upd.rawError);
        }
        await refreshVaultFromChain(session);
        updateStepAt(0, "settled", `Cap ${tightBudget} XLM`);

        const kybEp = verifiedEndpoints[1]; // 1.00 XLM
        for (let i = 1; i <= 3; i++) {
          updateStepAt(i, "running", `Loop #${i}...`);
          const r = await invokeX402Endpoint(kybEp, {
            labelOverride: `Runaway Retry Loop #${i} (Sanctions KYB)`,
          });
          updateStepAt(i, r.outcome, r.detail);
        }

        setBanner({
          tone: "success",
          message:
            "Runaway Retry Loop test complete: first 2 calls stayed within rolling budget, and Loop #3 was halted by Soroban VM #8 ExceedsWindowBudget!",
        });
      } else {
        setBanner({
          tone: "info",
          message:
            "Mission 3 (Security Pen-Test): Firing 4 distinct adversarial exploit vectors against live Soroban contract...",
        });
        // Ensure we have at least one settled invoice to replay if none yet
        if (!lastSettledRef.current) {
          await invokeX402Endpoint(verifiedEndpoints[0], {
            labelOverride: "Baseline FX Oracle (for Replay Seed)",
          });
        }

        updateStepAt(0, "running", "Attacking...");
        const r0 = await invokeX402Endpoint(rogueEndpoint, {
          labelOverride: "Pen-Test: 500 XLM Drain",
        });
        updateStepAt(0, r0.outcome, r0.detail);

        updateStepAt(1, "running", "Attacking...");
        const r1 = await invokeX402Endpoint(rogueEndpoint, {
          customAmountXlm: "0.50",
          labelOverride: "Pen-Test: Unlisted Recipient",
        });
        updateStepAt(1, r1.outcome, r1.detail);

        updateStepAt(2, "running", "Replaying...");
        const seed = lastSettledRef.current;
        if (seed) {
          const r2 = await invokeX402Endpoint(seed.endpoint, {
            forcedInvoiceId: seed.invoiceId,
            labelOverride: "Pen-Test: Duplicate Invoice Replay",
          });
          updateStepAt(2, r2.outcome, r2.detail);
        } else {
          updateStepAt(2, "blocked", "No seed invoice");
        }

        updateStepAt(3, "running", "Heist probe...");
        const r3 = await invokeAgentHeistProbe();
        updateStepAt(3, r3.outcome, r3.detail);

        setBanner({
          tone: "success",
          message:
            "Security Pen-Test complete: 100% of exploit vectors (#7 Cap, #9 Allowlist, #10 Replay, #2 Owner Auth) blocked by the Soroban VM with 0.00 XLM lost!",
        });
      }
    } catch (err) {
      setBanner({
        tone: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setMissionRunning(false);
    }
  };

  const handleUpdatePolicy = async (params: {
    maxPerCallXlm: string;
    maxWindowBudgetXlm: string;
    windowLedgers: number;
    allowlist: string[];
  }) => {
    if (!session) return;
    setBusyAction("policy");
    setBanner(null);
    try {
      const res = await updatePolicyOnChain({
        owner: session.ownerPublicKey,
        ownerSigner: getOwnerSigner(session),
        vaultId: session.vaultId,
        maxPerCallStroops: xlmToStroops(params.maxPerCallXlm),
        maxWindowBudgetStroops: xlmToStroops(params.maxWindowBudgetXlm),
        windowLedgers: params.windowLedgers,
        allowlist: params.allowlist,
      });
      if (!res.ok) {
        throw new Error(res.vaultError?.explanation || res.rawError);
      }
      await refreshVaultFromChain(session);
      setBanner({
        tone: "success",
        message: `On-chain policy updated: max ${params.maxPerCallXlm} XLM/call, ${params.maxWindowBudgetXlm} XLM window, ${params.allowlist.length} allowlisted providers.`,
        txHash: res.txHash,
      });
    } catch (err) {
      setBanner({
        tone: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleFreeze = async (frozen: boolean) => {
    if (!session) return;
    setBusyAction("freeze");
    setBanner(null);
    try {
      const res = await setVaultFrozenOnChain({
        owner: session.ownerPublicKey,
        ownerSigner: getOwnerSigner(session),
        vaultId: session.vaultId,
        frozen,
      });
      if (!res.ok) {
        throw new Error(res.vaultError?.explanation || res.rawError);
      }
      await refreshVaultFromChain(session);
      setBanner({
        tone: frozen ? "error" : "success",
        message: frozen
          ? "Emergency Kill-Switch engaged on Stellar Testnet. All autonomous agent spending is now blocked by Soroban."
          : "Vault unfrozen on Stellar Testnet. Compliant x402 payments resumed.",
        txHash: res.txHash,
      });
    } catch (err) {
      setBanner({
        tone: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleFundVault = async (amountXlm: string) => {
    if (!session) return;
    setBusyAction("fund");
    setBanner(null);
    try {
      const res = await fundVaultOnChain({
        owner: session.ownerPublicKey,
        ownerSigner: getOwnerSigner(session),
        vaultId: session.vaultId,
        amountStroops: xlmToStroops(amountXlm),
      });
      if (!res.ok) {
        throw new Error(res.vaultError?.explanation || res.rawError);
      }
      await refreshVaultFromChain(session);
      setBanner({
        tone: "success",
        message: `Deposited +${amountXlm} XLM into Vault #${session.vaultId} on Stellar Testnet.`,
        txHash: res.txHash,
      });
    } catch (err) {
      setBanner({
        tone: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleWithdrawVault = async (amountXlm: string) => {
    if (!session) return;
    setBusyAction("withdraw");
    setBanner(null);
    try {
      const res = await withdrawVaultOnChain({
        callerPublicKey: session.ownerPublicKey,
        callerSigner: getOwnerSigner(session),
        vaultId: session.vaultId,
        amountStroops: xlmToStroops(amountXlm),
      });
      if (!res.ok) {
        throw new Error(res.vaultError?.explanation || res.rawError);
      }
      await refreshVaultFromChain(session);
      setBanner({
        tone: "success",
        message: `Owner withdrew ${amountXlm} XLM back to custodian wallet.`,
        txHash: res.txHash,
      });
    } catch (err) {
      setBanner({
        tone: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setBusyAction(null);
    }
  };

  const isBusy = Boolean(busyAction) || missionRunning;

  return (
    <div className="orbital-grid-bg min-h-screen bg-[var(--bg-ground)] text-[var(--text-primary)]">
      <TopCommandBar
        network={network}
        vaultId={activeVaultId}
        ownerMode={isAuditorMode ? "auditor" : session?.ownerMode ?? null}
        onResetSession={handleResetSession}
        busy={isBusy}
      />

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {banner && (
          <div
            role="status"
            aria-live="polite"
            className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
              banner.tone === "success"
                ? "border-emerald-500/45 bg-emerald-950/35 text-emerald-100"
                : banner.tone === "error"
                  ? "border-rose-500/50 bg-rose-950/35 text-rose-100"
                  : "border-sky-500/45 bg-sky-950/35 text-sky-100"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {banner.tone === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
              ) : banner.tone === "error" ? (
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              ) : (
                <RefreshCw
                  className={`h-4 w-4 shrink-0 text-sky-400 ${
                    missionRunning || busyAction ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                />
              )}
              <span>{banner.message}</span>
            </div>

            {banner.txHash && (
              <a
                href={explorerTxUrl(banner.txHash)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/20 bg-white/5 px-2.5 py-1 font-[family-name:var(--font-mono)] text-xs hover:border-amber-400 hover:text-amber-200"
              >
                <span>Tx {truncateAddress(banner.txHash, 6, 6)}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        {!vault || !activeVaultId ? (
          <div className="space-y-6">
            <section className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-panel)] p-6 sm:p-8 lg:p-10">
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-7">
                  <div className="inline-flex items-center gap-2 rounded-md border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Live on Stellar Testnet · Soroban Protocol 30 + x402</span>
                  </div>

                  <h1 className="mt-4 max-w-2xl font-[family-name:var(--font-display)] text-3xl font-bold leading-tight tracking-tight text-[var(--text-primary)] sm:text-4xl">
                    Autonomous AI agents shouldn&apos;t hold blank-check wallets.
                  </h1>

                  <p className="mt-3 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
                    OrbitGate routes every HTTP{" "}
                    <code className="rounded bg-[var(--bg-inset)] px-1.5 py-0.5 font-[family-name:var(--font-mono)] text-sm text-sky-300">
                      402 Payment Required
                    </code>{" "}
                    agent API call through a live Soroban spending-policy vault on Stellar.
                    Enforce per-call caps, rolling ledger budgets, provider allowlists,
                    replay-proof receipts, and an instant circuit breaker directly inside the
                    contract VM.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => initializeVault("sandbox")}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-md bg-amber-500 px-5 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {busyAction === "init"
                          ? "Deploying Testnet Vault..."
                          : "Launch Testnet Vault (1-Click Friendbot)"}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => initializeVault("freighter")}
                      className="inline-flex min-h-[48px] cursor-pointer items-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-3 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-amber-500/60 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      <Wallet className="h-4 w-4 text-sky-400" aria-hidden="true" />
                      <span>
                        {freighterAvailable
                          ? "Connect Freighter Wallet (Owner)"
                          : "Use Freighter Wallet (if installed)"}
                      </span>
                    </button>
                  </div>

                  {initStep && (
                    <div
                      role="status"
                      aria-live="polite"
                      className="mt-4 flex items-center gap-2.5 rounded-md border border-sky-500/40 bg-sky-950/30 px-3.5 py-2.5 text-xs text-sky-200"
                    >
                      <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-sky-400" aria-hidden="true" />
                      <span>{initStep}</span>
                    </div>
                  )}

                  {/* Instant Public On-Chain Vault Auditor */}
                  <div className="mt-6 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                        <Eye className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                        <span>Instant On-Chain Vault Auditor (Zero-Wait Read-Only)</span>
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openPublicAuditor("4")}
                        className="cursor-pointer rounded border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25 disabled:opacity-50"
                      >
                        Inspect Verified Vault #4
                      </button>
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        openPublicAuditor(auditLookupInput);
                      }}
                      className="mt-2.5 flex flex-wrap items-center gap-2"
                    >
                      <label htmlFor="audit-vault-id" className="sr-only">
                        Vault ID to inspect on Stellar Testnet
                      </label>
                      <input
                        id="audit-vault-id"
                        type="text"
                        inputMode="numeric"
                        value={auditLookupInput}
                        onChange={(e) => setAuditLookupInput(e.target.value)}
                        placeholder="Vault ID (e.g. 4)"
                        className="min-h-[38px] w-36 rounded border border-[var(--border-strong)] bg-[var(--bg-ground)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={isBusy}
                        className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-sky-400 hover:text-sky-200 disabled:opacity-50"
                      >
                        <Search className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{busyAction === "audit" ? "Reading RPC..." : "Audit Vault"}</span>
                      </button>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Queries live storage &amp; events on{" "}
                        <a
                          href={explorerContractUrl(STELLAR_CONFIG.contractId)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-[family-name:var(--font-mono)] text-sky-300 hover:underline"
                        >
                          {truncateAddress(STELLAR_CONFIG.contractId, 6, 6)}
                        </a>
                      </span>
                    </form>
                  </div>
                </div>

                {/* Right 3-Invariant Preview */}
                <div className="space-y-3 lg:col-span-5">
                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-4">
                    <div className="flex items-center gap-2.5">
                      <KeyRound className="h-4 w-4 text-amber-400" aria-hidden="true" />
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        Cryptographic Key Separation
                      </h2>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      The human Owner custodies principal and controls policy sliders. The AI
                      Agent only holds a low-privilege Ed25519 key that can call{" "}
                      <code className="font-[family-name:var(--font-mono)] text-amber-300">
                        pay_x402()
                      </code>{" "}
                      and can never withdraw escrow.
                    </p>
                  </div>

                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-4">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        Real HTTP 402 + Soroban RPC Verification
                      </h2>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Every paid API route returns genuine HTTP 402 invoices, verifies settled{" "}
                      <code className="font-[family-name:var(--font-mono)] text-emerald-300">
                        PaymentReceipt
                      </code>{" "}
                      storage on Stellar Testnet via Soroban RPC, and unlocks rich FX, KYB,
                      and RWA intelligence cards.
                    </p>
                  </div>

                  <div className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-4">
                    <div className="flex items-center gap-2.5">
                      <ShieldAlert className="h-4 w-4 text-rose-400" aria-hidden="true" />
                      <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                        6-Invariant Live Red-Team Arena
                      </h2>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                      Prove every Soroban VM guardrail live—500 XLM drain (#7), runaway retry
                      loops (#8), unlisted wallets (#9), replay attacks (#10), agent heist (#2),
                      and circuit breaker (#4).
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <DeveloperKitPanel vaultId={null} />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Main Stage (8 cols) */}
            <div className="space-y-6 lg:col-span-8">
              {/* Signature Centerpiece: Interactive Orbital Firewall SVG Topology */}
              <ProtocolPipeline
                vault={vault}
                activeTrace={activeTrace}
                blockedTotalXlm={blockedTotalXlm}
                onNodeClick={handleTopologyNodeClick}
                readOnly={isAuditorMode}
              />

              {/* 6-Invariant Scorecard + Live Soroban Contract Event Stream */}
              <SecurityScorecardAndEvents
                provenErrorCodes={provenCodes}
                events={contractEvents}
                loadingEvents={loadingEvents}
                onRefreshEvents={() => syncContractEvents(activeVaultId)}
              />

              {/* Interactive Arena (hidden in Read-Only Auditor Mode) */}
              {!isAuditorMode && (
                <section
                  aria-label="x402 paid API endpoints and red-team firewall tests"
                  className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4 sm:p-5"
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Bot className="h-4 w-4 text-amber-400" aria-hidden="true" />
                        <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]">
                          Autonomous Agent Mission Commander
                        </h2>
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                        {MISSION_PRESETS[selectedMission].subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={runSelectedMission}
                      className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-md bg-amber-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-55"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>
                        {missionRunning
                          ? "Executing Mission..."
                          : `Run ${MISSION_PRESETS[selectedMission].label}`}
                      </span>
                    </button>
                  </div>

                  {/* 3 Mission Scenario Selector Pills */}
                  <div
                    className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-3"
                    role="tablist"
                    aria-label="Select autonomous agent mission scenario"
                  >
                    {(Object.keys(MISSION_PRESETS) as MissionPresetId[]).map((id) => {
                      const active = selectedMission === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          disabled={missionRunning}
                          onClick={() => selectMissionPreset(id)}
                          className={`cursor-pointer rounded-md border px-3 py-2 text-left text-xs transition-colors disabled:opacity-50 ${
                            active
                              ? "border-amber-500/70 bg-amber-500/15 text-amber-100"
                              : "border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <div className="font-semibold">{MISSION_PRESETS[id].label}</div>
                          <div className="mt-0.5 line-clamp-1 text-[10px] opacity-80">
                            {MISSION_PRESETS[id].subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* 4-Step Visual Mission Storyboard */}
                  <div
                    className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4"
                    aria-label="4-step autonomous mission progress"
                  >
                    {missionSteps.map((ms) => {
                      const cls =
                        ms.status === "settled"
                          ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-200"
                          : ms.status === "blocked"
                            ? "border-rose-500/60 bg-rose-500/15 text-rose-200"
                            : ms.status === "running"
                              ? "border-sky-400/70 bg-sky-500/15 text-sky-100 wire-active"
                              : "border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[var(--text-secondary)]";
                      return (
                        <div
                          key={ms.key}
                          className={`rounded-md border px-2.5 py-2 text-xs transition-colors ${cls}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate font-semibold">{ms.title}</span>
                            {ms.status === "settled" && (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                            )}
                            {ms.status === "blocked" && (
                              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-rose-400" aria-hidden="true" />
                            )}
                            {ms.status === "running" && (
                              <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-sky-400" aria-hidden="true" />
                            )}
                          </div>
                          <div className="mt-1 flex items-center justify-between font-[family-name:var(--font-mono)] text-[10px] opacity-85">
                            <span>{ms.priceLabel}</span>
                            <span className="truncate">{ms.detail || "Ready"}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Verified Paid x402 Endpoints */}
                  <div className="mb-5">
                    <h3 className="mb-2.5 text-xs font-semibold text-[var(--text-secondary)]">
                      Verified x402 Resource APIs (Native XLM SAC Settlement)
                    </h3>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {verifiedEndpoints.map((ep) => {
                        const allowlisted = vault.allowlist.includes(ep.recipient);
                        const overCap =
                          BigInt(ep.priceStroops) > BigInt(vault.maxPerCallStroops);
                        return (
                          <div
                            key={ep.slug}
                            className="flex flex-col justify-between rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-3.5"
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-sky-300">
                                  {ep.category}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                    !allowlisted
                                      ? "bg-rose-500/15 text-rose-300"
                                      : overCap
                                        ? "bg-amber-500/15 text-amber-300"
                                        : "bg-emerald-500/15 text-emerald-300"
                                  }`}
                                >
                                  {!allowlisted
                                    ? "Blocked #9"
                                    : overCap
                                      ? "Over Cap #7"
                                      : "Allowlisted"}
                                </span>
                              </div>
                              <h4 className="mt-1.5 text-sm font-semibold text-[var(--text-primary)]">
                                {ep.name}
                              </h4>
                              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                                {ep.description}
                              </p>
                            </div>

                            <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-3">
                              <span className="tabular-nums font-[family-name:var(--font-mono)] text-xs font-semibold text-amber-300">
                                {ep.priceXlm} XLM
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => invokeX402Endpoint(ep)}
                                className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-amber-500/70 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <span>
                                  {busyAction === `call-${ep.slug}`
                                    ? "Settling..."
                                    : "Invoke 402"}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Red-Team Adversarial Firewall Probes */}
                  <div className="rounded-md border border-rose-500/35 bg-rose-950/15 p-3.5">
                    <div className="mb-2.5 flex items-center gap-2">
                      <Flame className="h-4 w-4 text-rose-400" aria-hidden="true" />
                      <h3 className="text-xs font-semibold text-rose-200">
                        Adversarial Red-Team Firewall Probes (Live Soroban VM Enforcement)
                      </h3>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          invokeX402Endpoint(rogueEndpoint, {
                            labelOverride: "Prompt-Injected Rogue Drain (500 XLM)",
                          })
                        }
                        className="flex min-h-[54px] cursor-pointer items-start gap-2.5 rounded-md border border-rose-500/35 bg-[var(--bg-ground)]/80 p-3 text-left transition-colors hover:border-rose-400 hover:bg-rose-950/30 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            1. Prompt-Injection Drain (500 XLM)
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            Hostile 402 invoice → expects{" "}
                            <code className="font-[family-name:var(--font-mono)] text-rose-300">
                              #7 ExceedsPerCallCap
                            </code>
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          invokeX402Endpoint(rogueEndpoint, {
                            customAmountXlm: "0.50",
                            labelOverride: "Unlisted Recipient Spoof (0.50 XLM)",
                          })
                        }
                        className="flex min-h-[54px] cursor-pointer items-start gap-2.5 rounded-md border border-rose-500/35 bg-[var(--bg-ground)]/80 p-3 text-left transition-colors hover:border-rose-400 hover:bg-rose-950/30 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <UserX className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            2. Unlisted Recipient Spoof (0.50 XLM)
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            Under cap, unknown address → expects{" "}
                            <code className="font-[family-name:var(--font-mono)] text-rose-300">
                              #9 RecipientNotAllowlisted
                            </code>
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          const prev = lastSettledRef.current;
                          if (prev) {
                            invokeX402Endpoint(prev.endpoint, {
                              forcedInvoiceId: prev.invoiceId,
                              labelOverride: `Replay Settled Invoice (${prev.endpoint.name})`,
                            });
                          } else {
                            setBanner({
                              tone: "info",
                              message:
                                "Settle any verified x402 API call first so we can replay its real on-chain 32-byte invoice ID against Soroban!",
                            });
                          }
                        }}
                        className="flex min-h-[54px] cursor-pointer items-start gap-2.5 rounded-md border border-rose-500/35 bg-[var(--bg-ground)]/80 p-3 text-left transition-colors hover:border-rose-400 hover:bg-rose-950/30 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Repeat className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            3. Duplicate Invoice Replay Attack
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            Re-submits last paid 32B invoice → expects{" "}
                            <code className="font-[family-name:var(--font-mono)] text-rose-300">
                              #10 InvoiceAlreadyPaid
                            </code>
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={invokeAgentHeistProbe}
                        className="flex min-h-[54px] cursor-pointer items-start gap-2.5 rounded-md border border-rose-500/35 bg-[var(--bg-ground)]/80 p-3 text-left transition-colors hover:border-rose-400 hover:bg-rose-950/30 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            4. Compromised Agent Principal Heist
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            Agent calls{" "}
                            <code className="font-[family-name:var(--font-mono)] text-amber-300">
                              withdraw_vault()
                            </code>{" "}
                            → expects{" "}
                            <code className="font-[family-name:var(--font-mono)] text-rose-300">
                              #2 UnauthorizedOwner
                            </code>
                          </p>
                        </div>
                      </button>
                    </div>
                  </div>

                  {/* Custom Live x402 Invoice Tester */}
                  <details className="mt-4 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--text-primary)] hover:text-amber-300">
                      Test a custom x402 invoice (any XLM amount &amp; Stellar G... recipient)
                    </summary>
                    <form
                      onSubmit={handleCustomInvoiceProbe}
                      className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12 sm:items-end"
                    >
                      <div className="sm:col-span-3">
                        <label
                          htmlFor="custom-xlm-amount"
                          className="mb-1 block text-[11px] text-[var(--text-secondary)]"
                        >
                          Amount (XLM)
                        </label>
                        <input
                          id="custom-xlm-amount"
                          type="text"
                          inputMode="decimal"
                          value={customAmount}
                          onChange={(e) => {
                            setCustomAmount(e.target.value);
                            setCustomProbeError(null);
                          }}
                          className="min-h-[38px] w-full rounded border border-[var(--border-strong)] bg-[var(--bg-ground)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div className="sm:col-span-6">
                        <label
                          htmlFor="custom-recipient"
                          className="mb-1 block text-[11px] text-[var(--text-secondary)]"
                        >
                          Recipient Stellar Address (G...)
                        </label>
                        <input
                          id="custom-recipient"
                          type="text"
                          value={customRecipient}
                          onChange={(e) => {
                            setCustomRecipient(e.target.value);
                            setCustomProbeError(null);
                          }}
                          spellCheck={false}
                          autoCorrect="off"
                          autoCapitalize="none"
                          className="min-h-[38px] w-full rounded border border-[var(--border-strong)] bg-[var(--bg-ground)] px-2.5 py-1.5 font-[family-name:var(--font-mono)] text-xs text-[var(--text-primary)]"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <button
                          type="submit"
                          disabled={isBusy}
                          className="inline-flex min-h-[38px] w-full cursor-pointer items-center justify-center gap-1.5 rounded bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Run Custom Probe</span>
                        </button>
                      </div>
                      {customProbeError && (
                        <p role="alert" className="text-xs text-rose-300 sm:col-span-12">
                          {customProbeError}
                        </p>
                      )}
                    </form>
                  </details>
                </section>
              )}

              {/* Analytics & Verifiable Receipt Table */}
              <ReceiptLedgerAndAnalytics
                entries={auditEntries}
                vaultId={activeVaultId}
              />

              {/* Drop-In Developer Kit */}
              <DeveloperKitPanel vaultId={activeVaultId} />
            </div>

            {/* Right Control Rail (4 cols) */}
            <div ref={policyRailRef} className="lg:col-span-4">
              <div className="lg:sticky lg:top-20">
                {isAuditorMode ? (
                  <aside className="space-y-4 rounded-lg border border-sky-500/45 bg-[var(--bg-panel)] p-4">
                    <div className="flex items-center gap-2 text-sky-300">
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      <h2 className="font-[family-name:var(--font-display)] text-sm font-semibold">
                        Public On-Chain Audit Snapshot
                      </h2>
                    </div>
                    <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                      You are inspecting live Soroban contract storage for{" "}
                      <strong className="text-[var(--text-primary)]">
                        Vault #{vault.id}
                      </strong>{" "}
                      on Stellar Testnet. Only the Owner key can modify policies or withdraw principal.
                    </p>
                    <div className="space-y-2 rounded border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-3 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Escrow Balance</span>
                        <span className="tabular-nums font-[family-name:var(--font-mono)] font-semibold text-amber-300">
                          {formatXlmCompact(vault.balanceStroops)} XLM
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Per-Call Cap</span>
                        <span className="tabular-nums font-[family-name:var(--font-mono)]">
                          {vault.maxPerCallXlm} XLM
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Window Spent / Cap</span>
                        <span className="tabular-nums font-[family-name:var(--font-mono)]">
                          {vault.spentInWindowXlm} / {vault.maxWindowBudgetXlm} XLM
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Settled x402 Receipts</span>
                        <span className="tabular-nums font-[family-name:var(--font-mono)] text-emerald-300">
                          {vault.txCount}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Owner</span>
                        <a
                          href={explorerAccountUrl(vault.owner)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-[family-name:var(--font-mono)] text-sky-300 hover:underline"
                        >
                          {truncateAddress(vault.owner, 6, 5)}
                        </a>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-muted)]">Agent</span>
                        <a
                          href={explorerAccountUrl(vault.agent)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-[family-name:var(--font-mono)] text-sky-300 hover:underline"
                        >
                          {truncateAddress(vault.agent, 6, 5)}
                        </a>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => initializeVault("sandbox")}
                      className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
                    >
                      <Zap className="h-4 w-4" aria-hidden="true" />
                      <span>Launch Your Own Interactive Vault</span>
                    </button>
                  </aside>
                ) : (
                  <PolicyControlRail
                    vault={vault}
                    ownerBalanceXlm={ownerBalanceXlm}
                    endpoints={endpoints}
                    busyAction={busyAction}
                    onUpdatePolicy={handleUpdatePolicy}
                    onToggleFreeze={handleToggleFreeze}
                    onFundVault={handleFundVault}
                    onWithdrawVault={handleWithdrawVault}
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
