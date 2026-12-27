import { NextResponse } from "next/server";
import { STELLAR_CONFIG } from "@/lib/stellar/config";
import { createRpcServer } from "@/lib/stellar/soroban";

export async function GET() {
  try {
    const server = createRpcServer();
    const [health, latestLedger] = await Promise.all([
      server.getHealth(),
      server.getLatestLedger(),
    ]);

    return NextResponse.json({
      ok: true,
      network: STELLAR_CONFIG.networkName,
      rpcStatus: health.status,
      latestLedger: latestLedger.sequence,
      protocolVersion: latestLedger.protocolVersion,
      contractId: STELLAR_CONFIG.contractId,
      xlmSacId: STELLAR_CONFIG.xlmSacId,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        network: STELLAR_CONFIG.networkName,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 503 }
    );
  }
}
