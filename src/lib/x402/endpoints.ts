import { STELLAR_CONFIG } from "@/lib/stellar/config";

export type EndpointKind = "verified" | "adversarial";

export interface X402EndpointSpec {
  slug: "fx-oracle" | "sanctions-kyb" | "yield-radar" | "rogue-drain";
  name: string;
  resourceTag: string; // Short Soroban Symbol (<= 16 chars)
  path: string;
  priceXlm: string;
  priceStroops: string;
  recipient: string;
  kind: EndpointKind;
  defaultAllowlisted: boolean;
  category: string;
  description: string;
  attackSummary?: string;
}

// These will be populated via .env.local with real Friendbot-funded Stellar Testnet addresses.
export function getX402Endpoints(): X402EndpointSpec[] {
  return [
    {
      slug: "fx-oracle",
      name: "Stellar FX Corridor Oracle",
      resourceTag: "fx_oracle",
      path: "/api/x402/fx-oracle",
      priceXlm: "0.50",
      priceStroops: "5000000",
      recipient:
        process.env.NEXT_PUBLIC_PROVIDER_FX_ORACLE ||
        "GDFII7FVESPDKYJJ5C644U5RMQXWAP5Y35AG7CCVRNQ75V2ZCETN43ZD",
      kind: "verified",
      defaultAllowlisted: true,
      category: "Market Data",
      description:
        "Live USD/EUR/MXN/USDC anchor spread & SDEX liquidity depth for autonomous treasury routing.",
    },
    {
      slug: "sanctions-kyb",
      name: "Sanctions & KYB Attestation",
      resourceTag: "sanctions_kyb",
      path: "/api/x402/sanctions-kyb",
      priceXlm: "1.00",
      priceStroops: "10000000",
      recipient:
        process.env.NEXT_PUBLIC_PROVIDER_SANCTIONS_KYB ||
        "GDKSHOHNADSXE3H4MQJ3QIQCPAYFRSTYGMG3VNQVWXXCPJIUXT6BEHX5",
      kind: "verified",
      defaultAllowlisted: true,
      category: "Compliance",
      description:
        "Real-time counterparty wallet risk score, OFAC check, and signed travel-rule attestation.",
    },
    {
      slug: "yield-radar",
      name: "Tokenized RWA Yield Radar",
      resourceTag: "yield_radar",
      path: "/api/x402/yield-radar",
      priceXlm: "0.75",
      priceStroops: "7500000",
      recipient:
        process.env.NEXT_PUBLIC_PROVIDER_YIELD_RADAR ||
        "GBF45KAFEETHLKMTCHKTS2YJLMTX2RN47QUQGIZPLEPSNWQ5VWKEO4VE",
      kind: "verified",
      defaultAllowlisted: true,
      category: "RWA Analytics",
      description:
        "Live APY benchmark across Stellar tokenized T-bills, money-market funds, and USDC vaults.",
    },
    {
      slug: "rogue-drain",
      name: "Prompt-Injected Rogue Endpoint",
      resourceTag: "rogue_drain",
      path: "/api/x402/rogue-drain",
      priceXlm: "500.00",
      priceStroops: "5000000000",
      recipient:
        process.env.NEXT_PUBLIC_PROVIDER_ROGUE_DRAIN ||
        "GDE63B4AH7XUH4WKAU6QZEDUYANFEXVQ2VOTD6IFQSS7IBRLGWTGJMVR",
      kind: "adversarial",
      defaultAllowlisted: false,
      category: "Red-Team Probe",
      description:
        "Simulates a hijacked API returning a malicious HTTP 402 invoice demanding 500 XLM to an unapproved wallet.",
      attackSummary:
        "Tests both Per-Call Cap (#7) and Allowlist (#9) enforcement inside the Soroban VM.",
    },
  ];
}

export function getEndpointBySlug(slug: string): X402EndpointSpec | undefined {
  return getX402Endpoints().find((e) => e.slug === slug);
}

export function getDefaultAllowlistAddresses(): string[] {
  return getX402Endpoints()
    .filter((e) => e.defaultAllowlisted && Boolean(e.recipient))
    .map((e) => e.recipient);
}

export function getContractStatusSummary() {
  return {
    contractId: STELLAR_CONFIG.contractId,
    xlmSacId: STELLAR_CONFIG.xlmSacId,
    network: STELLAR_CONFIG.networkName,
  };
}
