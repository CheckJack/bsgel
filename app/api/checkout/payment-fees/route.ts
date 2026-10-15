import { NextResponse } from "next/server";
import { getPaymentFeeConfig } from "@/lib/checkout/payment-fees";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Public: fee rules for checkout live total updates. */
export async function GET() {
  try {
    const fees = await getPaymentFeeConfig();
    return NextResponse.json(
      { fees },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0, must-revalidate",
        },
      }
    );
  } catch (error) {
    console.error("payment-fees GET:", error);
    return NextResponse.json({ error: "Failed to load payment fees" }, { status: 500 });
  }
}
