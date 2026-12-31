import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const url = process.env.DATABASE_URL;
  if (!url) return NextResponse.json({status:"not_configured",service:"synora-mart-api"}, {status:503});
  try {
    const sql = neon(url);
    const rows = await sql`select 1 as connected, current_database() as database`;
    return NextResponse.json({status:"ok",service:"synora-mart-api",database:"connected",databaseName:rows[0]?.database ?? null});
  } catch {
    return NextResponse.json({status:"error",service:"synora-mart-api",database:"connection_failed"}, {status:503});
  }
}
