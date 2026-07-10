"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isAuthed } from "@/lib/auth";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    router.replace(isAuthed() ? "/dashboard" : "/login");
  }, [router]);
  return (
    <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
      <span className="muted">Memuat…</span>
    </div>
  );
}
