#!/usr/bin/env node
/**
 * Syncs the full 24-page Mirchi 100% Pure Veg menu into the live Supabase DB.
 * Reads directly from src/lib/mirchiMenuData.ts so there is zero duplication.
 *
 * Usage:
 *   node scripts/sync-mirchi-menu.mjs
 */

import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  const env = { ...process.env };
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, "utf-8").split(/\r?\n/)) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const idx = t.indexOf("=");
      if (idx > 0) env[t.slice(0, idx).trim()] = t.slice(idx + 1).trim();
    }
  }
  return env;
}

function parseMirchiCatalog() {
  const srcPath = path.resolve(process.cwd(), "src/lib/mirchiMenuData.ts");
  const raw = fs.readFileSync(srcPath, "utf-8");

  const categories = [];
  const catRegex = /\{\s*id:\s*"([^"]+)",\s*name:\s*"([^"]+)",\s*icon:\s*"([^"]+)"\s*\}/g;
  let m;
  while ((m = catRegex.exec(raw)) !== null) {
    categories.push({ id: m[1], name: m[2], icon: m[3] });
  }

  const dishes = [];
  const dishRegex =
    /\[\s*"([^"]+)",\s*"([^"]+)",\s*(\d+(?:\.\d+)?),\s*(?:"([^"]+)"|undefined),\s*(\d+)\s*\]/g;
  while ((m = dishRegex.exec(raw)) !== null) {
    dishes.push({
      catKey: m[1],
      name: m[2],
      pricePaise: Math.round(parseFloat(m[3]) * 100),
      badge: m[4] || null,
      prepTimeMinutes: parseInt(m[5], 10) || 12,
    });
  }

  return { categories, dishes };
}

async function main() {
  const env = loadEnv();
  const url = (env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "");
  const key = (env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

  if (!url || !key) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local");
    process.exit(1);
  }

  const supabase = createClient(url, key, { auth: { persistSession: false } });
  const { categories, dishes } = parseMirchiCatalog();

  console.log(`Parsed ${categories.length} Pure Veg categories & ${dishes.length} Pure Veg dishes.`);

  // 1. Get active restaurant & rename to Mirchi Pure Veg
  const { data: restaurant, error: rErr } = await supabase
    .from("restaurants")
    .select("id, name")
    .limit(1)
    .single();
  if (rErr || !restaurant) throw new Error(rErr?.message || "Restaurant not found");

  const { data: renamed, error: renErr } = await supabase
    .from("restaurants")
    .update({ name: "Mirchi Pure Veg", address: "Pure Veg Family Restaurant" })
    .eq("id", restaurant.id)
    .select("id, name");

  const renamedOk = !renErr && Array.isArray(renamed) && renamed.length > 0;
  if (!renamedOk) {
    console.warn(
      `⚠ Could not rename restaurant "${restaurant.name}" (likely RLS policy). Run supabase/migrations/20261227_production_p3.sql in Supabase SQL Editor.`
    );
  }

  // 2. Preserve historical order_items snapshots by clearing item_id FK before replacing menu
  await supabase.from("order_items").update({ item_id: null }).not("item_id", "is", null);

  // 3. Clear old demo items & categories
  const { error: delItemsErr } = await supabase.from("menu_items").delete().neq("name", "__never__");
  if (delItemsErr) throw delItemsErr;
  const { error: delCatsErr } = await supabase.from("categories").delete().neq("name", "__never__");
  if (delCatsErr) throw delCatsErr;

  // 4. Insert all 31 Pure Veg categories
  const catPayload = categories.map((c, idx) => ({
    restaurant_id: restaurant.id,
    name: c.name,
    icon: c.icon,
    sort_order: idx + 1,
  }));

  const { data: insertedCats, error: insCatErr } = await supabase
    .from("categories")
    .insert(catPayload)
    .select("id, name");

  if (insCatErr || !insertedCats) throw insCatErr || new Error("Failed inserting categories");

  const catUuidByName = new Map(insertedCats.map((c) => [c.name, c.id]));
  const catNameByKey = new Map(categories.map((c) => [c.id, c.name]));

  // 5. Bulk insert all Pure Veg dishes in batches of 50
  const dishPayload = dishes.map((d) => {
    const catName = catNameByKey.get(d.catKey) || "";
    const catUuid = catUuidByName.get(catName);
    if (!catUuid) throw new Error(`Missing UUID for category ${d.catKey} (${catName})`);
    return {
      category_id: catUuid,
      name: d.name,
      description: `100% Pure Veg • Freshly prepared ${catName}`,
      price_paise: d.pricePaise,
      tax_percent: 5,
      is_veg: true,
      is_available: true,
      badge: d.badge,
      prep_time_minutes: d.prepTimeMinutes,
      image_url: null,
    };
  });

  const BATCH_SIZE = 50;
  let insertedCount = 0;
  for (let i = 0; i < dishPayload.length; i += BATCH_SIZE) {
    const batch = dishPayload.slice(i, i + BATCH_SIZE);
    const { error: insDishErr } = await supabase.from("menu_items").insert(batch);
    if (insDishErr) throw insDishErr;
    insertedCount += batch.length;
    console.log(`  Inserted ${insertedCount} / ${dishPayload.length} dishes...`);
  }

  console.log(`\n✔ SUCCESS! Live Supabase DB updated:`);
  console.log(`  Restaurant : ${renamedOk ? "Mirchi Pure Veg" : `${restaurant.name} (pending P3 SQL rename)`}`);
  console.log(`  Categories : ${insertedCats.length}`);
  console.log(`  Menu Items : ${insertedCount} (100% Pure Veg, 0 Non-Veg)`);

  await supabase.realtime.disconnect();
  process.exit(0);
}

main().catch((err) => {
  console.error("Sync failed:", err);
  process.exit(1);
});
