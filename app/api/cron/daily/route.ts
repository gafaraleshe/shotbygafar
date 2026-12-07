import { dbConfigured } from "@/lib/db";
import { runDaily } from "@/lib/workflow";

// Vercel Cron (vercel.json) calls this every morning with CRON_SECRET.
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  if (!dbConfigured()) return Response.json({ ok: false, error: "No database" });
  return Response.json({ ok: true, ...(await runDaily()) });
}
