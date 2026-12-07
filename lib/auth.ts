import crypto from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "ss_admin";
const MAX_AGE = 8 * 60 * 60; // 8 hours

function env(name: "ADMIN_PASSWORD" | "SESSION_SECRET", devFallback: string) {
  const v = process.env[name];
  if (v) return v;
  if (process.env.NODE_ENV === "production") throw new Error(`${name} is not set`);
  return devFallback; // local development only
}

const sign = (value: string) =>
  crypto.createHmac("sha256", env("SESSION_SECRET", "dev-secret")).update(value).digest("hex");

function safeEqual(a: string, b: string) {
  const x = crypto.createHash("sha256").update(a).digest();
  const y = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(x, y);
}

export const checkAdminPassword = (p: string) => safeEqual(p, env("ADMIN_PASSWORD", "admin123"));

export async function createAdminSession() {
  const exp = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp)}`, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function clearAdminSession() {
  (await cookies()).delete(COOKIE);
}

export async function isAdmin() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !safeEqual(sig, sign(exp))) return false;
  return Number(exp) > Date.now();
}
