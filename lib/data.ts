import { getStore } from "./store";

export interface Employee {
  id: string;
  name: string;
  email: string; // personal email, stored lower-case
}

export const K = {
  employees: "ss:employees",
  assign: "ss:assign", // hash: giverId -> receiverId (filled live, one person at a time)
  revealed: "ss:revealed", // hash: giverId -> ISO time they drew
  drawnAt: "ss:drawnAt", // set when HR opens the draw
  lock: "ss:lock",
  ipFail: (ip: string) => `ss:fail:ip:${ip}`,
  adminFail: "ss:fail:admin",
} as const;

export const normEmail = (e: string) => e.trim().toLowerCase();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Parses lines like "Asha Rao, asha@gmail.com". */
export function parseEmployees(text: string): { employees?: Employee[]; error?: string } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const names = new Set<string>();
  const emails = new Set<string>();
  const employees: Employee[] = [];

  for (const line of lines) {
    const [rawName, rawEmail] = line.split(/[,\t]/);
    const name = (rawName ?? "").trim();
    const email = normEmail(rawEmail ?? "");
    if (!name) continue;
    if (!email) return { error: `Add a personal email for ${name}.` };
    if (!EMAIL_RE.test(email)) return { error: `“${email}” is not a valid email (${name}).` };
    if (names.has(name.toLowerCase())) return { error: `Duplicate name: ${name}. Make each name different, e.g. “Ravi K (Sales)”.` };
    if (emails.has(email)) return { error: `Duplicate email: ${email}` };
    names.add(name.toLowerCase());
    emails.add(email);
    employees.push({ id: `e${String(employees.length + 1).padStart(3, "0")}`, name, email });
  }
  if (employees.length < 3) return { error: "Add at least 3 people." };
  if (employees.length > 500) return { error: "Maximum 500 people." };
  return { employees };
}

export interface Row {
  id: string;
  name: string;
  email: string;
  receiverName: string | null; // only filled once the person has drawn
  revealedAt: string | null;
}

export async function getSnapshot() {
  const s = getStore();
  const [emps, drawnAt, assign, revealed] = await Promise.all([
    s.getJSON<Employee[]>(K.employees),
    s.getJSON<string>(K.drawnAt),
    s.hgetall(K.assign),
    s.hgetall(K.revealed),
  ]);
  const list = emps ?? [];
  const nameOf = new Map(list.map((e) => [e.id, e.name]));
  const rows: Row[] = list.map((e) => ({
    id: e.id,
    name: e.name,
    email: e.email,
    // HR sees a match only after that person has drawn it
    receiverName: revealed[e.id] && assign[e.id] ? (nameOf.get(assign[e.id]) ?? null) : null,
    revealedAt: revealed[e.id] ?? null,
  }));
  return { drawn: Boolean(drawnAt), drawnAt: drawnAt ?? null, rows };
}
