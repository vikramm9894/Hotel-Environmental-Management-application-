import { NextResponse } from "next/server";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { MOCK_CATEGORIES } from "@/lib/mockData";
import { getActiveRestaurantId } from "@/lib/dbHelpers";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!isSupabaseConfigured) {
    return NextResponse.json({ success: true, mode: "MOCK", categories: MOCK_CATEGORIES });
  }

  try {
    const { data, error } = await supabase
      .from("categories")
      .select("id, name, icon, sort_order")
      .order("sort_order", { ascending: true });

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      mode: "SUPABASE",
      categories: (data || []).map((c) => ({
        id: c.id,
        name: c.name,
        icon: c.icon || "🍽️",
      })),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, icon = "🍽️" } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ success: false, error: "Category name is required." }, { status: 400 });
    }

    if (!isSupabaseConfigured) {
      return NextResponse.json(
        { success: true, mode: "MOCK", category: { id: `cat-${Date.now()}`, name: String(name).trim(), icon } },
        { status: 201 }
      );
    }

    const restaurantId = await getActiveRestaurantId();
    const { count } = await supabase
      .from("categories")
      .select("id", { count: "exact", head: true });

    const { data, error } = await supabase
      .from("categories")
      .insert({
        restaurant_id: restaurantId,
        name: String(name).trim(),
        icon: String(icon || "🍽️").trim(),
        sort_order: (count || 0) + 1,
      })
      .select("id, name, icon")
      .single();

    if (error || !data) {
      return NextResponse.json({ success: false, error: error?.message || "Failed to create category." }, { status: 500 });
    }

    return NextResponse.json(
      { success: true, mode: "SUPABASE", category: { id: data.id, name: data.name, icon: data.icon || "🍽️" } },
      { status: 201 }
    );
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
      return NextResponse.json({ success: true, mode: "MOCK", deletedId: id });
    }

    const { count } = await supabase
      .from("menu_items")
      .select("id", { count: "exact", head: true })
      .eq("category_id", id);

    if ((count || 0) > 0) {
      return NextResponse.json(
        { success: false, error: "Move or delete dishes in this category first." },
        { status: 409 }
      );
    }

    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, mode: "SUPABASE", deletedId: id });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
