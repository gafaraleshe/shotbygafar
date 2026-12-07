import { unavailability } from "@/lib/db";

// Taken days/slots for the public booking calendar. No personal data.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(await unavailability(), {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch {
    return Response.json({ days: [], slots: [] });
  }
}
