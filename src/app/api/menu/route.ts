import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { MOCK_MENU_ITEMS } from "@/lib/mockData";

export const dynamic = "force-dynamic";

function mapRowToMenuItem(row: {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price_paise: number;
  tax_percent: number | null;
  is_veg: boolean;
  is_available: boolean;
  badge: string | null;
  prep_time_minutes: number | null;
  image_url: string | null;
}) {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description || "",
    pricePaise: row.price_paise,
    taxPercent: row.tax_percent || 5,
    isVeg: row.is_veg,
    isAvailable: row.is_available,
    badge: row.badge || undefined,
    prepTimeMinutes: row.prep_time_minutes || 15,
    imageUrl: row.image_url || undefined,
  };
}

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ success: true, mode: "MOCK", items: MOCK_MENU_ITEMS });
  }

  try {
    const { data, error } = await supabase
      .from("menu_items")
      .select(
        "id, category_id, name, description, price_paise, tax_percent, is_veg, is_available, badge, prep_time_minutes, image_url"
      )
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      items: (data || []).map(mapRowToMenuItem),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      categoryId,
      name,
      description,
      pricePaise,
      taxPercent = 5,
      isVeg = true,
      isAvailable = true,
      badge,
      prepTimeMinutes = 15,
      imageUrl,
    } = body;

    if (!categoryId || !name || typeof pricePaise !== "number" || pricePaise < 0) {
      return NextResponse.json(
        { success: false, error: "Required: categoryId, name, and non-negative integer pricePaise." },
        { status: 400 }
      );
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK", item: { id: `item-${Date.now()}`, ...body } }, { status: 201 });
    }

    const { data, error } = await supabase
      .from("menu_items")
      .insert({
        category_id: categoryId,
        name: String(name).trim(),
        description: description || "",
        price_paise: Math.round(pricePaise),
        tax_percent: Math.round(Number(taxPercent) || 5),
        is_veg: true, // Strictly 100% Pure Veg restaurant
        is_available: Boolean(isAvailable),
        badge: badge || null,
        prep_time_minutes: Math.round(Number(prepTimeMinutes) || 15),
        image_url: imageUrl || null,
      })
      .select(
        "id, category_id, name, description, price_paise, tax_percent, is_veg, is_available, badge, prep_time_minutes, image_url"
      )
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, error: error?.message || "Failed to add dish." }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, mode: "SUPABASE", item: mapRowToMenuItem(data) },
      { status: 201 }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const { id, ...updates } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: "Dish id is required." }, { status: 400 });
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK", id });
    }

    const patch: Record<string, unknown> = {};
    if (updates.categoryId !== undefined) patch.category_id = updates.categoryId;
    if (updates.name !== undefined) patch.name = String(updates.name).trim();
    if (updates.description !== undefined) patch.description = updates.description;
    if (updates.pricePaise !== undefined) patch.price_paise = Math.round(Number(updates.pricePaise));
    if (updates.taxPercent !== undefined) patch.tax_percent = Math.round(Number(updates.taxPercent));
    if (updates.isVeg !== undefined) patch.is_veg = true; // Strictly 100% Pure Veg restaurant
    if (updates.isAvailable !== undefined) patch.is_available = Boolean(updates.isAvailable);
    if (updates.badge !== undefined) patch.badge = updates.badge || null;
    if (updates.prepTimeMinutes !== undefined) {
      patch.prep_time_minutes = Math.round(Number(updates.prepTimeMinutes) || 15);
    }
    if (updates.imageUrl !== undefined) patch.image_url = updates.imageUrl || null;

    const { data, error } = await supabase
      .from("menu_items")
      .update(patch)
      .eq("id", id)
      .select(
        "id, category_id, name, description, price_paise, tax_percent, is_veg, is_available, badge, prep_time_minutes, image_url"
      )
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, error: error?.message || "Failed to update dish." }, { status: 500 });
    }

    return NextResponse.json({ success: true, mode: "SUPABASE", item: mapRowToMenuItem(data) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ success: false, error: "Query param 'id' is required." }, { status: 400 });
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json({ success: true, mode: "MOCK", id });
    }

    const { error } = await supabase.from("menu_items").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, mode: "SUPABASE", deletedId: id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
