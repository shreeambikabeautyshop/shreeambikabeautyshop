/**
 * Direct PostgreSQL connection to Supabase
 * Supabase provides a direct pg connection string
 */
import pg from "pg";
const { Client } = pg;

// Supabase direct connection — format: postgresql://postgres:[password]@db.[ref].supabase.co:5432/postgres
// Project ref: aukylplgvwreaovrfher
// Password = service role JWT secret (not the key itself)
// Actually Supabase uses a separate DB password — try common formats

const PROJECT_REF = "aukylplgvwreaovrfher";

// Try connection string formats
const CONNECTION_STRINGS = [
  // Standard Supabase format
  `postgresql://postgres.${PROJECT_REF}:${process.env.SUPABASE_DB_PASSWORD || ""}@aws-0-ap-south-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres:${process.env.SUPABASE_DB_PASSWORD || ""}@db.${PROJECT_REF}.supabase.co:5432/postgres`,
];

const SQL = `
alter table public.sabs_orders
  add column if not exists upi_order_id text,
  add column if not exists utr_number   text,
  add column if not exists receipt_no   text;

create index if not exists idx_upi_order_id on public.sabs_orders(upi_order_id);
create index if not exists idx_receipt_no   on public.sabs_orders(receipt_no);
select 'Migration complete' as result;
`.trim();

console.log("Needs SUPABASE_DB_PASSWORD env var.");
console.log("Please open this URL and run the SQL manually:\n");
console.log("https://supabase.com/dashboard/project/aukylplgvwreaovrfher/sql/new\n");
console.log("SQL to paste:\n");
console.log("─".repeat(55));
console.log(`alter table public.sabs_orders
  add column if not exists upi_order_id text,
  add column if not exists utr_number   text,
  add column if not exists receipt_no   text;

create index if not exists idx_upi_order_id on public.sabs_orders(upi_order_id);
create index if not exists idx_receipt_no   on public.sabs_orders(receipt_no);`);
console.log("─".repeat(55));
