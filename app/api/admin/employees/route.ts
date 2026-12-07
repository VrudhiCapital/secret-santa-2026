import { isAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { K, parseEmployees } from "@/lib/data";
import { json } from "@/lib/api";

export async function POST(req: Request) {
  if (!(await isAdmin())) return json({ error: "Unauthorized" }, 401);
  const s = getStore();
  if (await s.getJSON<string>(K.drawnAt)) {
    return json({ error: "The draw is already done. Reset the draw to change the list." }, 409);
  }
  const body = (await req.json().catch(() => null)) as { text?: string } | null;
  const parsed = parseEmployees(body?.text ?? "");
  if (!parsed.employees) return json({ error: parsed.error }, 400);
  await s.setJSON(K.employees, parsed.employees);
  return json({ ok: true, count: parsed.employees.length });
}
