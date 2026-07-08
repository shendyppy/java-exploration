"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getUser, initials, isAuthed, logout, saveSession, SessionUser } from "@/lib/auth";
import { api } from "@/lib/api";
import { brand } from "@/lib/brand";
import { fetchNotifications, markNotificationsRead, NotificationItem } from "@/lib/notifications";
import { openNotificationStream } from "@/lib/sse";
import { Icon, Spinner } from "@/components/atoms";
import { Alert, Field } from "@/components/molecules";
import { Dropdown, Modal } from "@/components/organisms";

type NavKey = "dashboard" | "transfer" | "transactions";

const NAV: { key: NavKey; href: string; label: string; icon: string }[] = [
  { key: "dashboard", href: "/dashboard", label: "Beranda", icon: "space_dashboard" },
  { key: "transfer", href: "/transfer", label: "Transfer", icon: "sync_alt" },
  { key: "transactions", href: "/transactions", label: "Mutasi", icon: "receipt_long" },
];

// Ikon per kategori notifikasi (konsisten dgn enum BE NotificationCategory).
function notifIcon(c: string): string {
  switch (c) {
    case "TRANSFER_IN": return "south_west";
    case "TRANSFER_OUT": return "north_east";
    case "ACCOUNT": return "credit_card";
    case "SECURITY": return "shield_person";
    case "WELCOME": return "waving_hand";
    default: return "notifications";
  }
}
function notifIconClass(c: string): string {
  switch (c) {
    case "TRANSFER_IN": return "notif-ic-in";
    case "TRANSFER_OUT": return "notif-ic-out";
    case "ACCOUNT": return "notif-ic-acct";
    case "SECURITY": return "notif-ic-sec";
    case "WELCOME": return "notif-ic-hello";
    default: return "notif-ic-hello";
  }
}

// Waktu relatif singkat utk daftar notifikasi ("baru saja", "5 mnt", "Kemarin").
function relTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = 60000, hr = 3600000, day = 86400000;
  if (diff < min) return "Baru saja";
  if (diff < hr) return `${Math.floor(diff / min)} mnt lalu`;
  if (diff < day) return `${Math.floor(diff / hr)} jam lalu`;
  const days = Math.floor(diff / day);
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;
  return new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
}

export default function AppShell({ active, title, sub, children }: {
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

  // --- Profil modal (view + edit) ---
  const [profileOpen, setProfileOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [pfName, setPfName] = useState("");
  const [pfEmail, setPfEmail] = useState("");
  const [pfPhone, setPfPhone] = useState("");
  const [pfSaving, setPfSaving] = useState(false);
  const [pfErr, setPfErr] = useState<string | null>(null);

  // --- Kontak modal (FE-only) ---
  const [contactOpen, setContactOpen] = useState(false);
  const [cSubject, setCSubject] = useState("");
  const [cMessage, setCMessage] = useState("");
  const [cSent, setCSent] = useState(false);

  useEffect(() => {
    if (!isAuthed()) { router.replace("/login"); return; }
    setUser(getUser());
    setReady(true);
  }, [router]);

  // Subscribe SSE hanya setelah auth siap. onOpen = reconcile (re-fetch) supaya event
  // yang lewat selama disconnect tetap ketahuan — SSE best-effort, "at-least-once".
  useEffect(() => {
    if (!ready) return;
    fetchNotifications().then((r) => { setNotifs(r.items); setUnread(r.unreadCount); }).catch(() => {});
    const stop = openNotificationStream<NotificationItem>({
      onEvent: (n) => {
        setNotifs((prev) => [n, ...prev].slice(0, 30));
        setUnread((u) => u + 1);
      },
      onOpen: () => {
        fetchNotifications().then((r) => { setNotifs(r.items); setUnread(r.unreadCount); }).catch(() => {});
      },
    });
    return stop;
  }, [ready]);

  function onLogout() { logout(); router.replace("/login"); }

  async function markRead() {
    // Optimistic dulu (UI responsif), lalu POST best-effort; reconcile berikutnya akan koreksi.
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    try { await markNotificationsRead(); } catch { /* abaikan */ }
  }

  function openProfile() {
    setEditing(false); setPfErr(null);
    setPfName(user?.fullName ?? "");
    setPfEmail(user?.email ?? "");
    setPfPhone(user?.phoneNumber ?? "");
    setProfileOpen(true);
  }

  async function saveProfile() {
    setPfSaving(true); setPfErr(null);
    try {
      // PUT merotate token (email claim bisa berubah) → simpan token + user baru.
      const res = await api<{ accessToken: string; refreshToken: string; user: SessionUser }>(
        "PUT", "/api/users/me",
        { fullName: pfName.trim(), email: pfEmail.trim(), phoneNumber: pfPhone.trim() },
      );
      saveSession(res.accessToken, res.user);
      setUser(res.user);
      setEditing(false);
    } catch (e: any) { setPfErr(e.message); } finally { setPfSaving(false); }
  }

  function sendContact() {
    // FE-only: tidak ada endpoint BE. Simulasi sukses + reset form.
    setCSubject(""); setCMessage(""); setCSent(true);
  }

  if (!ready) {
    return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}><span className="muted">Memuat…</span></div>;
  }

  const firstName = user?.fullName?.split(" ")[0] ?? "";

  return (
    <div className="app-layout">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand" style={{ padding: "6px 8px 24px" }}>
          <span className="brand-mark">{brand.name[0]}</span>
          <span>{brand.name} <span style={{ fontWeight: 500, color: "#8a9a92" }}>{brand.tagline}</span></span>
        </div>
        <div className="nav-section">MENU</div>
        <nav style={{ display: "grid", gap: 4 }}>
          {NAV.map((n) => (
            <button key={n.key} className={`nav-item ${active === n.key ? "nav-item-active" : ""}`} onClick={() => router.push(n.href)}>
              <Icon name={n.icon} />
              <span style={{ flex: 1, textAlign: "left" }}>{n.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-help">
          <div style={{ position: "absolute", right: -30, top: -30, width: 100, height: 100, borderRadius: "50%", background: "rgba(255,255,255,.08)" }} />
          <Icon name="support_agent" size={22} style={{ background: "rgba(255,255,255,.2)", padding: 7, borderRadius: 10 }} />
          <div style={{ fontWeight: 700, fontSize: 14, margin: "10px 0 3px" }}>Butuh bantuan?</div>
          <div style={{ fontSize: 12.5, color: "rgba(255,255,255,.8)", lineHeight: 1.4, marginBottom: 11 }}>{`Halo ${brand.name} 24/7 siap membantu.`}</div>
          <button style={{ width: "100%", height: 34, border: "none", borderRadius: 9, background: "#fff", color: "#0a6535", fontWeight: 700, fontSize: 13, cursor: "pointer" }} onClick={() => { setCSent(false); setContactOpen(true); }}>Hubungi kami</button>
        </div>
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
                <Icon name="notifications" size={22} color="#3a4a42" />
                {unread > 0 && <span className="bell-badge">{unread > 9 ? "9+" : unread}</span>}
              </button>
            )}
          >
            {() => (
              <div>
                <div className="between" style={{ padding: "4px 8px 10px", borderBottom: "1px solid var(--line)", marginBottom: 6 }}>
                  <h3 style={{ fontSize: 15 }}>Notifikasi</h3>
                  {unread > 0 && <button className="btn btn-ghost btn-sm" onClick={markRead}>Tandai dibaca</button>}
                </div>
                {notifs.length === 0 ? (
                  <div className="empty" style={{ padding: "26px 12px" }}>
                    <Icon name="notifications_off" size={30} color="var(--muted)" />
                    <p className="muted" style={{ margin: 0 }}>Belum ada notifikasi</p>
                  </div>
                ) : (
                  <div className="stagger" style={{ maxHeight: 380, overflowY: "auto", padding: "0 2px" }}>
                    {notifs.map((n) => (
                      <div key={n.id} className={`notif-item ${!n.read ? "notif-unread" : ""}`}>
                        <span className={`notif-ic ${notifIconClass(n.category)}`}><Icon name={notifIcon(n.category)} size={20} /></span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="notif-title">{n.title}</div>
                          {n.body && <div className="notif-body" style={{ whiteSpace: "normal" }}>{n.body}</div>}
                          <div className="notif-time">{relTime(n.createdAt)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Dropdown>

          {/* User menu — dropdown + profil (edit) + keluar */}
          <Dropdown
            align="right"
            panelWidth={260}
            button={({ open }) => (
              <button className="user-pill" aria-label="menu profil">
                <div className="avatar-sq">{initials(user?.fullName)}</div>
                <div style={{ lineHeight: 1.25, textAlign: "left" }} className="hide-mobile">
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{firstName}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>Personal</div>
                </div>
                <Icon name="expand_more" size={18} color="var(--muted)" className="hide-mobile" style={{ transition: "transform .15s ease", transform: open ? "rotate(180deg)" : "none" }} />
              </button>
            )}
          >
            {(close) => (
              <div>
                <div className="menu-head">
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{user?.fullName}</div>
                  <div className="faint" style={{ wordBreak: "break-all" }}>{user?.email}</div>
                </div>
                <button className="menu-item" onClick={() => { openProfile(); close(); }}>
                  <Icon name="person" /> <span style={{ flex: 1 }}>Profil saya</span>
                </button>
                <button className="menu-item" onClick={() => { close(); setCSent(false); setContactOpen(true); }}>
                  <Icon name="support_agent" /> <span style={{ flex: 1 }}>Hubungi kami</span>
                </button>
                <div className="menu-sep" />
                <button className="menu-item menu-item-danger" onClick={onLogout}>
                  <Icon name="logout" /> <span style={{ flex: 1 }}>Keluar</span>
                </button>
              </div>
            )}
          </Dropdown>
        </header>

        <main className="main-scroll">{children}</main>
      </div>

      {/* ===== Modal: Profil ===== */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Profil Saya"
        width={440}
        footer={
          editing ? (
            <>
              <button className="btn btn-outline btn-sm" onClick={() => setEditing(false)} disabled={pfSaving}>Batal</button>
              <button className="btn btn-sm" onClick={saveProfile} disabled={pfSaving}>{pfSaving ? <><Spinner /> Menyimpan</> : "Simpan perubahan"}</button>
            </>
          ) : (
            <button className="btn btn-sm" onClick={() => setEditing(true)}><Icon name="edit" size={18} /> Edit profil</button>
          )
        }
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 18 }}>
          <div className="avatar-sq" style={{ width: 56, height: 56, borderRadius: 16, fontSize: 19 }}>{initials(user?.fullName)}</div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800 }}>{user?.fullName}</div>
            <span className="badge badge-success">Personal</span>
          </div>
        </div>

        {pfErr && <div style={{ marginBottom: 14 }}><Alert>{pfErr}</Alert></div>}

        {editing ? (
          <div className="stack-sm">
            <Field label="Nama lengkap">
              <input className="input" value={pfName} onChange={(e) => setPfName(e.target.value)} />
            </Field>
            <Field label="Email">
              <input className="input" type="email" value={pfEmail} onChange={(e) => setPfEmail(e.target.value)} />
            </Field>
            <Field label="Nomor telepon" hint="Format internasional, mis. +62812xxxxxxx">
              <input className="input tnum" value={pfPhone} onChange={(e) => setPfPhone(e.target.value)} />
            </Field>
            <div className="faint" style={{ marginTop: 2 }}>Email/telepon yang berubah akan memvalidasi keunikan & merotate token login Anda.</div>
          </div>
        ) : (
          <div>
            <div className="srow"><span className="k">Nama lengkap</span><span className="v">{user?.fullName}</span></div>
            <div className="srow"><span className="k">Email</span><span className="v" style={{ wordBreak: "break-all" }}>{user?.email}</span></div>
            <div className="srow"><span className="k">Nomor telepon</span><span className="v tnum">{user?.phoneNumber || "—"}</span></div>
          </div>
        )}
      </Modal>

      {/* ===== Modal: Hubungi kami (FE-only) ===== */}
      <Modal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        title={`Halo ${brand.name} 24/7`}
        width={440}
        footer={cSent
          ? <button className="btn btn-sm" onClick={() => setContactOpen(false)}>Selesai</button>
          : <button className="btn btn-sm" onClick={sendContact} disabled={!cSubject.trim() || !cMessage.trim()}><Icon name="send" size={18} /> Kirim pesan</button>}
      >
        {cSent ? (
          <div className="empty" style={{ padding: "16px 8px" }}>
            <div style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--primary-soft)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 12px" }}>
              <Icon name="check_circle" size={36} color="var(--primary)" />
            </div>
            <h3>Pesan terkirim</h3>
            <p className="muted" style={{ margin: 0 }}>Terima kasih telah menghubungi kami. Tim {brand.name} akan merespons via email/telepon terdaftar segera.</p>
          </div>
        ) : (
          <div className="stack">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              {[
                { icon: "call", label: "Telepon", value: "150020", bg: "var(--primary-soft)", color: "var(--primary)" },
                { icon: "mail", label: "Email", value: brand.supportEmail, bg: "#e7eefb", color: "#2b5bd7" },
                { icon: "chat", label: "WhatsApp", value: "+62 811 2000 300", bg: "#e7f6ee", color: "#0e8a44" },
                { icon: "forum", label: "Live chat (Senin–Jumat)", value: "08.00–17.00 WIB", bg: "#fbf2e3", color: "var(--amber)" },
              ].map((c) => (
                <div key={c.label} style={{ display: "flex", gap: 10, alignItems: "center", padding: "12px", borderRadius: 13, background: "var(--surface-soft)" }}>
                  <span style={{ width: 38, height: 38, borderRadius: 11, background: c.bg, color: c.color, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>
                    <Icon name={c.icon} size={20} />
                  </span>
                  <div style={{ minWidth: 0 }}>
                    <div className="faint">{c.label}</div>
                    <div style={{ fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.value}</div>
                  </div>
                </div>
              ))}
            </div>
            <Field label="Subjek">
              <input className="input" value={cSubject} onChange={(e) => setCSubject(e.target.value)} maxLength={120} placeholder="Ringkas pertanyaan Anda" />
            </Field>
            <Field label="Pesan">
              <textarea className="input" style={{ height: 100, paddingTop: 12, resize: "vertical" }} value={cMessage} onChange={(e) => setCMessage(e.target.value)} maxLength={1000} placeholder="Tuliskan pesan Anda…" />
            </Field>
            <div className="faint">Pesan dikirim dari akun <b>{user?.email}</b>.</div>
          </div>
        )}
      </Modal>
    </div>
  );
}
