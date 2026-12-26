/**
 * POST /api/admin/migrate-upi
 * Adds UPI Gateway columns to sabs_orders table
 * Run once after deploying the UPI Gateway integration
 *
 * New columns added:
 *   upi_order_id  — UPI Gateway order ID (ORDXXX...)
 *   utr_number    — 12-digit UTR from bank after payment
 */
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function isAuthenticated(req: NextRequest): boolean {
  return req.cookies.get("sabs_session")?.value === "authenticated";
}

export async function POST(req: NextRequest) {
  if (!isAuthenticated(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const url     = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const svcKey  = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const projectRef = url.replace("https://", "").replace(".supabase.co", "");

  // SQL to add new UPI columns (IF NOT EXISTS prevents errors on re-run)
  const migrationSQL = `
    alter table public.sabs_orders
      add column if not exists upi_order_id text,
      add column if not exists utr_number   text,
      add column if not exists receipt_no   text;

    comment on column public.sabs_orders.upi_order_id  is 'UPI Gateway order ID (replaces razorpay_payment_id)';
    comment on column public.sabs_orders.utr_number    is 'UPI UTR — 12-digit transaction ref from bank';
    comment on column public.sabs_orders.receipt_no    is 'Human-readable receipt SABS-xxxxxxxx';

    create index if not exists idx_sabs_orders_upi_order_id on public.sabs_orders (upi_order_id);
    create index if not exists idx_sabs_orders_receipt_no   on public.sabs_orders (receipt_no);
  `;

  // Try Supabase Management API
  const mgmtRes = await fetch(
    `https://api.supabase.com/v1/projects/${projectRef}/database/query`,
    {
      method:  "POST",
      headers: {
        Authorization:  `Bearer ${svcKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: migrationSQL }),
    }
  );

  if (mgmtRes.ok) {
    // Verify columns exist
    const { data, error } = await supabase
      .from("sabs_orders")
      .select("upi_order_id, utr_number")
      .limit(1);

    if (!error) {
      return NextResponse.json({
        success: true,
        message: "✅ UPI columns added successfully! upi_order_id and utr_number are ready.",
      });
    }
  }

  const errBody = await mgmtRes.text().catch(() => "");

  // If Management API fails, return the SQL for manual run
  return NextResponse.json({
    success: false,
    message: "Auto-migration failed. Run this SQL manually in Supabase SQL Editor → New Query:",
    sql: migrationSQL.trim(),
    mgmt_status: mgmtRes.status,
    mgmt_error:  errBody.slice(0, 400),
  }, { status: 500 });
}
