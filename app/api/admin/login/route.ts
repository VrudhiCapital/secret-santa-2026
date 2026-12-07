import { checkAdminPassword, createAdminSession } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { K } from "@/lib/data";
import { json } from "@/lib/api";

export async function POST(req: Request) {
  const s = getStore();
  if ((await s.count(K.adminFail)) >= 10) return json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
  const body = (await req.json().catch(() => null)) as { password?: string } | null;
  if (!body?.password || !checkAdminPassword(body.password)) {
    await s.incr(K.adminFail, 15 * 60);
    return json({ error: "Wrong password." }, 401);
  }
  await s.del(K.adminFail);
  await createAdminSession();
  return json({ ok: true });
}
