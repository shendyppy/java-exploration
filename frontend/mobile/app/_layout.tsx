// Root layout Nabunk. Bungkus app dengan SafeAreaProvider + SessionProvider,
// jaga native splash tetap tampil sampai sesi selesai di-restore, lalu jalankan
// auth-gate: belum login → /login, sudah login tapi di halaman auth → dashboard.
import { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import * as SplashScreen from "expo-splash-screen";
import { SessionProvider, useSession } from "../lib/session";
import { NotificationsProvider } from "../lib/notifications";
import { colors } from "../lib/theme";
import { Loader } from "../components/ui";

SplashScreen.preventAutoHideAsync().catch(() => {});

// Route group / screen paling atas yang dianggap "halaman auth".
const AUTH_ROUTES = new Set(["login", "register"]);

function RootNavigator() {
  const { token, loading } = useSession();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    SplashScreen.hideAsync().catch(() => {});
    const top = segments[0] ?? "";
    const inAuth = AUTH_ROUTES.has(top);
    if (!token && !inAuth) {
      router.replace("/login");
    } else if (token && inAuth) {
      router.replace("/");
    }
  }, [token, loading, segments, router]);

  if (loading) {
    return <Loader label="Memuat…" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.bg },
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="login" />
      <Stack.Screen name="register" />
      <Stack.Screen name="transfer" options={{ presentation: "card" }} />
      <Stack.Screen name="transactions" />
      <Stack.Screen name="deposito" />
      <Stack.Screen name="qris" />
      <Stack.Screen name="tagihan" />
      <Stack.Screen name="split" />
      <Stack.Screen name="insights" />
      <Stack.Screen name="notifications" />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider>
        <NotificationsProvider>
          <RootNavigator />
        </NotificationsProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
