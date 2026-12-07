"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Row = { id: string; name: string; email: string; receiverName: string | null; revealedAt: string | null };
type AdminData = { drawn: boolean; drawnAt: string | null; rows: Row[] };
type Msg = { type: "ok" | "err"; text: string } | null;

async function post(path: string, body?: unknown) {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; count?: number };
  return { ok: res.ok, data };
}

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "–";

export default function AdminPanel() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [data, setData] = useState<AdminData | null>(null);
  const [password, setPassword] = useState("");
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [show, setShow] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (syncText = false) => {
    const res = await fetch("/api/admin/data", { cache: "no-store" });
    if (res.status === 401) {
      setAuthed(false);
      return;
    }
    const d = (await res.json()) as AdminData;
    setData(d);
    setAuthed(true);
    if (syncText) setText(d.rows.map((r) => `${r.name}, ${r.email}`).join("\n"));
  }, []);

  useEffect(() => {
    load(true);
  }, [load]);

  // Refresh the status table every 15 seconds so HR sees who has opened their name.
  useEffect(() => {
    if (!authed || !data?.drawn) return;
    const t = setInterval(() => load(), 15000);
    return () => clearInterval(t);
  }, [authed, data?.drawn, load]);

  async function run(fn: () => Promise<{ ok: boolean; data: { error?: string; count?: number } }>, success: string, sync = false) {
    setBusy(true);
    setMsg(null);
    const r = await fn();
    setBusy(false);
    if (!r.ok) {
      setMsg({ type: "err", text: r.data.error ?? "Something went wrong." });
      return;
    }
    setMsg({ type: "ok", text: success });
    await load(sync);
  }

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await post("/api/admin/login", { password });
    setBusy(false);
    if (!r.ok) return setMsg({ type: "err", text: r.data.error ?? "Could not log in." });
    setPassword("");
    await load(true);
  }

  async function logout() {
    await post("/api/admin/logout");
    setData(null);
    setAuthed(false);
  }

  const rows = data?.rows ?? [];
  const opened = rows.filter((r) => r.revealedAt).length;
  const filtered = useMemo(
    () => rows.filter((r) => r.name.toLowerCase().includes(q.trim().toLowerCase())),
    [rows, q],
  );

  if (authed === null) return <p className="p-10 text-center text-paper/60">Loading…</p>;

  if (!authed) {
    return (
      <div className="mx-auto max-w-sm px-4 py-24">
        <form onSubmit={login} className="panel space-y-4 p-6">
          <h1 className="font-display text-2xl font-semibold">HR control room</h1>
          <label htmlFor="pw" className="block text-sm text-paper/70">
            Password
          </label>
          <input
            id="pw"
            type="password"
            className="field-dark"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
          {msg && <p role="alert" className="text-sm text-red-300">{msg.text}</p>}
          <button className="btn btn-solid w-full" disabled={busy || !password}>
            {busy ? "Checking…" : "Log in"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-semibold">HR control room</h1>
        <button className="btn" onClick={logout}>
          Log out
        </button>
      </header>

      {msg && (
        <p
          role={msg.type === "err" ? "alert" : "status"}
          className={`panel px-4 py-3 text-sm ${msg.type === "err" ? "text-red-300" : "text-emerald-300"}`}
        >
          {msg.text}
        </p>
      )}

      <section className="panel space-y-3 p-5">
        <h2 className="font-display text-xl font-semibold">1. Participants</h2>
        <p className="text-sm text-paper/70">
          One person per line: <b>Name, personal email</b>. Use the personal email each person gave the office, not their
          office email. To draw, a person types that email on the site and, if it matches, they can draw their name.
        </p>
        <textarea
          className="field-dark h-56"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={data?.drawn}
          placeholder={"Asha Rao, asha@gmail.com\nRavi Kumar, ravi@gmail.com\nMeera Shetty, meera@yahoo.com"}
          aria-label="Participants"
        />
        <div className="flex flex-wrap items-center gap-3">
          <button
            className="btn btn-solid"
            disabled={busy || data?.drawn}
            onClick={() => run(() => post("/api/admin/employees", { text }), "Participant list saved.", true)}
          >
            Save list
          </button>
          <span className="text-sm text-paper/60">
            {data?.drawn ? "Locked after the draw. Reset the draw to edit." : `${rows.length} saved`}
          </span>
        </div>
      </section>

      <section className="panel space-y-3 p-5">
        <h2 className="font-display text-xl font-semibold">2. Open the draw</h2>
        {!data?.drawn ? (
          <>
            <p className="text-sm text-paper/70">
              Nothing is matched yet. When the draw is open, each person enters their email and gets a random person at that
              moment. Nobody, including you, knows who got whom until that person draws. Nobody can get themselves.
            </p>
            <button
              className="btn btn-solid"
              disabled={busy || rows.length < 3}
              onClick={() => {
                if (confirm(`Open the draw for ${rows.length} people? The list will be locked.`))
                  run(() => post("/api/admin/draw"), "The draw is open. Share the site link with your team.");
              }}
            >
              Open the draw
            </button>
          </>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-paper/70">Draw opened on {fmt(data.drawnAt)}.</span>
            <button
              className="btn btn-danger"
              disabled={busy}
              onClick={() => {
                if (confirm("Reset the whole draw? All matches and drawn statuses will be erased.") && confirm("Are you sure? This cannot be undone."))
                  run(() => post("/api/admin/reset", { scope: "all" }), "Draw reset. You can edit the list and draw again.", true);
              }}
            >
              Reset the draw
            </button>
          </div>
        )}
      </section>

      {data?.drawn && (
        <section className="panel space-y-4 p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-semibold">3. Who has drawn their name</h2>
              <p className="mt-1 text-sm text-paper/70">
                {opened} of {rows.length} have drawn
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn" onClick={() => setShow((s) => !s)}>
                {show ? "Hide matches" : "Show matches"}
              </button>
              <a className="btn" href="/api/admin/export">
                Download CSV
              </a>
            </div>
          </div>

          <div className="h-2 overflow-hidden rounded-full bg-black/30" role="progressbar" aria-valuenow={opened} aria-valuemin={0} aria-valuemax={rows.length}>
            <div className="h-full rounded-full bg-foil transition-all duration-500" style={{ width: `${rows.length ? (opened / rows.length) * 100 : 0}%` }} />
          </div>

          <input className="field-dark max-w-xs" placeholder="Search a name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search a name" />

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-paper/60">
                <tr className="border-b border-paper/15">
                  <th className="py-2 pr-3 font-medium">Giver</th>
                  <th className="py-2 pr-3 font-medium">Personal email</th>
                  <th className="py-2 pr-3 font-medium">Gifts to</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr key={r.id} className="border-b border-paper/10">
                    <td className="py-2.5 pr-3 font-medium">{r.name}</td>
                    <td className="py-2.5 pr-3">{r.email}</td>
                    <td className="py-2.5 pr-3">
                      {r.receiverName ? (
                        <span className={show ? "" : "select-none blur-sm"} aria-hidden={!show}>
                          {r.receiverName}
                        </span>
                      ) : (
                        <span className="text-paper/45">Hidden until drawn</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      {r.revealedAt ? (
                        <span className="text-emerald-300">Drawn {fmt(r.revealedAt)}</span>
                      ) : (
                        <span className="text-paper/55">Not drawn yet</span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      {r.revealedAt && (
                        <button
                          className="btn"
                          disabled={busy}
                          onClick={() => {
                            if (confirm(`Let ${r.name} see their name again? They will get the same person.`))
                              run(() => post("/api/admin/reset", { scope: "person", id: r.id }), `${r.name} can open their name again and will see the same person.`);
                          }}
                        >
                          Unlock
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-paper/55">
                      No one matches that search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
