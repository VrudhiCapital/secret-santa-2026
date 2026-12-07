import { isAdmin } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { K, type Employee } from "@/lib/data";
import { json } from "@/lib/api";

// "Open the draw": matches are NOT made here. Each person gets a random match when they draw.
export async function POST() {
  if (!(await isAdmin())) return json({ error: "Unauthorized" }, 401);
  const s = getStore();
  if (await s.getJSON<string>(K.drawnAt)) return json({ error: "The draw is already open." }, 409);
  const employees = (await s.getJSON<Employee[]>(K.employees)) ?? [];
  if (employees.length < 3) return json({ error: "Add at least 3 people first." }, 400);

  await s.del(K.assign, K.revealed);
  await s.setJSON(K.drawnAt, new Date().toISOString());
  return json({ ok: true });
}
