"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getUser, initials, isAuthed, logout, SessionUser } from "@/lib/auth";
import { brand } from "@/lib/brand";
import { fetchNotifications, markNotificationsRead, NotificationItem } from "@/lib/notifications";
import { openNotificationStream } from "@/lib/sse";
import { Icon } from "@/components/atoms";
import { Field } from "@/components/molecules";
import { Dropdown, Modal } from "@/components/organisms";

type NavKey =
  | "dashboard"
  | "pocket"
  | "transfer"
  | "qris"
  | "tagihan"
  | "split"
  | "kartu"
  | "insights"
  | "deposito"
  | "transactions"
  | "profile";

type NavItem = { key: NavKey; href: string; label: string; icon: string };

// Dua grup sidebar sesuai design Nabunk: MENU = transaksi harian,
// KELOLA = kartu/analitik/simpanan/riwayat.
const NAV_MAIN: NavItem[] = [
  { key: "dashboard", href: "/dashboard", label: "Beranda", icon: "grid_view" },
  { key: "pocket", href: "/pocket", label: "Pocket", icon: "savings" },
  { key: "transfer", href: "/transfer", label: "Transfer", icon: "swap_horiz" },
  { key: "qris", href: "/qris", label: "Scan QRIS", icon: "qr_code_scanner" },
  { key: "tagihan", href: "/tagihan", label: "Bayar Tagihan", icon: "receipt_long" },
  { key: "split", href: "/split", label: "Split Bill", icon: "group" },
];
const NAV_MANAGE: NavItem[] = [
  { key: "kartu", href: "/kartu", label: "Kartu", icon: "credit_card" },
  { key: "insights", href: "/insights", label: "Insights", icon: "donut_small" },
  { key: "deposito", href: "/deposito", label: "Deposito", icon: "trending_up" },
  { key: "transactions", href: "/transactions", label: "Mutasi", icon: "list_alt" },
];

// Ikon per kategori notifikasi (konsisten dgn enum BE NotificationCategory).
function notifIcon(c: string): string {
  switch (c) {
    case "TRANSFER_IN":
      return "south_west";
    case "TRANSFER_OUT":
      return "north_east";
    case "ACCOUNT":
      return "credit_card";
    case "SECURITY":
      return "shield_person";
    case "WELCOME":
      return "waving_hand";
    default:
      return "notifications";
  }
}
function notifIconClass(c: string): string {
  switch (c) {
    case "TRANSFER_IN":
      return "notif-ic-in";
    case "TRANSFER_OUT":
      return "notif-ic-out";
    case "ACCOUNT":
      return "notif-ic-acct";
    case "SECURITY":
      return "notif-ic-sec";
    case "WELCOME":
      return "notif-ic-hello";
    default:
      return "notif-ic-hello";
  }
}

// Waktu relatif singkat utk daftar notifikasi ("baru saja", "5 mnt", "Kemarin").
function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = 60000,
    hr = 3600000,
    day = 86400000;
  if (diff < min) return "Baru saja";
  if (diff < hr) return `${Math.floor(diff / min)} mnt lalu`;
  if (diff < day) return `${Math.floor(diff / hr)} jam lalu`;
  const days = Math.floor(diff / day);
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export default function AppShell({
  active,
  title,
  sub,
  children,
}: {
  active?: NavKey;
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [ready, setReady] = useState(false);

  // --- Notifikasi (real-time via SSE) ---
  const [notifs, setNotifs] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  // --- Kontak modal (FE-only) ---
  const [contactOpen, setContactOpen] = useState(false);
  const [cSubject, setCSubject] = useState("");
  const [cMessage, setCMessage] = useState("");
  const [cSent, setCSent] = useState(false);

  useEffect(() => {
    if (!isAuthed()) {
      router.replace("/login");
      return;
    }
    setUser(getUser());
    setReady(true);
  }, [router]);

  // Subscribe SSE hanya setelah auth siap. onOpen = reconcile (re-fetch) supaya event
  // yang lewat selama disconnect tetap ketahuan — SSE best-effort, "at-least-once".
  useEffect(() => {
    if (!ready) return;
    fetchNotifications()
      .then((r) => {
        setNotifs(r.items);
        setUnread(r.unreadCount);
      })
      .catch(() => {});
    const stop = openNotificationStream<NotificationItem>({
      onEvent: (n) => {
        setNotifs((prev) => [n, ...prev].slice(0, 30));
        setUnread((u) => u + 1);
      },
      onOpen: () => {
        fetchNotifications()
          .then((r) => {
            setNotifs(r.items);
            setUnread(r.unreadCount);
          })
          .catch(() => {});
      },
    });
    return stop;
  }, [ready]);

  function onLogout() {
    logout();
    router.replace("/login");
  }

  async function markRead() {
    // Optimistic dulu (UI responsif), lalu POST best-effort; reconcile berikutnya akan koreksi.
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try {
      await markNotificationsRead();
    } catch {
      /* abaikan */
    }
  }

  function sendContact() {
    // FE-only: tidak ada endpoint BE. Simulasi sukses + reset form.
    setCSubject("");
    setCMessage("");
    setCSent(true);
  }

  if (!ready) {
    return (
      <div className="app-loader">
        <div className="app-loader-brand fade-up">
          <span className="brand-mark app-loader-mark">{brand.name[0].toLowerCase()}</span>
          <div style={{ textAlign: "left" }}>
            <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-.4px" }}>
              {brand.name}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{brand.tagline}</div>
          </div>
        </div>
        <div className="app-loader-dots" aria-label="Memuat" role="status">
          <span className="ld-dot" style={{ animationDelay: "0ms" }} />
          <span className="ld-dot" style={{ animationDelay: "160ms" }} />
          <span className="ld-dot" style={{ animationDelay: "320ms" }} />
          <span className="faint" style={{ marginLeft: 8 }}>
            Memuat…
          </span>
        </div>
      </div>
    );
  }

  const firstName = user?.fullName?.split(" ")[0] ?? "";

  const NavButton = ({ n }: { n: NavItem }) => (
    <button
      className={`nav-item ${active === n.key ? "nav-item-active" : ""}`}
      onClick={() => router.push(n.href)}
    >
      <Icon name={n.icon} />
      <span style={{ flex: 1, textAlign: "left" }}>{n.label}</span>
    </button>
  );

  return (
    <div className="app-layout">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand" style={{ padding: "6px 8px 20px" }}>
          <span className="brand-mark">{brand.name[0].toLowerCase()}</span>
          <span>{brand.name}</span>
        </div>

        <div style={{ flex: 1, overflowY: "auto", margin: "0 -4px", padding: "0 4px" }}>
          <div className="nav-section">MENU</div>
          <nav style={{ display: "grid", gap: 4 }}>
            {NAV_MAIN.map((n) => (
              <NavButton key={n.key} n={n} />
            ))}
          </nav>
          <div className="nav-section" style={{ paddingTop: 16 }}>
            KELOLA
          </div>
          <nav style={{ display: "grid", gap: 4 }}>
            {NAV_MANAGE.map((n) => (
              <NavButton key={n.key} n={n} />
            ))}
          </nav>
        </div>

        <div className="sidebar-help" style={{ marginTop: 14 }}>
          <div
            style={{
              position: "absolute",
              right: -30,
              top: -30,
              width: 100,
              height: 100,
              borderRadius: "50%",
              background: "rgba(255,255,255,.1)",
            }}
          />
          <Icon
            name="support_agent"
            size={22}
            style={{ background: "rgba(255,255,255,.22)", padding: 7, borderRadius: 10 }}
          />
          <div style={{ fontWeight: 700, fontSize: 14, margin: "10px 0 3px" }}>Butuh bantuan?</div>
          <div
            style={{
              fontSize: 12.5,
              color: "rgba(255,255,255,.85)",
              lineHeight: 1.4,
              marginBottom: 11,
            }}
          >{`${brand.name} Care 24/7 siap bantu kamu.`}</div>
          <button
            style={{
              width: "100%",
              height: 34,
              border: "none",
              borderRadius: 9,
              background: "#fff",
              color: "var(--primary-dark)",
              fontWeight: 700,
              fontSize: 13,
              cursor: "pointer",
            }}
            onClick={() => {
              setCSent(false);
              setContactOpen(true);
            }}
          >
            Chat kami
          </button>
        </div>

        {/* Logout di paling bawah sidebar (permintaan) */}
        <button
          className="nav-item"
          onClick={onLogout}
          style={{ marginTop: 10, color: "#b23b2e", fontWeight: 600 }}
        >
          <Icon name="logout" />
          <span style={{ flex: 1, textAlign: "left" }}>Keluar</span>
        </button>
      </aside>

      {/* MAIN */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        <header className="topbar">
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 19, fontWeight: 800, letterSpacing: "-.4px" }}>{title}</div>
            {sub && <div style={{ fontSize: 13, color: "var(--muted)" }}>{sub}</div>}
          </div>
          <div className="spacer" />

          {/* Bell notifikasi — popover live via SSE */}
          <Dropdown
            align="right"
            panelWidth={380}
            button={() => (
              <button className="icon-btn" aria-label="notifikasi" style={{ position: "relative" }}>
                <Icon name="notifications" size={22} color="var(--muted-2)" />
                {unread > 0 && <span className="bell-badge">{unread > 9 ? "9+" : unread}</span>}
              </button>
            )}
          >
            {() => (
              <div>
                <div
                  className="between"
                  style={{
                    padding: "4px 8px 10px",
                    borderBottom: "1px solid var(--line)",
                    marginBottom: 6,
                  }}
                >
                  <h3 style={{ fontSize: 15 }}>Notifikasi</h3>
                  {unread > 0 && (
                    <button className="btn btn-ghost btn-sm" onClick={markRead}>
                      Tandai dibaca
                    </button>
                  )}
                </div>
                {notifs.length === 0 ? (
                  <div className="empty" style={{ padding: "26px 12px" }}>
                    <Icon name="notifications_off" size={30} color="var(--muted)" />
                    <p className="muted" style={{ margin: 0 }}>
                      Belum ada notifikasi
                    </p>
                  </div>
                ) : (
                  <div
                    className="stagger"
                    style={{ maxHeight: 380, overflowY: "auto", padding: "0 2px" }}
                  >
                    {notifs.map((n) => (
                      <div key={n.id} className={`notif-item ${!n.read ? "notif-unread" : ""}`}>
                        <span className={`notif-ic ${notifIconClass(n.category)}`}>
                          <Icon name={notifIcon(n.category)} size={20} />
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="notif-title">{n.title}</div>
                          {n.body && (
                            <div className="notif-body" style={{ whiteSpace: "normal" }}>
                              {n.body}
                            </div>
                          )}
                          <div className="notif-time">{relTime(n.createdAt)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Dropdown>

          {/* User pill — langsung ke halaman Profil (bukan dropdown, permintaan) */}
          <button
            className="user-pill"
            aria-label="profil saya"
            onClick={() => router.push("/profile")}
          >
            <div className="avatar-sq">{initials(user?.fullName)}</div>
            <div style={{ lineHeight: 1.25, textAlign: "left" }} className="hide-mobile">
              <div style={{ fontSize: 14, fontWeight: 700 }}>{firstName}</div>
              <div style={{ fontSize: 12, color: "var(--muted)" }}>Personal</div>
            </div>
          </button>
        </header>

        <main className="main-scroll">{children}</main>
      </div>

      {/* ===== Modal: Hubungi kami (FE-only) ===== */}
      <Modal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title={`${brand.name} Care 24/7`}
        width={440}
        footer={
          cSent ? (
            <button className="btn btn-sm" onClick={() => setContactOpen(false)}>
              Selesai
            </button>
          ) : (
            <button
              className="btn btn-sm"
              onClick={sendContact}
              disabled={!cSubject.trim() || !cMessage.trim()}
            >
              <Icon name="send" size={18} /> Kirim pesan
            </button>
          )
        }
      >
        {cSent ? (
          <div className="empty" style={{ padding: "16px 8px" }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: "50%",
                background: "var(--primary-soft)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                margin: "0 auto 12px",
              }}
            >
              <Icon name="check_circle" size={36} color="var(--primary)" />
            </div>
            <h3>Pesan terkirim</h3>
            <p className="muted" style={{ margin: 0 }}>
              Terima kasih telah menghubungi kami. Tim {brand.name} akan merespons via email/telepon
              terdaftar segera.
            </p>
          </div>
        ) : (
          <div className="stack">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                {
                  icon: "call",
                  label: "Telepon",
                  value: "150020",
                  bg: "var(--primary-soft)",
                  color: "var(--primary)",
                },
                {
                  icon: "mail",
                  label: "Email",
                  value: brand.supportEmail,
                  bg: "#e7eefb",
                  color: "#2b5bd7",
                },
                {
                  icon: "chat",
                  label: "WhatsApp",
                  value: "+62 811 2000 300",
                  bg: "#e7f6ee",
                  color: "#0e8a44",
                },
                {
                  icon: "forum",
                  label: "Live chat (Senin–Jumat)",
                  value: "08.00–17.00 WIB",
                  bg: "#fbf2e3",
                  color: "var(--amber)",
                },
              ].map((c) => (
                <div
                  key={c.label}
                  style={{
                    display: "flex",
                    gap: 10,
                    alignItems: "center",
                    padding: "12px",
                    borderRadius: 13,
                    background: "var(--surface-soft)",
                  }}
                >
                  <span
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      background: c.bg,
                      color: c.color,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "none",
                    }}
                  >
                    <Icon name={c.icon} size={20} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="faint">{c.label}</div>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 700,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {c.value}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <Field label="Subjek">
              <input
                className="input"
                value={cSubject}
                onChange={(e) => setCSubject(e.target.value)}
                maxLength={120}
                placeholder="Ringkas pertanyaan Anda"
              />
            </Field>
            <Field label="Pesan">
              <textarea
                className="input"
                style={{ height: 100, paddingTop: 12, resize: "vertical" }}
                value={cMessage}
                onChange={(e) => setCMessage(e.target.value)}
                maxLength={1000}
                placeholder="Tuliskan pesan Anda…"
              />
            </Field>
            <div className="faint">
              Pesan dikirim dari akun <b>{user?.email}</b>.
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
