"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatMoney } from "@/lib/money";
import AppShell from "@/components/templates/app-shell";
import { Card, Icon, Skeleton, Spinner } from "@/components/atoms";
import { EmptyState } from "@/components/molecules";

type CardT = {
  id: number;
  maskedNumber: string;
  network: string;
  cardType: string;
  productName: string;
  holderName: string;
  expiry: string;
  status: string;
  dailyLimit?: string | null; // limit transaksi harian (dari BE)
  dailySpent?: string | null; // total TRANSFER_OUT hari ini (dari BE)
  currency?: string | null;
};
type Reveal = { number: string; cvv: string };

const TOGGLES: { k: string; label: string; sub: string; icon: string }[] = [
  {
    k: "online",
    label: "Transaksi online",
    sub: "E-commerce & langganan",
    icon: "shopping_cart",
  },
  {
    k: "intl",
    label: "Transaksi luar negeri",
    sub: "Pembayaran internasional",
    icon: "public",
  },
  {
    k: "notif",
    label: "Notifikasi tiap transaksi",
    sub: "Push notification real-time",
    icon: "notifications_active",
  },
];

function rpShort(n: number): string {
  if (n >= 1e9) return `Rp ${(n / 1e9).toFixed(1).replace(".", ",")} M`;
  if (n >= 1e6) return `Rp ${(n / 1e6).toFixed(0)} jt`;
  return `Rp ${Math.round(n / 1e3)} rb`;
}

export default function KartuPage() {
  const [card, setCard] = useState<CardT | null | undefined>(undefined);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const [revealing, setRevealing] = useState(false);
  const [freezing, setFreezing] = useState(false);
  // Limit transaksi harian: nilai kepercayaan = card.dailyLimit (server). Slider
  // menggerakkan `limit` (lokal), commit ke BE saat dilepas (onMouseUp/dll).
  const [limit, setLimit] = useState(10000000);
  const [savingLimit, setSavingLimit] = useState(false);
  const [limitSaved, setLimitSaved] = useState(false);
  const [limitErr, setLimitErr] = useState<string | null>(null);
  // Toggles berikut masih lokal-sesi (tak ada endpoint), ditandai jelas.
  const [sw, setSw] = useState<Record<string, boolean>>({
    online: true,
    intl: false,
    notif: true,
  });

  useEffect(() => {
    api<CardT[]>("GET", "/api/cards/me")
      .then((cs) => setCard(cs[0] ?? null))
      .catch(() => setCard(null));
  }, []);

  // Sinkronkan slider dengan limit dari server begitu kartu dimuat.
  useEffect(() => {
    if (card && card.dailyLimit) {
      setLimit(Number(card.dailyLimit));
    }
  }, [card?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function saveLimit() {
    if (!card || !card.dailyLimit) return;
    if (Number(card.dailyLimit) === limit) return; // tak berubah
    setSavingLimit(true);
    setLimitErr(null);
    try {
      const updated = await api<CardT>("PATCH", `/api/cards/${card.id}/limit`, {
        dailyLimit: limit,
      });
      setCard(updated);
      setLimitSaved(true);
      setTimeout(() => setLimitSaved(false), 1600);
    } catch (e: any) {
      setLimitErr(e.message);
      // Kembalikan slider ke nilai server.
      setLimit(Number(card.dailyLimit));
    } finally {
      setSavingLimit(false);
    }
  }

  const frozen = card?.status === "BLOCKED";

  async function toggleReveal() {
    if (!card) return;
    if (reveal) {
      setReveal(null);
      return;
    }
    setRevealing(true);
    try {
      setReveal(await api<Reveal>("GET", `/api/cards/${card.id}/reveal`));
    } catch {
      /* abaikan */
    } finally {
      setRevealing(false);
    }
  }

  async function toggleFreeze() {
    if (!card) return;
    setFreezing(true);
    try {
      const updated = await api<CardT>("PATCH", `/api/cards/${card.id}/status`, {
        blocked: !frozen,
      });
      setCard(updated);
    } catch {
      /* abaikan */
    } finally {
      setFreezing(false);
    }
  }

  return (
    <AppShell active="kartu" title="Kartu Saya" sub="Kelola kartu virtual & fisik">
      <div style={{ maxWidth: 940, margin: "0 auto" }} className="fade-up">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 24,
            alignItems: "start",
          }}
          className="dash-cols"
        >
          {/* Kartu visual */}
          <div>
            {card === undefined ? (
              <Skeleton h={220} style={{ borderRadius: 20 }} />
            ) : card === null ? (
              <Card
                style={{
                  display: "grid",
                  placeItems: "center",
                  minHeight: 220,
                }}
              >
                <EmptyState
                  icon="credit_card"
                  title="Belum ada kartu"
                  desc="Kartu debit virtual akan tampil di sini."
                />
              </Card>
            ) : (
              <>
                <div
                  style={{
                    background: "linear-gradient(120deg,#2a1b10 0%,#7c2d12 100%)",
                    borderRadius: 20,
                    padding: "24px 26px",
                    color: "#fff",
                    position: "relative",
                    overflow: "hidden",
                    boxShadow: "0 16px 34px -14px rgba(124,45,18,.55)",
                    aspectRatio: "1.62",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    filter: frozen ? "saturate(.4)" : undefined,
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      right: -40,
                      top: -40,
                      width: 160,
                      height: 160,
                      borderRadius: "50%",
                      background: "radial-gradient(circle,#f97316,transparent 70%)",
                      opacity: 0.45,
                    }}
                  />
                  <div
                    className="between"
                    style={{
                      alignItems: "start",
                      position: "relative",
                      zIndex: 2,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,.6)" }}>
                        Kartu {card.cardType === "DEBIT" ? "Debit Virtual" : card.cardType}
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 16 }}>{card.productName}</div>
                    </div>
                    <div
                      style={{
                        fontWeight: 800,
                        fontStyle: "italic",
                        fontSize: 16,
                      }}
                    >
                      {card.network}
                    </div>
                  </div>
                  <div
                    style={{
                      width: 46,
                      height: 35,
                      borderRadius: 7,
                      background: "linear-gradient(135deg,#e9c15a,#b8862e)",
                      position: "relative",
                      zIndex: 2,
                    }}
                  />
                  <div
                    className="tnum"
                    style={{
                      fontSize: 21,
                      letterSpacing: 2.5,
                      fontWeight: 600,
                      position: "relative",
                      zIndex: 2,
                    }}
                  >
                    {reveal ? reveal.number : card.maskedNumber}
                  </div>
                  <div className="between" style={{ position: "relative", zIndex: 2 }}>
                    <div>
                      <div style={{ fontSize: 10, color: "rgba(255,255,255,.55)" }}>PEMEGANG</div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{card.holderName}</div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: "rgba(255,255,255,.55)" }}>BERLAKU</div>
                      <div className="tnum" style={{ fontSize: 13, fontWeight: 600 }}>
                        {card.expiry}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: 10, color: "rgba(255,255,255,.55)" }}>CVV</div>
                      <div className="tnum" style={{ fontSize: 13, fontWeight: 600 }}>
                        {reveal ? reveal.cvv : "•••"}
                      </div>
                    </div>
                  </div>
                  {frozen && (
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        background: "rgba(18,16,13,.55)",
                        backdropFilter: "blur(3px)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexDirection: "column",
                        gap: 8,
                        zIndex: 3,
                        borderRadius: 20,
                      }}
                    >
                      <Icon name="ac_unit" size={38} color="#fff" />
                      <div
                        style={{
                          fontWeight: 800,
                          fontSize: 15,
                          letterSpacing: 2,
                          color: "#fff",
                        }}
                      >
                        KARTU DIBEKUKAN
                      </div>
                    </div>
                  )}
                </div>
                <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ flex: 1 }}
                    onClick={toggleReveal}
                    disabled={revealing}
                  >
                    {revealing ? (
                      <Spinner />
                    ) : (
                      <Icon name={reveal ? "visibility_off" : "visibility"} size={19} />
                    )}{" "}
                    {reveal ? "Sembunyikan" : "Lihat nomor"}
                  </button>
                  <button
                    className="btn btn-sm"
                    style={{
                      flex: 1,
                      background: frozen ? "var(--primary)" : "var(--primary-soft)",
                      color: frozen ? "#fff" : "var(--primary-dark)",
                      border: `1.5px solid ${frozen ? "var(--primary)" : "var(--primary-soft-border)"}`,
                    }}
                    onClick={toggleFreeze}
                    disabled={freezing}
                  >
                    {freezing ? <Spinner /> : <Icon name="ac_unit" size={19} />}{" "}
                    {frozen ? "Aktifkan" : "Bekukan"}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Pengaturan (lokal) */}
          <Card className="card-pad-lg">
            <h3 style={{ fontSize: 16, marginBottom: 18 }}>Pengaturan kartu</h3>
            <div style={{ marginBottom: 24 }}>
              <div className="between" style={{ marginBottom: 10 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700 }}>Limit transaksi harian</div>
                <div
                  className="tnum"
                  style={{
                    fontSize: 14,
                    fontWeight: 800,
                    color: "var(--primary-hover)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {savingLimit ? (
                    <Spinner />
                  ) : limitSaved ? (
                    <Icon name="check_circle" size={16} color="var(--success)" />
                  ) : null}
                  {rpShort(limit)}
                </div>
              </div>
              <input
                type="range"
                min={1000000}
                max={50000000}
                step={1000000}
                value={limit}
                onChange={(e) => setLimit(parseInt(e.target.value, 10))}
                onMouseUp={saveLimit}
                onTouchEnd={saveLimit}
                onKeyUp={saveLimit}
                disabled={savingLimit}
                style={{ width: "100%" }}
              />
              <div
                className="between"
                style={{ fontSize: 11.5, color: "var(--faint)", marginTop: 6 }}
              >
                <span>Rp 1 jt</span>
                <span>Rp 50 jt</span>
              </div>
              {/* Progres pemakaian hari ini — bukti limit terekam & diterapkan. */}
              {card?.dailySpent != null && (
                <>
                  <div
                    style={{
                      height: 8,
                      background: "var(--surface-soft)",
                      borderRadius: 100,
                      overflow: "hidden",
                      marginTop: 14,
                    }}
                  >
                    <div
                      style={{
                        height: "100%",
                        borderRadius: 100,
                        background:
                          Number(card.dailySpent) >= limit
                            ? "var(--danger, #dc2626)"
                            : "linear-gradient(90deg,#fb923c,#ea580c)",
                        width: `${Math.min(100, (Number(card.dailySpent) / limit) * 100)}%`,
                        transition: "width .3s ease",
                      }}
                    />
                  </div>
                  <div className="between tnum" style={{ fontSize: 11.5, marginTop: 6 }}>
                    <span className="faint">
                      Terpakai {formatMoney(card.dailySpent, card.currency || "IDR")} hari ini
                    </span>
                    <span className="faint">
                      Sisa{" "}
                      {formatMoney(
                        Math.max(0, limit - Number(card.dailySpent)),
                        card.currency || "IDR",
                      )}
                    </span>
                  </div>
                  {limitErr && (
                    <div className="alert alert-error" style={{ marginTop: 10, fontSize: 12.5 }}>
                      <Icon name="error" size={18} />
                      <span>{limitErr}</span>
                    </div>
                  )}
                </>
              )}
            </div>
            {TOGGLES.map((t) => {
              const on = sw[t.k];
              return (
                <div
                  key={t.k}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 13,
                    padding: "13px 0",
                    borderBottom: "1px solid var(--line)",
                  }}
                >
                  <span
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 11,
                      background: "var(--surface-soft)",
                      color: "var(--primary-hover)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flex: "none",
                    }}
                  >
                    <Icon name={t.icon} size={21} />
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{t.label}</div>
                    <div style={{ fontSize: 12, color: "var(--muted)" }}>{t.sub}</div>
                  </div>
                  <button
                    aria-label={t.label}
                    onClick={() => setSw((s) => ({ ...s, [t.k]: !s[t.k] }))}
                    style={{
                      width: 46,
                      height: 26,
                      borderRadius: 100,
                      border: "none",
                      cursor: "pointer",
                      background: on ? "var(--primary)" : "#e0d3c0",
                      position: "relative",
                      transition: "background .2s",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        top: 3,
                        left: on ? 23 : 3,
                        width: 20,
                        height: 20,
                        borderRadius: "50%",
                        background: "#fff",
                        transition: "left .2s",
                        boxShadow: "0 1px 3px rgba(0,0,0,.2)",
                      }}
                    />
                  </button>
                </div>
              );
            })}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: "var(--surface-soft)",
                borderRadius: 13,
                padding: "13px 16px",
                marginTop: 18,
              }}
            >
              <Icon name="info" size={20} color="var(--primary-hover)" />
              <div className="faint" style={{ lineHeight: 1.5 }}>
                Nomor kartu di-generate saat ditampilkan & tidak disimpan. Limit harian tersimpan ke
                server & memblokir semua transaksi keluar yang melebihinya. Preferensi toggle di
                bawah masih lokal di demo ini.
              </div>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
