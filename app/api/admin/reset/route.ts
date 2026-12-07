import { isAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { K } from "@/lib/data";
import { json } from "@/lib/api";

export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "Unauthorized" }, 401);
  const body = (await req.json().catch(() => null)) as { scope?: "person" | "all"; id?: string } | null;
  const s = getStore();

  if (body?.scope === "person" && body.id) {
    await s.hdel(K.revealed, body.id); // lets this person see their name again (same match)
    return json({ ok: true });
  }
  if (body?.scope === "all") {
    await s.del(K.assign, K.revealed, K.drawnAt); // keeps the employee list
    return json({ ok: true });
  }
  return json({ error: "Invalid request." }, 400);
}
