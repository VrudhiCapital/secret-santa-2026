import { getSnapshot } from "@/lib/data";
import { json } from "@/lib/api";

export const dynamic = "force-dynamic";

// Public: whether the draw is open + names for the dropdown. Never emails or matches.
export async function GET() {
  const { drawn, rows } = await getSnapshot();
  return json({ drawn, employees: rows.map(({ id, name }) => ({ id, name })) });
}