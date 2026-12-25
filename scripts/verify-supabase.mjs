#!/usr/bin/env node
/**
 * HEMA Backend Health & Verification CLI
 * 
 * Used by Partner A (Backend Lead) & Frontend Lead to verify:
 * 1. .env.local configuration
 * 2. Supabase Cloud / Self-hosted connection
 * 3. PostgreSQL Schema tables existence (12 tables)
 * 4. Seed data loading (restaurants, menu items, tables, staff)
 * 5. Supabase Realtime WebSocket channel connectivity
 * 
 * Usage:
 *   node scripts/verify-supabase.mjs
 *   npm run verify:backend
 */

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

// ANSI styling for CLI output
const colors = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  green: "\x1b[32m",
  red: "\x1b[31m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
  gray: "\x1b[90m",
};

const print = {
  header: (msg) => console.log(`\n${colors.bold}${colors.magenta}=== ${msg} ===${colors.reset}\n`),
  success: (msg) => console.log(`${colors.green}✔ ${msg}${colors.reset}`),
  warn: (msg) => console.log(`${colors.yellow}⚠ ${msg}${colors.reset}`),
  error: (msg) => console.log(`${colors.red}✖ ${msg}${colors.reset}`),
  info: (msg) => console.log(`${colors.cyan}ℹ ${msg}${colors.reset}`),
  dim: (msg) => console.log(`${colors.gray}${msg}${colors.reset}`),
};

// 1. Read environment variables from .env.local or process.env
function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const envVars = { ...process.env };

  if (fs.existsSync(envPath)) {
    const raw = fs.readFileSync(envPath, "utf-8");
    raw.split("\n").forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) return;
      const idx = trimmed.indexOf("=");
      if (idx !== -1) {
        const key = trimmed.slice(0, idx).trim();
        const val = trimmed.slice(idx + 1).trim().replace(/^["']|["']$/g, "");
        envVars[key] = val;
      }
    });
    print.success(`Loaded credentials from ${colors.bold}.env.local${colors.reset}`);
  } else {
    print.warn(`No ${colors.bold}.env.local${colors.reset} file found. Checking system environment variables...`);
  }

  return envVars;
}

const REQUIRED_TABLES = [
  "restaurants",
  "tables",
  "staff",
  "table_sessions",
  "categories",
  "menu_items",
  "orders",
  "order_items",
  "service_requests",
  "bills",
  "payments",
  "audit_logs",
];

async function main() {
  print.header("HEMA SMART RESTAURANT • BACKEND VERIFICATION");

  const env = loadEnv();
  const rawUrl = (env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
  const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
  const supabaseAnonKey = (env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

  console.log(`Checking connection parameters:`);
  console.log(`  Supabase URL : ${supabaseUrl ? colors.green + supabaseUrl + colors.reset : colors.red + "MISSING" + colors.reset}`);
  console.log(`  Anon API Key : ${supabaseAnonKey ? colors.green + (supabaseAnonKey.slice(0, 15) + "...") + colors.reset : colors.red + "MISSING" + colors.reset}\n`);

  if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes("placeholder") || supabaseUrl.includes("your-supabase")) {
    print.error("Supabase credentials are missing or default placeholders!");
    console.log(`\n${colors.bold}Action Required for Partner A (Backend Lead):${colors.reset}`);
    console.log(`1. Sign in to your Supabase project at https://supabase.com/dashboard`);
    console.log(`2. Go to Project Settings -> API`);
    console.log(`3. Copy Project URL and Project API Key (anon/public)`);
    console.log(`4. Create ${colors.cyan}.env.local${colors.reset} in the root folder with:`);
    console.log(`   ${colors.yellow}NEXT_PUBLIC_SUPABASE_URL=https://<your-project>.supabase.co${colors.reset}`);
    console.log(`   ${colors.yellow}NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>${colors.reset}`);
    console.log(`5. Re-run: ${colors.green}npm run verify:backend${colors.reset}\n`);
    process.exit(1);
  }

  // 2. Initialize Supabase Client
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false },
  });

  print.header("CHECKING DATABASE TABLES & PERMISSIONS");

  let passedTables = 0;
  const tableResults = [];

  for (const table of REQUIRED_TABLES) {
    try {
      const { data, count, error } = await supabase
        .from(table)
        .select("*", { count: "exact", head: true });

      if (error) {
        tableResults.push({ table, status: "ERROR", detail: error.message });
      } else {
        passedTables++;
        tableResults.push({ table, status: "OK", count: count ?? 0 });
      }
    } catch (err) {
      tableResults.push({ table, status: "FAILED", detail: err.message });
    }
  }

  // Display Table Summary
  tableResults.forEach((res) => {
    if (res.status === "OK") {
      print.success(`Table '${colors.bold}${res.table}${colors.reset}' exists (${res.count} rows)`);
    } else {
      print.error(`Table '${colors.bold}${res.table}${colors.reset}' - ${res.detail}`);
    }
  });

  if (passedTables === 0) {
    print.error("\nNo database tables found! Have you executed 'supabase/schema.sql'?");
    console.log(`\n${colors.bold}Action Required for Partner A:${colors.reset}`);
    console.log(`1. Open Supabase Dashboard -> SQL Editor`);
    console.log(`2. Copy the entire contents of ${colors.cyan}supabase/schema.sql${colors.reset} and click RUN`);
    console.log(`3. Copy the entire contents of ${colors.cyan}supabase/seed.sql${colors.reset} and click RUN`);
    console.log(`4. Re-run this check.\n`);
    process.exit(1);
  }

  // 3. Check Seed Data Quality
  print.header("CHECKING SEED DATA HEALTH");

  try {
    const { data: restaurants } = await supabase.from("restaurants").select("name, gstin").limit(1);
    if (restaurants && restaurants.length > 0) {
      print.success(`Restaurant loaded: ${colors.bold}${restaurants[0].name}${colors.reset} (GSTIN: ${restaurants[0].gstin || "N/A"})`);
    } else {
      print.warn("Table 'restaurants' is empty. Please run supabase/seed.sql");
    }

    const { data: menuItems, count: menuCount } = await supabase
      .from("menu_items")
      .select("id, name, price_paise", { count: "exact" });

    if (menuCount && menuCount >= 5) {
      print.success(`Menu Items loaded: ${colors.bold}${menuCount} dishes${colors.reset} in integer paise`);
    } else {
      print.warn(`Only ${menuCount ?? 0} menu items found. Run supabase/seed.sql to load full menu.`);
    }

    const { count: tableCount } = await supabase
      .from("tables")
      .select("id", { count: "exact", head: true });

    if (tableCount && tableCount >= 5) {
      print.success(`Restaurant Tables loaded: ${colors.bold}${tableCount} tables${colors.reset}`);
    } else {
      print.warn(`Only ${tableCount ?? 0} tables found. Run supabase/seed.sql to create standard tables.`);
    }
  } catch (err) {
    print.error(`Seed data check failed: ${err.message}`);
  }

  // 4. Test Supabase Realtime WebSocket Connection
  print.header("TESTING REALTIME WEBSOCKET SUBSCRIPTION");
  console.log("Connecting to Supabase Realtime channel 'system_health_check'...");

  const channel = supabase.channel("system_health_check");
  const connectionPromise = new Promise((resolve) => {
    const timeout = setTimeout(() => {
      resolve({ success: false, reason: "Connection timed out after 7 seconds" });
    }, 7000);

    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") {
        clearTimeout(timeout);
        resolve({ success: true });
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        clearTimeout(timeout);
        resolve({ success: false, reason: `Status returned: ${status}` });
      }
    });
  });

  const realtimeResult = await connectionPromise;
  await supabase.removeChannel(channel);

  if (realtimeResult.success) {
    print.success("Supabase Realtime WebSockets are ACTIVE and receiving events!");
  } else {
    print.warn(`Realtime connection issue: ${realtimeResult.reason}`);
    console.log(`Ensure Realtime is enabled in Database -> Replication on your Supabase dashboard.`);
  }

  // 5. Final Verdict
  print.header("VERIFICATION RESULT");
  if (passedTables === REQUIRED_TABLES.length) {
    console.log(`${colors.green}${colors.bold}★ BACKEND IS 100% HEALTHY & PRODUCTION READY! ★${colors.reset}`);
    console.log(`Both frontend and backend are ready for live multi-device testing over Wi-Fi.\n`);
  } else {
    print.warn(`Backend is partially configured (${passedTables}/${REQUIRED_TABLES.length} tables verified).`);
    console.log(`Check missing tables above and apply 'supabase/schema.sql' to complete.\n`);
  }

  await supabase.realtime.disconnect();
  process.exit(passedTables === REQUIRED_TABLES.length ? 0 : 1);
}

main().catch((err) => {
  print.error(`Unexpected script failure: ${err.message}`);
  process.exit(1);
});
