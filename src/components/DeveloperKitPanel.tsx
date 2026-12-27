"use client";

import { useEffect, useState } from "react";
import { Check, Code2, Copy } from "lucide-react";
import { STELLAR_CONFIG } from "@/lib/stellar/config";

interface DeveloperKitPanelProps {
  vaultId: string | null;
}

type TabKey = "curl" | "client" | "server";

export function DeveloperKitPanel({ vaultId }: DeveloperKitPanelProps) {
  const [tab, setTab] = useState<TabKey>("curl");
  const [copied, setCopied] = useState(false);
  const [origin, setOrigin] = useState("https://orbitgate.vercel.app");

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);
  const contractId = STELLAR_CONFIG.contractId || "DEPLOYED_SOROBAN_CONTRACT_ID";
  const activeVault = vaultId || "1";

  const snippets: Record<TabKey, { label: string; code: string }> = {
    curl: {
      label: "Live HTTP 402 cURL",
      code: `# 1. Request any paid endpoint without payment headers -> returns HTTP 402 + PAYMENT-REQUIRED
curl -i "${origin}/api/x402/fx-oracle"

# 2. After Agent settles invoice on Soroban OrbitGateVault (${contractId}):
curl -i "${origin}/api/x402/fx-oracle" \\
  -H "x-orbitgate-vault-id: ${activeVault}" \\
  -H "x-orbitgate-invoice-id: <64_CHAR_HEX_INVOICE_ID>" \\
  -H "x-orbitgate-tx-hash: <STELLAR_TESTNET_TX_HASH>"`,
    },
    client: {
      label: "Agent x402 Client (TS)",
      code: `import { payX402OnChain, signerFromKeypair } from "@/lib/stellar/soroban";

// Autonomous agent handles HTTP 402 automatically within Soroban policy bounds
const probe = await fetch("${origin}/api/x402/fx-oracle");
if (probe.status === 402) {
  const { challenge } = await probe.json();
  const payment = await payX402OnChain({
    agent: agentKeypair.publicKey(),
    agentSigner: signerFromKeypair(agentKeypair),
    vaultId: "${activeVault}",
    invoiceIdHex: challenge.invoiceId,
    recipient: challenge.recipient,
    amountStroops: BigInt(challenge.amountStroops),
    resourceTag: challenge.resourceTag,
  });
  if (!payment.ok) throw new Error(payment.vaultError?.title);
  // Retry with verifiable Stellar Testnet proof
  const unlocked = await fetch(challenge.endpoint, {
    headers: {
      "x-orbitgate-vault-id": "${activeVault}",
      "x-orbitgate-invoice-id": challenge.invoiceId,
      "x-orbitgate-tx-hash": payment.txHash,
    },
  });
}`,
    },
    server: {
      label: "Soroban Receipt Verifier",
      code: `// Contract ID: ${contractId} (Stellar Testnet)
// Server-side verification before unlocking HTTP 200 OK response:
const tx = await sorobanRpc.getTransaction(txHash);
if (tx.status !== "SUCCESS") return NextResponse.json({ error: "Unconfirmed" }, { status: 402 });

const receipt = await fetchOnChainReceipt(providerAddress, vaultId, invoiceId);
if (!receipt || receipt.recipient !== providerAddress || BigInt(receipt.amountStroops) < priceStroops) {
  return NextResponse.json({ error: "Invalid on-chain receipt" }, { status: 402 });
}
return NextResponse.json({ verified: true, data: premiumPayload });`,
    },
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippets[tab].code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <section
      aria-label="Developer x402 integration snippets"
      className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-panel)] p-4 sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Code2 className="h-4 w-4 text-amber-400" aria-hidden="true" />
          <h2 className="font-[family-name:var(--font-display)] text-base font-semibold text-[var(--text-primary)]">
            Drop-In x402 Developer Integration
          </h2>
        </div>

        <div className="flex items-center gap-1.5" role="tablist" aria-label="Code examples">
          {(Object.keys(snippets) as TabKey[]).map((key) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => setTab(key)}
              className={`cursor-pointer rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                tab === key
                  ? "bg-amber-500 text-slate-950"
                  : "border border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {snippets[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-md border border-[var(--border-hairline)] bg-[var(--bg-inset)]">
        <div className="flex items-center justify-between border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 px-3 py-1.5 text-[11px] text-[var(--text-muted)]">
          <span className="font-[family-name:var(--font-mono)]">{snippets[tab].label}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-strong)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--text-primary)] hover:border-amber-500/60"
          >
            {copied ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
        <pre className="overflow-x-auto p-3.5 font-[family-name:var(--font-mono)] text-xs leading-relaxed text-slate-200">
          <code>{snippets[tab].code}</code>
        </pre>
      </div>
    </section>
  );
}
