import type { Metadata } from "next";
import { brand } from "@/lib/brand";
// Allow side-effect CSS import when no type declarations are present
// @ts-ignore
import "./globals.css";

export const metadata: Metadata = {
  title: `${brand.name} — ${brand.tagline}`,
  description: `${brand.name}: perbankan digital yang aman, cepat, dan transparan.`,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
