"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSession } from "@/lib/session";

const str = (f: FormData, k: string, max = 120) =>
  String(f.get(k) ?? "").trim().slice(0, max);

/** A client updates their own name, phone and Instagram. Email stays fixed. */
export async function saveProfile(form: FormData) {
  const session = await getSession();
  if (!session?.client) redirect("/login?next=/account");
  const name = str(form, "name");
  if (!name) return;
  const sql = await db();
  await sql`
    update clients set
      name = ${name},
      phone = ${str(form, "phone", 40) || null},
      instagram = ${str(form, "instagram", 60).replace(/^@/, "") || null}
    where id = ${session.client.id}`;
  revalidatePath("/account");
}
