import { isAdmin } from "@/lib/auth";
import { getSnapshot } from "@/lib/data";

export const dynamic = "force-dynamic";

const esc = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

export async function GET() {
  if (!(await isAdmin())) return new Response("Unauthorized", { status: 401 });
  const { rows } = await getSnapshot();
  const lines = [["Giver", "Personal email", "Gifts to", "Opened at"].map(esc).join(",")];
  for (const r of rows) {
    lines.push([r.name, r.email, r.receiverName ?? "", r.revealedAt ?? ""].map(esc).join(","));
  }
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="secret-santa-2026.csv"',
      "Cache-Control": "no-store",
    },
  });
}
