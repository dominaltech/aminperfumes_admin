import { NextRequest, NextResponse } from "next/server";
import { getAuthStaff } from "@/lib/server/auth";
import { getSupabaseAdmin } from "@/lib/server/supabase";
import { sendPushToAdminSubscribers } from "@/lib/server/web-push";

export async function POST(req: NextRequest) {
  const auth = getAuthStaff(req);
  if (!auth) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const sb = getSupabaseAdmin();
  await sb.from("AdminNotification").insert({
    type: "TEST_PUSH",
    title: "Test Alert — AMIN Perfumes",
    body: "Push notifications are active for paid, incomplete, and started Cashfree orders.",
    url: "/orders",
  });

  const result = await sendPushToAdminSubscribers({
    title: "Test Alert — AMIN Perfumes",
    body: "Instant order & incomplete payment notifications are active.",
    url: "/orders",
    type: "TEST_PUSH",
  });

  return NextResponse.json({ ok: true, ...result });
}

