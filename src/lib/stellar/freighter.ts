import freighter from "@stellar/freighter-api";
import { STELLAR_CONFIG } from "./config";
import type { SignerFn } from "./soroban";

export interface FreighterConnection {
  publicKey: string;
  network: string;
}

export async function detectFreighter(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const res = await freighter.isConnected();
    return Boolean(res?.isConnected);
  } catch {
    return false;
  }
}

export async function connectFreighterWallet(): Promise<FreighterConnection> {
  const installed = await detectFreighter();
  if (!installed) {
    throw new Error(
      "Freighter browser extension was not detected. Use 1-Click Testnet Sandbox Mode or install Freighter."
    );
  }
  const access = await freighter.requestAccess();
  if (access.error) {
    throw new Error(access.error);
  }
  const net = await freighter.getNetwork();
  if (net.network && net.network.toUpperCase() !== "TESTNET") {
    throw new Error(
      `Freighter is currently on ${net.network}. Please switch Freighter to Stellar TESTNET.`
    );
  }
  return {
    publicKey: access.address,
    network: net.network || "TESTNET",
  };
}

export function createFreighterSigner(publicKey: string): SignerFn {
  return async (txXdr: string) => {
    const signed = await freighter.signTransaction(txXdr, {
      networkPassphrase: STELLAR_CONFIG.networkPassphrase,
      address: publicKey,
    });
    if (signed.error) {
      throw new Error(signed.error);
    }
    return signed.signedTxXdr;
  };
}
