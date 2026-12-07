import { getStore } from "@/lib/store";
import { K, normEmail, type Employee } from "@/lib/data";
import { pickReceiver } from "@/lib/draw";
import { withLock } from "@/lib/lock";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

const MAX_FAILS = 30; // per IP per 15 minutes (a whole office often shares one IP)
const LOCK_SECONDS = 15 * 60;

const clientIp = (req: Request) =>
  req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { id?: string; email?: string } | null;
const email = normEmail(body?.email ?? "");
if (!body?.id || !email) return json({ error: "Choose your name and type your personal email." }, 400);

  const s = getStore();
  const failKey = K.ipFail(clientIp(req));
  if ((await s.count(failKey)) >= MAX_FAILS) {
    return json({ error: "Too many wrong attempts. Wait 15 minutes or ask HR for help." }, 429);
  }

  const [employees, drawnAt] = await Promise.all([s.getJSON<Employee[]>(K.employees), s.getJSON<string>(K.drawnAt)]);
  const list = employees ?? [];
const me = list.find((e) => e.id === body.id && e.email === email);
  if (!me) {
    await s.incr(failKey, LOCK_SECONDS);
    return json({ error: "That name and email don’t match. Use the personal email you gave HR." }, 401);
  }
  if (!drawnAt) return json({ error: "The draw hasn’t started yet. HR will let you know when it opens." }, 409);

  try {
    const out = await withLock(s, K.lock, async () => {
      const revealed = await s.hgetall(K.revealed);
      if (revealed[me.id]) return { status: "already" as const, giver: me.name, revealedAt: revealed[me.id] };

      const assign = await s.hgetall(K.assign);
      let receiverId = assign[me.id]; // already set only if HR unlocked this person: same match again
      if (!receiverId) {
        const givers = list.filter((e) => !assign[e.id]).map((e) => e.id);
        const taken = new Set(Object.values(assign));
        const receivers = list.filter((e) => !taken.has(e.id)).map((e) => e.id);
        receiverId = pickReceiver(me.id, givers, receivers); // random, at this very moment
        await s.hsetMany(K.assign, { [me.id]: receiverId });
      }
      const receiver = list.find((e) => e.id === receiverId);
      if (!receiver) throw new Error("missing receiver");
      await s.hsetMany(K.revealed, { [me.id]: new Date().toISOString() });
      return {
        status: "ok" as const,
        giver: me.name,
        receiver: receiver.name,
        pool: list.filter((e) => e.id !== me.id).map((e) => e.name), // for the shuffle animation
      };
    });
    return json(out);
  } catch (err) {
    if (err instanceof Error && err.message === "busy") {
      return json({ error: "Lots of people are drawing right now. Try again in a few seconds." }, 503);
    }
    return json({ error: "Something went wrong. Please tell HR." }, 500);
  }
}
