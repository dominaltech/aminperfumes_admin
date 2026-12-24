import { NextRequest, NextResponse } from "next/server";
import { requireActiveStaff } from "@/lib/server/auth";
import {
  checkShipprimeServiceability,
  fetchShipprimeWallet,
  getShipprimeCredentials,
  getShipprimeRuntimeConfig,
} from "@/lib/server/shipprime";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const auth = await requireActiveStaff(req);
  if (!auth || (auth.role !== "ADMIN" && auth.role !== "MANAGER")) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 403 });
  }

  const creds = getShipprimeCredentials();
  if (!creds.configured) {
    return NextResponse.json(
      {
        connected: false,
        message:
          "SHIPPRIME_API_TOKEN secret is not configured in Cloudflare Worker environment variables.",
      },
      { status: 400 }
    );
  }

  try {
    const cfg = await getShipprimeRuntimeConfig();
    const [wallet, sampleRates] = await Promise.all([
      fetchShipprimeWallet(),
      checkShipprimeServiceability({
        pickupPincode: cfg.pickupAddress.pincode,
        deliveryPincode: "400001",
        weightGrams: cfg.defaultWeightGrams,
        preferredTpls: cfg.preferredTpls,
      }).catch(() => null),
    ]);

    return NextResponse.json(
      {
        connected: true,
        baseUrl: creds.baseUrl,
        wallet: {
          balance: wallet.balance,
          withdrawableBalance: wallet.withdrawableBalance,
          nonWithdrawableBalance: wallet.nonWithdrawableBalance,
          walletBanned: wallet.walletBanned,
          currency: wallet.currency || "INR",
        },
        pickupPincode: cfg.pickupAddress.pincode,
        sampleQuote: sampleRates
          ? {
              deliveryPincode: "400001",
              zone: sampleRates.zone,
              minDays: sampleRates.minDays,
              maxDays: sampleRates.maxDays,
              ratesCount: sampleRates.rates.length,
              cheapestRate: sampleRates.selectedRate,
              rates: sampleRates.rates,
            }
          : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        connected: false,
        message:
          err instanceof Error
            ? err.message
            : "ShipPrime connection test failed",
      },
      { status: 502 }
    );
  }
}
