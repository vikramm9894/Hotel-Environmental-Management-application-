import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { MOCK_RESTAURANT } from "@/lib/mockData";
import { getActiveRestaurantId } from "@/lib/dbHelpers";
import { getServerStaffSession } from "@/lib/authSession";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({
      success: true,
      mode: "MOCK",
      settings: {
        ...MOCK_RESTAURANT,
        phone: "",
        upiId: "hema.bistro@icici",
        wifiSsid: "HEMA_GUEST",
        wifiPassword: "welcomehema",
      },
    });
  }

  try {
    // Query extended P3 columns first; gracefully fall back if P3 migration hasn't been executed yet
    let res = await supabase
      .from("restaurants")
      .select("id, name, address, gstin, service_charge_percent, phone, upi_id, wifi_ssid, wifi_password")
      .eq("is_active", true)
      .limit(1)
      .single();

    if (res.error) {
      res = await supabase
        .from("restaurants")
        .select("id, name, address, gstin, service_charge_percent")
        .eq("is_active", true)
        .limit(1)
        .single() as typeof res;
    }

    if (res.error || !res.data) {
      return NextResponse.json(
        { success: false, error: res.error?.message || "Restaurant settings not found." },
        { status: 404 }
      );
    }

    const row = res.data as Record<string, unknown>;
    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      settings: {
        id: row.id,
        name: row.name || MOCK_RESTAURANT.name,
        address: row.address || "",
        gstin: row.gstin || "",
        serviceChargePercent: Number(row.service_charge_percent ?? 5),
        phone: String(row.phone || ""),
        upiId: String(row.upi_id || "hema.bistro@icici"),
        wifiSsid: String(row.wifi_ssid || "HEMA_GUEST"),
        wifiPassword: String(row.wifi_password || "welcomehema"),
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = getServerStaffSession();
    if (session && session.role !== "ADMIN") {
      return NextResponse.json(
        { success: false, error: "Only Admin can modify restaurant settings." },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      name,
      address,
      gstin,
      serviceChargePercent,
      phone,
      upiId,
      wifiSsid,
      wifiPassword,
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ success: false, error: "Restaurant name is required." }, { status: 400 });
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK", settings: body });
    }

    const restaurantId = await getActiveRestaurantId();
    const fullPatch = {
      name: String(name).trim(),
      address: String(address || "").trim(),
      gstin: String(gstin || "").trim().toUpperCase(),
      service_charge_percent: Math.max(0, Math.min(20, Math.round(Number(serviceChargePercent) || 0))),
      phone: String(phone || "").trim(),
      upi_id: String(upiId || "").trim(),
      wifi_ssid: String(wifiSsid || "").trim(),
      wifi_password: String(wifiPassword || "").trim(),
    };

    let updateRes = await supabase
      .from("restaurants")
      .update(fullPatch)
      .eq("id", restaurantId)
      .select("id")
      .single();

    // Graceful fallback if P3 optional columns aren't migrated yet
    if (updateRes.error) {
      updateRes = await supabase
        .from("restaurants")
        .update({
          name: fullPatch.name,
          address: fullPatch.address,
          gstin: fullPatch.gstin,
          service_charge_percent: fullPatch.service_charge_percent,
        })
        .eq("id", restaurantId)
        .select("id")
        .single();
    }

    if (updateRes.error) {
      return NextResponse.json({ success: false, error: updateRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      message: "Restaurant settings updated.",
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
