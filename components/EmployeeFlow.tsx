"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import confetti from "canvas-confetti";
import { EVENT } from "@/lib/config";
import Gift from "./Gift";
import Tag from "./Tag";

type Person = { id: string; name: string };
type Stage = "loading" | "waiting" | "form" | "opening" | "shuffling" | "revealed" | "locked";
type Result = { giver: string; receiver: string };

const STORE_KEY = "ss_result"; // survives a refresh in this tab only, cleared when the person taps "I've noted it"

const swap = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.3 },
};

function celebrate() {
  const colors = ["#e0b84f", "#f6ecd6", "#b3202f", "#2c6b5b"];
  const base = { colors, disableForReducedMotion: true };
  confetti({ ...base, particleCount: 110, spread: 75, origin: { y: 0.6 } });
  setTimeout(() => confetti({ ...base, particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 } }), 250);
  setTimeout(() => confetti({ ...base, particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 } }), 400);
}

/** Cycles through names, slowing down, and lands on the real one. */
function Shuffler({ pool, target, onDone }: { pool: string[]; target: string; onDone: () => void }) {
  const reduce = useReducedMotion();
  const [frame, setFrame] = useState({ n: 0, text: pool[0] ?? "" });

  useEffect(() => {
    const total = reduce ? 6 : 26;
    let i = 0;
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      i += 1;
      if (i >= total) {
        setFrame({ n: i, text: target });
        t = setTimeout(onDone, 500);
        return;
      }
      setFrame({ n: i, text: pool[Math.floor(Math.random() * pool.length)] ?? target });
      t = setTimeout(tick, 60 + i * i * 0.35);
    };
    tick();
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="py-6 text-center" role="status" aria-live="off">
      <p className="hand">Shaking the sack…</p>
      <div className="mt-6 flex h-16 items-center justify-center overflow-hidden">
        <motion.span
          key={frame.n}
          initial={{ y: -18, opacity: 0.2 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.1 }}
          className="font-display text-3xl font-semibold sm:text-4xl"
        >
          {frame.text}
        </motion.span>
      </div>
    </div>
  );
}

export default function EmployeeFlow() {
  const [stage, setStage] = useState<Stage>("loading");
  const [people, setPeople] = useState<Person[]>([]);
  const [id, setId] = useState("");
  const [email, setEmail] = useState("");
  const [pool, setPool] = useState<string[]>([]);
  const [lockedName, setLockedName] = useState("");
  const [foundName, setFoundName] = useState("");
  const [lookupMsg, setLookupMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [lockedAt, setLockedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/state", { cache: "no-store" });
        const data = (await res.json()) as { drawn: boolean; employees: Person[] };
        if (cancelled) return;
        setPeople(data.employees);
        const saved = sessionStorage.getItem(STORE_KEY);
        if (saved) {
          setResult(JSON.parse(saved) as Result);
          setStage("revealed");
        } else {
          setStage(data.drawn ? "form" : "waiting");
        }
      } catch {
        if (!cancelled) {
          setError("Couldn’t load the page. Check your connection and refresh.");
          setStage("form");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Shows the employee's name once the email they type matches the HR list.
  useEffect(() => {
    setFoundName("");
    setLookupMsg("");
    const v = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return;
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: v }),
        });
        const d = await res.json();
        if (res.ok) setFoundName(d.name);
        else setLookupMsg(d.error ?? "");
      } catch {}
    }, 700);
    return () => clearTimeout(t);
  }, [email]);

  const sorted = useMemo(() => [...people].sort((a, b) => a.name.localeCompare(b.name)), [people]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!id || !email.trim()) {
      setError("Choose your name and type your personal email.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/reveal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Something went wrong. Try again.");
        return;
      }
      if (data.status === "already") {
        setLockedAt(data.revealedAt);
        setLockedName(data.giver ?? "");
        setStage("locked");
        return;
      }
      const r: Result = { giver: data.giver, receiver: data.receiver };
      setResult(r);
      setPool(data.pool ?? []);
      try {
        sessionStorage.setItem(STORE_KEY, JSON.stringify(r));
      } catch {}
      setStage("opening");
      setTimeout(() => setStage("shuffling"), 1600);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const finish = useCallback(() => {
    setStage("revealed");
    celebrate();
  }, []);

  function noted() {
    try {
      sessionStorage.removeItem(STORE_KEY);
    } catch {}
    setLockedAt(new Date().toISOString());
    setStage("locked");
  }

  const fmt = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "earlier";

  return (
    <div className="relative z-10 mx-auto max-w-lg px-4 pb-16 pt-10 sm:pt-14">
      <header className="text-center">
        <h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
          {EVENT.title} {EVENT.year}
        </h1>
        <p className="mt-2 text-paper/70">{EVENT.org}</p>
      </header>

      <Tag>
        <AnimatePresence mode="wait">
          {stage === "loading" && (
            <motion.p key="loading" {...swap} className="hand py-10 text-center">
              Fetching the sack…
            </motion.p>
          )}

          {stage === "waiting" && (
            <motion.div key="waiting" {...swap} className="py-6 text-center">
              <p className="hand">Not open yet</p>
              <p className="mt-4 font-display text-2xl font-semibold">The draw hasn’t started.</p>
              <p className="mt-2 text-sm text-ink/70">HR will tell you when you can open your name. Come back then.</p>
            </motion.div>
          )}

          {stage === "form" && (
            <motion.form key="form" {...swap} onSubmit={submit} className="space-y-6" noValidate>
              <div>
                <label htmlFor="who" className="hand block">
                  Your name:
                </label>
                <select id="who" className="field" value={id} onChange={(e) => setId(e.target.value)}>
                  <option value="">Choose your name</option>
                  {sorted.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="email" className="hand block">
                  Your personal email:
                </label>
                <input
                  id="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  className="field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="the email you gave HR"
                />
                {foundName && (
                  <p className="hand mt-2" style={{ color: "#2f6b3a" }} role="status">
                    ✓ Hi, {foundName}
                  </p>
                )}
                {lookupMsg && !foundName && <p className="mt-2 text-sm text-berry-dark">{lookupMsg}</p>}
              </div>
              {error && (
                <motion.p
                  key={error}
                  role="alert"
                  initial={{ x: -6 }}
                  animate={{ x: [-6, 6, -4, 4, 0] }}
                  transition={{ duration: 0.35 }}
                  className="rounded-lg bg-berry/10 px-3 py-2 text-sm font-medium text-berry-dark"
                >
                  {error}
                </motion.p>
              )}
              <div>
                <button type="submit" className="seal" disabled={busy}>
                  {busy ? "Checking…" : "Draw my name"}
                </button>
                <p className="mt-4 text-center text-sm text-ink/65">
                  You can draw only once, so make sure it’s your own email.
                </p>
              </div>
            </motion.form>
          )}

          {stage === "opening" && (
            <motion.div key="opening" {...swap} className="py-4 text-center">
              <Gift />
              <p className="hand mt-4">Unwrapping…</p>
            </motion.div>
          )}

          {stage === "shuffling" && result && (
            <motion.div key="shuffling" {...swap}>
              <Shuffler pool={pool} target={result.receiver} onDone={finish} />
            </motion.div>
          )}

          {stage === "revealed" && result && (
            <motion.div key="revealed" {...swap} className="text-center" role="status">
              <p className="hand">From: {result.giver}</p>
              <p className="hand mt-5">To:</p>
              <motion.h2
                initial={{ clipPath: "inset(0 100% 0 0)" }}
                animate={{ clipPath: "inset(0 0% 0 0)" }}
                transition={{ duration: 1.1, ease: "easeOut" }}
                className="mt-1 break-words font-display text-4xl font-semibold leading-tight sm:text-5xl"
              >
                {result.receiver}
              </motion.h2>
              <p className="mt-5 text-sm text-ink/75">
                Keep it secret until {EVENT.exchangeDate}. Budget: {EVENT.budget}.
              </p>
              <p className="mt-5 rounded-lg bg-berry/10 px-3 py-2 text-sm font-medium text-berry-dark">
                This is the only time your name is shown. Write it down or take a screenshot now.
              </p>
              <button type="button" onClick={noted} className="seal mt-6">
                I’ve noted it
              </button>
            </motion.div>
          )}

          {stage === "locked" && (
            <motion.div key="locked" {...swap} className="py-4 text-center">
              <p className="hand">All done</p>
              <p className="mt-4 font-display text-2xl font-semibold">You have already drawn.</p>
              <p className="mt-2 text-sm text-ink/70">
                {lockedName ? `${lockedName}, you` : "You"} opened it on {fmt(lockedAt)}. It can’t be shown again. If you lost it, ask HR to unlock your draw and you’ll see the same person.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </Tag>

      <div className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-1 text-sm text-paper/60">
        <span>Budget {EVENT.budget}</span>
        <span>Gift exchange on {EVENT.exchangeDate}</span>
      </div>
    </div>
  );
}