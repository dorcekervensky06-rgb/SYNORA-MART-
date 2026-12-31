import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/server";

export const runtime = "nodejs";
export async function GET() {
  const { data } = await auth.getSession();
  if (!data?.user) return NextResponse.json({ user: null }, { status: 200 });
  return NextResponse.json({ user: { id: data.user.id, name: data.user.name, email: data.user.email } });
}
