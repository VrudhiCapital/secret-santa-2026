import type { Metadata } from "next";
import AdminPanel from "@/components/AdminPanel";

export const metadata: Metadata = { title: "HR control room – Secret Santa" };

export default function AdminPage() {
  return (
    <main className="min-h-screen">
      <AdminPanel />
    </main>
  );
}
