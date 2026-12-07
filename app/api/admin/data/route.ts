import { isAdmin } from "@/lib/auth";
import { getSnapshot } from "@/lib/data";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdmin())) return json({ error: "Unauthorized" }, 401);
  return json(await getSnapshot());
}
