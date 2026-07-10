// Bottom tabs Nabunk: Beranda, Pocket, [QRIS center FAB], Riwayat, Profil.
// Tab bar kustom (components/tab-bar) menggantikan tab bar bawaan agar tombol
// QRIS di tengah bisa menonjol. Kartu bukan tab lagi — jadi layar push
// (dibuka dari Beranda "Kartu Saya" & menu Profil), persis alur desain.
import { Tabs } from "expo-router";
import { NabunkTabBar } from "../../components/tab-bar";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <NabunkTabBar {...props} />}
    >
      <Tabs.Screen name="index" options={{ title: "Beranda" }} />
      <Tabs.Screen name="pocket" options={{ title: "Pocket" }} />
      <Tabs.Screen name="riwayat" options={{ title: "Riwayat" }} />
      <Tabs.Screen name="profile" options={{ title: "Profil" }} />
    </Tabs>
  );
}
