# HEMA Smart Restaurant — Backend & Partner Hand-off Guide

> **Target Audience:** Partner A (Backend / Database Lead) & Partner B (Frontend / UX Lead)  
> **Repository:** [Hotel-Environmental-Management-application-](https://github.com/vikramm9894/Hotel-Environmental-Management-application-.git)  
> **Verification Command:** `npm run verify:backend`

---

## 1. System Architecture Overview

HEMA is designed as an ultra-fast, zero-friction Smart Restaurant Operating System:
- **Frontend Stack:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Zustand, Lucide Icons.
- **Backend Stack:** Supabase (PostgreSQL 15+, Row-Level Security, Realtime WebSockets, Edge Functions).
- **Dual-Mode Capability:** The frontend currently runs in **Mock/BroadcastChannel mode** (allowing 100% offline development and cross-tab sync), and automatically switches to **Live Supabase Realtime mode** once credentials are added in `.env.local`.

```
               ┌────────────────────────────────────────────────────────┐
               │                  CUSTOMER MOBILE PWA                   │
               │             /table/[token]  •  /table/[token]/bill     │
               └───────────────────────────┬────────────────────────────┘
                                           │
                                  Places Order / Calls Staff
                                           │
                                           ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               SUPABASE POSTGRESQL & REALTIME                           │
│  - schema.sql: 12 Tables, RLS Policies, Realtime Publication                           │
│  - seed.sql: Restaurant, 10 Tables, Categories, 15 Dishes (Integer Paise)              │
└───────────────────────┬──────────────────────────┬─────────────────────────────┬───────┘
                        │                          │                             │
                 Realtime Sync              Realtime Sync                 Realtime Sync
                        │                          │                             │
                        ▼                          ▼                             ▼
         ┌────────────────────────┐  ┌───────────────────────────┐ ┌──────────────────────┐
         │     KITCHEN KDS        │  │     WAITER FLOOR MAP      │ │   MANAGER CONSOLE    │
         │       /kitchen         │  │         /waiter           │ │   /admin/dashboard   │
         │ Item-level cooking/done│  │ Table status & call alerts│ │ Gross sales & bills  │
         └────────────────────────┘  └───────────────────────────┘ └──────────────────────┘
```

---

## 2. Step-by-Step Setup for Partner A (10 Minutes)

### Step 1: Create Free Supabase Project
1. Log in to [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Click **New Project**.
3. Choose:
   - **Name:** `hema-restaurant`
   - **Database Password:** (choose a secure password)
   - **Region:** `South Asia (Mumbai) - ap-south-1` (or nearest to you for <30ms latency).
   - **Pricing Plan:** Free Tier.

### Step 2: Apply Database Schema
1. In your Supabase project dashboard, open the **SQL Editor** (left sidebar icon `>_`).
2. Click **New Query**.
3. Copy the entire content of [`supabase/schema.sql`](file:///c:/Users/vikra/OneDrive/Desktop/HEMA/supabase/schema.sql).
4. Paste it into the SQL editor and click **Run** (green button).
5. Ensure output says: `Success. No rows returned`.

### Step 3: Load Seed Data
1. In the SQL Editor, click **New Query**.
2. Copy the entire content of [`supabase/seed.sql`](file:///c:/Users/vikra/OneDrive/Desktop/HEMA/supabase/seed.sql).
3. Paste and click **Run**.
4. This pre-populates:
   - 1 Restaurant (`HEMA Smart Dining`)
   - 10 Tables (`Table 1` to `Table 10` with tokens `tbl-token-1` to `tbl-token-10`)
   - 5 Food Categories (`Starters`, `Main Course`, `Breads & Rice`, `Desserts`, `Beverages`)
   - 15 Standard Dishes in strict integer paise
   - 3 Staff accounts with PINs (`1234` Admin, `5678` Waiter, `9012` Kitchen)

### Step 4: Verify Realtime Replication
1. In Supabase sidebar, go to **Database** ➔ **Replication**.
2. Under **Source**, ensure `supabase_realtime` is enabled for:
   - `orders`
   - `order_items`
   - `service_requests`
   - `tables`
   - `bills`
*(Note: `supabase/schema.sql` automatically includes the SQL commands to add these tables to `supabase_realtime`)*.

### Step 5: Configure `.env.local`
1. In Supabase sidebar, go to **Project Settings** (gear icon) ➔ **API**.
2. Copy:
   - **Project URL**
   - **Project API Keys** ➔ `anon` `public`
3. In the project root (`c:\Users\vikra\OneDrive\Desktop\HEMA`), create a file named `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### Step 6: Run Automated Backend Verification
Run the verification script in your terminal:
```bash
npm run verify:backend
```
It will automatically verify all 12 tables, seed rows, and Realtime WebSocket channel connectivity!

---

## 3. Strict Architectural Rules to Maintain

| Rule | Implementation Guarantee | Why It Matters |
|---|---|---|
| **No Floating Point Money** | Store all amounts in `BIGINT` / `INTEGER` (Paise: ₹1.00 = 100 paise). | Eliminates IEEE-754 currency rounding bugs (`0.1 + 0.2 = 0.30000000000000004`). |
| **Price Freeze on Order** | When an order is placed, `price_paise` is copied into `order_items.unit_price_paise`. | If the restaurant raises menu prices later, existing orders and settled bills never alter. |
| **Finite State Machine** | Orders must transition strictly: `PLACED` ➔ `ACCEPTED` ➔ `COOKING` ➔ `READY` ➔ `SERVED`. | Staff cannot mark an order `SERVED` before cooking, and customers cannot cancel cooked items. |
| **Realtime Item-Level States** | Each item inside a ticket has its own status (`QUEUED` ➔ `COOKING` ➔ `READY`). | A table can receive their soup while the main course is still cooking. |

---

## 4. Multi-Device Real-World Testing Over Wi-Fi

To test with actual physical smartphones alongside your laptop:
1. Connect your laptop and phone to the **same Wi-Fi network**.
2. Find your laptop's local IP address:
   ```powershell
   ipconfig
   # Look for IPv4 Address under Wireless LAN adapter Wi-Fi, e.g. 192.168.1.15
   ```
3. Start the Next.js server bound to all network interfaces:
   ```powershell
   npm.cmd run dev -- -H 0.0.0.0
   ```
4. On your PC browser, visit:
   - `http://localhost:3000/admin/tables`
   - In **Base URL (Mobile Access IP)**, enter: `http://192.168.1.15:3000`
5. On your PC, open:
   - Kitchen Display: `http://localhost:3000/kitchen`
   - Waiter Floor Map: `http://localhost:3000/waiter`
6. With your mobile phone:
   - Scan the Table 1 QR standee displayed on `/admin/tables`.
   - Your phone will open `http://192.168.1.15:3000/table/tbl-token-1`.
   - Add Butter Chicken & Paneer Tikka to cart, and click **Place Order**.
7. **Watch the magic:** The laptop kitchen screen will instantly play a chime and display the new ticket `K-101`!

---

## 5. Team Division of Tasks

| Role | Lead | Responsibilities |
|---|---|---|
| **Partner A** | Backend Lead | Supabase management, RLS security policies, Edge Functions (payment verification webhook, UPI verification), backups. |
| **Partner B** | Frontend Lead (You) | Next.js UI/UX, responsive mobile views, PWA offline manifest, sound chimes, state machine UI guards, print standees. |
