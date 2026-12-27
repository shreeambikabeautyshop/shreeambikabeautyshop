/**
 * UPI Migration v2 — uses Supabase service role to run SQL via pg_query RPC
 */

const SUPABASE_URL     = "https://aukylplgvwreaovrfher.supabase.co";
const SERVICE_ROLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF1a3lscGxndndyZWFvdnJmaGVyIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDA0NjY4MSwiZXhwIjoyMDk5NjIyNjgxfQ.NAb4TEn5_mKyL_zqtf3Z2oRxARLd34VMXokrVplWuBU";

const headers = {
  "apikey":        SERVICE_ROLE_KEY,
  "Authorization": `Bearer ${SERVICE_ROLE_KEY}`,
  "Content-Type":  "application/json",
  "Prefer":        "return=minimal",
};

// Step 1: Check which columns already exist
async function getExistingColumns() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/sabs_orders?limit=0`,
    { headers }
  );
  // Look at response headers for column info
  if (res.ok) {
    // Try fetching one row to see schema
    const r2 = await fetch(`${SUPABASE_URL}/rest/v1/sabs_orders?select=*&limit=1`, { headers });
    const data = await r2.json();
    if (Array.isArray(data) && data.length > 0) return Object.keys(data[0]);
    return [];
  }
  return null;
}

// Step 2: Use Supabase's execute endpoint (available in some configs)
async function tryExecute(sql) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/exec_sql`, {
    method: "POST",
    headers,
    body: JSON.stringify({ sql }),
  });
  return { ok: res.ok, status: res.status, body: await res.text() };
}

// Step 3: Try inserting a dummy row with new columns (this forces Supabase to report if columns exist)
async function checkColumnExists(col) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/sabs_orders?select=${col}&limit=1`,
    { headers }
  );
  const txt = await res.text();
  return res.ok && !txt.includes("column") && !txt.includes("does not exist");
}

(async () => {
  console.log("🗄️  UPI Migration v2\n");

  // Check existing columns
  console.log("Checking current schema...");
  const cols = await getExistingColumns();
  if (cols) {
    const hasUpi  = cols.includes("upi_order_id");
    const hasUtr  = cols.includes("utr_number");
    const hasReceipt = cols.includes("receipt_no");
    console.log(`  upi_order_id : ${hasUpi  ? "✅ exists" : "❌ missing"}`);
    console.log(`  utr_number   : ${hasUtr  ? "✅ exists" : "❌ missing"}`);
    console.log(`  receipt_no   : ${hasReceipt ? "✅ exists" : "❌ missing"}`);

    if (hasUpi && hasUtr && hasReceipt) {
      console.log("\n✅ All columns already exist! No migration needed.");
      return;
    }
  }

  // Try RPC exec_sql
  console.log("\nTrying RPC exec_sql...");
  const statements = [
    "alter table public.sabs_orders add column if not exists upi_order_id text",
    "alter table public.sabs_orders add column if not exists utr_number text",
    "alter table public.sabs_orders add column if not exists receipt_no text",
    "create index if not exists idx_upi_order_id on public.sabs_orders(upi_order_id)",
    "create index if not exists idx_receipt_no   on public.sabs_orders(receipt_no)",
  ];

  let anyOk = false;
  for (const stmt of statements) {
    const r = await tryExecute(stmt);
    console.log(`  [${r.ok ? "✅" : r.status}] ${stmt.slice(0, 60)}...`);
    if (r.ok) anyOk = true;
  }

  if (!anyOk) {
    console.log("\n─────────────────────────────────────────────────");
    console.log("⚠️  Auto-migration failed (Supabase free plan doesn't expose exec_sql RPC)");
    console.log("\n✅ MANUAL FIX — Paste this in Supabase SQL Editor:");
    console.log("   https://supabase.com/dashboard/project/aukylplgvwreaovrfher/sql/new");
    console.log("─────────────────────────────────────────────────\n");
    console.log(`alter table public.sabs_orders
  add column if not exists upi_order_id text,
  add column if not exists utr_number   text,
  add column if not exists receipt_no   text;

create index if not exists idx_upi_order_id on public.sabs_orders(upi_order_id);
create index if not exists idx_receipt_no   on public.sabs_orders(receipt_no);`);
    console.log("\n─────────────────────────────────────────────────");
    console.log("Copy the above SQL → Supabase → SQL Editor → Run");
  }
})();
