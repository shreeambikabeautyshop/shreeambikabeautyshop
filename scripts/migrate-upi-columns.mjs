/**
 * Supabase DB Migration — UPI Gateway columns
 * Adds: upi_order_id, utr_number, receipt_no to sabs_orders
 * Run: node scripts/migrate-upi-columns.mjs
 */

const SUPABASE_URL      = "https://aukylplgvwreaovrfher.supabase.co";
const SERVICE_ROLE_KEY  = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF1a3lscGxndndyZWFvdnJmaGVyIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDA0NjY4MSwiZXhwIjoyMDk5NjIyNjgxfQ.NAb4TEn5_mKyL_zqtf3Z2oRxARLd34VMXokrVplWuBU";
const PROJECT_REF       = "aukylplgvwreaovrfher";

const SQL = `
alter table public.sabs_orders
  add column if not exists upi_order_id  text,
  add column if not exists utr_number    text,
  add column if not exists receipt_no    text;

create index if not exists idx_sabs_orders_upi_order_id on public.sabs_orders(upi_order_id);
create index if not exists idx_sabs_orders_receipt_no   on public.sabs_orders(receipt_no);
create index if not exists idx_sabs_orders_phone        on public.sabs_orders(customer_phone);
`.trim();

console.log("🗄️  Running UPI columns migration on Supabase...\n");

// Try Supabase Management API
async function runViaManagementAPI() {
  const res = await fetch(
    `https://api.supabase.com/v1/projects/${PROJECT_REF}/database/query`,
    {
      method:  "POST",
      headers: {
        "Authorization": `Bearer ${SERVICE_ROLE_KEY}`,
        "Content-Type":  "application/json",
      },
      body: JSON.stringify({ query: SQL }),
    }
  );
  return { status: res.status, body: await res.text() };
}

// Try direct REST (upsert a test row to verify columns exist)
async function verifyColumns() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/sabs_orders?select=upi_order_id,utr_number,receipt_no&limit=1`,
    {
      headers: {
        "apikey":        SERVICE_ROLE_KEY,
        "Authorization": `Bearer ${SERVICE_ROLE_KEY}`,
      },
    }
  );
  return res.ok;
}

(async () => {
  // 1. Try management API
  const { status, body } = await runViaManagementAPI();
  console.log(`Management API: HTTP ${status}`);

  if (status === 200 || status === 204) {
    console.log("✅ Migration successful via Management API!");
  } else {
    console.log(`Response: ${body.slice(0, 200)}`);
    console.log("\n⚠️  Auto-migration may have failed.");
    console.log("Run this SQL manually in Supabase SQL Editor:");
    console.log("https://supabase.com/dashboard/project/aukylplgvwreaovrfher/sql/new\n");
    console.log("─".repeat(60));
    console.log(SQL);
    console.log("─".repeat(60));
  }

  // 2. Verify columns exist
  console.log("\n🔍 Verifying columns...");
  const ok = await verifyColumns();
  if (ok) {
    console.log("✅ Columns verified — upi_order_id, utr_number, receipt_no are ready!");
  } else {
    console.log("⚠️  Could not verify. Run the SQL manually above.");
  }
})();
