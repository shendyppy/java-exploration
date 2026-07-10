import { AuthScreen } from "@/components/templates/auth-screen";

/* Halaman buka rekening. Render AuthScreen mode "register"; berbagi layar yang
   sama dengan /login (hanya panel kanan yang berbeda). */
export default function RegisterPage() {
  return <AuthScreen initialMode="register" />;
}
