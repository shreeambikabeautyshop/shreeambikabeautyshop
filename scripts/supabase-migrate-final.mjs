/**
 * Final approach: Use Supabase's built-in RPC + direct SQL via
 * the postgres function that Supabase exposes via REST
 */

const URL_BASE       = "https://aukylplgvwreaovrfher.supabase.co";
const SERVICE_KEY    = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF1a3lscGxndndyZWFvdnJmaGVyIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4NDA0NjY4MSwiZXhwIjoyMDk5NjIyNjgxfQ.NAb4TEn5_mKyL_zqtf3Z2oRxARLd34VMXokrVplWuBU";

const H = {
  "apikey":        SERVICE_KEY,
  "Authorization": `Bearer ${SERVICE_KEY}`,
  "Content-Type":  "application/json",
};

// Check which columns exist by trying to select them
async function colExists(col) {
  const r = await fetch(
    `${URL_BASE}/rest/v1/sabs_orders?select=${col}&limit=0`,
    { headers: H }
  );
  if (r.status === 400) {
    const j = await r.json();
    return !String(j?.message || j?.hint || "").includes("column");
  }
  return r.ok;
}

// Add column using Supabase's postgres wrapper function
// Supabase exposes `postgres` schema functions via /rest/v1/rpc/
async function addColViaRpc(colName, colType = "text") {
  // Try multiple RPC approaches
  const approaches = [
    // 1. Direct SQL via pg function
    {
      url: `${URL_BASE}/rest/v1/rpc/exec`,
      body: { sql: `alter table public.sabs_orders add column if not exists ${colName} ${colType}` }
    },
    // 2. Query function
    {
      url: `${URL_BASE}/rest/v1/rpc/query`,
      body: { query: `alter table sabs_orders add column if not exists ${colName} ${colType}` }
    },
    // 3. Run SQL
    {
      url: `${URL_BASE}/rest/v1/rpc/run_sql`,
      body: { sql: `alter table public.sabs_orders add column if not exists ${colName} ${colType}` }
    },
  ];

  for (const a of approaches) {
    const r = await fetch(a.url, { method: "POST", headers: H, body: JSON.stringify(a.body) });
    if (r.ok) return { ok: true, via: a.url.split("/").pop() };
    if (r.status !== 404) {
      const t = await r.text();
      if (!t.includes("already exists")) {
        return { ok: false, status: r.status, msg: t.slice(0, 100) };
      }
      return { ok: true, via: "already_exists" };
    }
  }
  return { ok: false, msg: "all RPC methods 404" };
}

(async () => {
  console.log("🗄️  Supabase UPI Migration\n");

  // Check existing
  const checks = await Promise.all([
    colExists("upi_order_id").then(v => ["upi_order_id", v]),
    colExists("utr_number").then(v => ["utr_number", v]),
    colExists("receipt_no").then(v => ["receipt_no", v]),
  ]);

  console.log("Current column status:");
  let allExist = true;
  for (const [col, exists] of checks) {
    console.log(`  ${exists ? "✅" : "❌"} ${col}`);
    if (!exists) allExist = false;
  }

  if (allExist) {
    console.log("\n✅ All columns already exist! Nothing to do.");
    return;
  }

  console.log("\nTrying to add missing columns via RPC...");

  for (const [col, exists] of checks) {
    if (exists) continue;
    const r = await addColViaRpc(col, "text");
    console.log(`  ${r.ok ? "✅" : "⚠️ "} ${col}: ${r.ok ? `done (${r.via})` : r.msg}`);
  }

  // Final check
  console.log("\nFinal verification:");
  for (const [col] of checks) {
    const e = await colExists(col);
    console.log(`  ${e ? "✅" : "❌"} ${col}`);
  }

  // Check if still failed — provide SQL
  const stillMissing = [];
  for (const [col] of checks) {
    if (!(await colExists(col))) stillMissing.push(col);
  }

  if (stillMissing.length > 0) {
    console.log(`\n${"═".repeat(60)}`);
    console.log("⚠️  Some columns still missing. Run this in Supabase:");
    console.log(`   👉 https://supabase.com/dashboard/project/aukylplgvwreaovrfher/sql/new`);
    console.log(`${"─".repeat(60)}`);
    console.log(`alter table public.sabs_orders`);
    for (const c of stillMissing) {
      console.log(`  add column if not exists ${c} text${c === stillMissing[stillMissing.length-1] ? ";" : ","}`);
    }
    console.log(`${"═".repeat(60)}`);
  } else {
    console.log("\n🎉 Migration complete! All UPI columns are ready.");
  }
})();
