import { AuthScreen } from "@/components/templates/auth-screen";

/* Halaman masuk. Hanya merender AuthScreen mode "login"; hero & panel form ada
   di AuthScreen (dipakai bersama /register agar transisi login↔register tetap di
   layar yang sama). */
export default function LoginPage() {
  return <AuthScreen initialMode="login" />;
}
