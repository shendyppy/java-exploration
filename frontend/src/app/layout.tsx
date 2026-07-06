import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SMBC Digital Banking",
  description: "Perbankan digital yang aman, cepat, dan transparan.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
