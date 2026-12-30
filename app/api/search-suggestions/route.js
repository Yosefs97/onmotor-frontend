// app/api/search-suggestions/route.js
import { NextResponse } from "next/server";
import generateSearchSuggestions from "@/lib/generateSearchSuggestions";

export const revalidate = 180; // רענון כל 3 דקות

export async function GET() {
  try {
    const suggestions = await generateSearchSuggestions();
    return NextResponse.json(suggestions);
  } catch (err) {
    console.error("❌ API /api/search-suggestions error:", err);
    return NextResponse.json([], { status: 500 });
  }
}