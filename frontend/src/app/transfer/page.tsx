"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import {
  currencyMeta,
  formatMinor,
  formatMoneyMinor,
  minorToDecimalString,
  toMinorUnits,
} from "@/lib/money";
import { initials } from "@/lib/auth";
import { accountLabel } from "@/lib/account";
import { brand } from "@/lib/brand";
import AppShell from "@/components/templates/app-shell";
import { Icon, Spinner } from "@/components/atoms";
import { Alert, DStepper, Field, Select } from "@/components/molecules";

type Account = {
  id: number;
  accountNumber: string;
  accountType: string;
  status: string;
  balance: string;
  currency: string;
  name?: string | null;
  category?: "MAIN" | "POCKET";
};
type Inquiry = {
  accountNumber: string;
  accountHolderName: string;
  currency: string;
  status: string;
};
type Txn = {
  referenceId: string;
  amount: string;
  balanceAfter: string;
  counterpartyAccount: string;
  createdAt: string;
};
// Penerima transfer terbaru dari BE (AccountService#recentRecipients).
type Recipient = { accountNumber: string; accountHolderName: string; lastTransferAt: string };

const STEPS = ["Tujuan", "Detail", "Konfirmasi", "Selesai"];
const PRESETS = [50000, 100000, 250000, 500000];

// Label waktu relatif untuk daftar penerima ("Kemarin", "3 hari lalu", dst).
function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const day = 86400000;
  if (diff < day) return "Hari ini";
  const days = Math.floor(diff / day);
  if (days === 1) return "Kemarin";
  if (days < 7) return `${days} hari lalu`;
  if (days < 30) return `${Math.floor(days / 7)} minggu lalu`;
  if (days < 365) return `${Math.floor(days / 30)} bulan lalu`;
  return `${Math.floor(days / 365)} tahun lalu`;
}

function TransferInner() {
  const router = useRouter();
  const params = useSearchParams();

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recipients, setRecipients] = useState<Recipient[] | null>(null);
  const [step, setStep] = useState(0);

  const [toAccountNumber, setToAccountNumber] = useState("");
  const [recipient, setRecipient] = useState<Inquiry | null>(null);
  const [checking, setChecking] = useState(false);
  const [rekErr, setRekErr] = useState<string | null>(null);

  const [fromAccountNumber, setFromAccountNumber] = useState(params.get("from") || "");
  const [amountRaw, setAmountRaw] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("TRANSFER");

  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<Txn | null>(null);
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api<Account[]>("GET", "/api/accounts/me")
      .then((accs) => {
        setAccounts(accs);
        if (!fromAccountNumber && accs[0]) setFromAccountNumber(accs[0].accountNumber);
      })
      .catch((e) => setErr(e.message));
    // Daftar penerima terakhir — tampil di Step 0 sebelum input manual. Best-effort:
    // bila gagal/galat, sembunyikan section (null → []).
    api<Recipient[]>("GET", "/api/accounts/me/transfer-recipients")
      .then(setRecipients)
      .catch(() => setRecipients([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fromAccount = useMemo(
    () => accounts.find((a) => a.accountNumber === fromAccountNumber),
    [accounts, fromAccountNumber],
  );
  const currency = fromAccount?.currency ?? recipient?.currency ?? "IDR";
  const { fraction } = currencyMeta(currency);

  const amountMinor = useMemo(() => toMinorUnits(amountRaw, fraction), [amountRaw, fraction]);
  const balanceMinor = useMemo(
    () => (fromAccount ? toMinorUnits(fromAccount.balance, fraction) : 0n),
    [fromAccount, fraction],
  );
  const remainingMinor = balanceMinor - amountMinor;

  function onAmountChange(v: string) {
    let c = v.replace(/[^0-9.,]/g, "").replace(/,/g, ".");
    if (fraction === 0) c = c.replace(/\./g, "");
    else {
      const d = c.indexOf(".");
      if (d !== -1)
        c =
          c.slice(0, d + 1) +
          c
            .slice(d + 1)
            .replace(/\./g, "")
            .slice(0, fraction);
    }
    setAmountRaw(c);
  }

  const sourceOptions = accounts.map((a) => ({
    value: a.accountNumber,
    label: `${accountLabel(a)} · ${a.accountNumber}`,
    sub: `Saldo ${formatMoneyMinor(toMinorUnits(a.balance, currencyMeta(a.currency).fraction), a.currency)}`,
    icon: "account_balance",
  }));

  const detailValidation = useMemo(() => {
    if (!fromAccount) return "Pilih sumber dana";
    if (fromAccount.status !== "ACTIVE") return "Sumber dana tidak aktif";
    if (fromAccountNumber === toAccountNumber) return "Sumber dana tidak boleh sama dengan tujuan";
    if (amountMinor <= 0n) return "Nominal harus lebih dari 0";
    if (remainingMinor < 0n) return "Saldo tidak mencukupi";
    return null;
  }, [fromAccount, fromAccountNumber, toAccountNumber, amountMinor, remainingMinor]);

  // `override` dipakai saat klik penerima terakhir: kita sudah tahu no rekeningnya,
  // jadi langsung verifikasi tanpa menunggu state toAccountNumber ter-update.
  async function checkRecipient(override?: string) {
    const acct = (override ?? toAccountNumber).trim();
    if (!acct) return;
    if (override) setToAccountNumber(override);
    setChecking(true);
    setRekErr(null);
    setRecipient(null);
    try {
      const res = await api<Inquiry>("GET", `/api/accounts/${acct}/inquiry`);
      setRecipient(res);
    } catch (e: any) {
      setRekErr(e.message);
    } finally {
      setChecking(false);
    }
  }

  const payload = () => ({
    fromAccountNumber,
    toAccountNumber,
    amount: minorToDecimalString(amountMinor, fraction),
    description: note || undefined,
    idempotencyKey,
    category,
  });

  async function toOtpStep() {
    if (detailValidation) return;
    setErr(null);
    setLoading(true);
    try {
      const res = await api<string | null>("POST", "/api/transfers/otp", payload());
      setDevOtp(res ?? null);
      if (res) setOtp(res);
      setStep(2);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function confirm() {
    setErr(null);
    setLoading(true);
    try {
      const res = await api<Txn>("POST", "/api/transfers", { ...payload(), otp });
      setReceipt(res);
      setStep(3);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  function resetNew() {
    setStep(0);
    setToAccountNumber("");
    setRecipient(null);
    setRekErr(null);
    setAmountRaw("");
    setNote("");
    setOtp("");
    setDevOtp(null);
    setReceipt(null);
    setErr(null);
  }

  return (
    <AppShell active="transfer" title="Transfer Dana" sub="Kirim uang instan ke rekening tujuan">
      <div style={{ maxWidth: 900, margin: "0 auto" }} className="fade-up">
        <div className="between" style={{ marginBottom: 22, flexWrap: "wrap", gap: 16 }}>
          <div />
          <DStepper steps={STEPS} current={step} />
        </div>

        <div className="card card-pad-lg" style={{ minHeight: 340 }}>
          {/* STEP 0 — REKENING TUJUAN */}
          {step === 0 && (
            <div
              className={`fade-up transfer-cols ${recipients && recipients.length > 0 ? "" : "transfer-cols-single"}`}
              style={{
                maxWidth: recipients && recipients.length > 0 ? 860 : 520,
                margin: "0 auto",
              }}
            >
              {/* KIRI — input manual. Selalu di posisi atas: tak terdorong ke bawah walau
                  daftar penerima panjang (masalah UX lama: harus scroll untuk ketik). */}
              <div>
                <h2 style={{ marginBottom: 4 }}>Rekening Tujuan</h2>
                <p
                  className="muted"
                  style={{ marginBottom: 24 }}
                >{`Masukkan nomor rekening ${brand.name} penerima, lalu verifikasi.`}</p>

                <label className="label" style={{ display: "block", marginBottom: 8 }}>
                  Nomor Rekening
                </label>
                <div style={{ display: "flex", gap: 10 }}>
                  <input
                    className="input tnum"
                    style={{ flex: 1, letterSpacing: 1 }}
                    value={toAccountNumber}
                    onChange={(e) => {
                      setToAccountNumber(e.target.value.replace(/\D/g, ""));
                      setRecipient(null);
                      setRekErr(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") checkRecipient();
                    }}
                    inputMode="numeric"
                    placeholder="Contoh: 8002222222222"
                  />
                  <button
                    className="btn btn-dark"
                    style={{ padding: "0 24px" }}
                    onClick={() => checkRecipient()}
                    disabled={checking || !toAccountNumber.trim()}
                  >
                    {checking ? <Spinner /> : "Cek"}
                  </button>
                </div>

                {rekErr && (
                  <div style={{ marginTop: 14 }}>
                    <Alert>{rekErr}</Alert>
                  </div>
                )}

                {recipient && (
                  <div className="recipient" style={{ marginTop: 16 }}>
                    <span className="avatar-round">{initials(recipient.accountHolderName)}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 15, fontWeight: 700 }}>
                        {recipient.accountHolderName}
                      </div>
                      <div style={{ fontSize: 12.5, color: "#4e6357" }}>
                        {brand.name} · {recipient.accountNumber}
                      </div>
                    </div>
                    <Icon name="verified" size={24} color="var(--primary)" />
                  </div>
                )}

                <button
                  className="btn btn-block"
                  style={{ marginTop: 26 }}
                  disabled={!recipient}
                  onClick={() => setStep(1)}
                >
                  Lanjutkan <Icon name="arrow_forward" />
                </button>
              </div>

              {/* KANAN — penerima terakhir. Panel dgn scroll internal (max-height) jadi
                  daftar panjang tak menggeser kolom kiri. */}
              {recipients && recipients.length > 0 && (
                <div className="rcp-panel">
                  <div className="between">
                    <span className="eyebrow">Terakhir ditransfer</span>
                    <span className="faint">{recipients.length} penerima</span>
                  </div>
                  <div className="rcp-scroll">
                    {recipients.map((r) => (
                      <button
                        key={r.accountNumber}
                        type="button"
                        className="rcp-item"
                        onClick={() => checkRecipient(r.accountNumber)}
                        disabled={checking}
                      >
                        <span className="avatar-round" style={{ width: 40, height: 40 }}>
                          {initials(r.accountHolderName)}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {r.accountHolderName}
                          </div>
                          <div className="faint tnum">{r.accountNumber}</div>
                        </div>
                        <span className="faint">{timeAgo(r.lastTransferAt)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 1 — DETAIL */}
          {step === 1 && (
            <div style={{ maxWidth: 520, margin: "0 auto" }} className="fade-up">
              <h2 style={{ marginBottom: 4 }}>Detail Transfer</h2>
              <p className="muted" style={{ marginBottom: 22 }}>
                Masukkan nominal dan sumber dana.
              </p>

              <div className="recipient recipient-flat" style={{ marginBottom: 22 }}>
                <span className="avatar-round">{initials(recipient?.accountHolderName)}</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 14.5, fontWeight: 700 }}>
                    {recipient?.accountHolderName}
                  </div>
                  <div className="muted">
                    {brand.name} · {recipient?.accountNumber}
                  </div>
                </div>
                <button className="btn btn-ghost btn-sm" onClick={() => setStep(0)}>
                  Ubah
                </button>
              </div>

              <label className="label" style={{ display: "block", marginBottom: 8 }}>
                Nominal Transfer
              </label>
              <div className="input-icon" style={{ marginBottom: 10 }}>
                <span className="lead-text">Rp</span>
                <input
                  className="input input-lg pad-text tnum"
                  value={amountRaw ? formatMinor(amountMinor, fraction) : ""}
                  onChange={(e) => onAmountChange(e.target.value)}
                  inputMode="numeric"
                  placeholder="0"
                />
              </div>
              <div style={{ display: "flex", gap: 8, marginBottom: 22 }}>
                {PRESETS.map((p) => (
                  <button
                    key={p}
                    className="chip"
                    style={{ flex: 1 }}
                    onClick={() => setAmountRaw(String(p))}
                  >
                    {p >= 1000 ? `${p / 1000}rb` : p}
                  </button>
                ))}
              </div>

              <Field label="Sumber Dana">
                <Select
                  value={fromAccountNumber}
                  options={sourceOptions}
                  onChange={setFromAccountNumber}
                  placeholder="Pilih rekening asal"
                />
              </Field>

              <div style={{ height: 18 }} />
              <Field label="Kategori (untuk Insights)">
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {[
                    { k: "TRANSFER", l: "Transfer" },
                    { k: "FOOD", l: "Makanan" },
                    { k: "SHOPPING", l: "Belanja" },
                    { k: "TRANSPORT", l: "Transportasi" },
                    { k: "BILLS", l: "Tagihan" },
                    { k: "ENTERTAINMENT", l: "Hiburan" },
                    { k: "OTHERS", l: "Lainnya" },
                  ].map((c) => (
                    <button
                      key={c.k}
                      type="button"
                      className={`chip ${category === c.k ? "chip-active" : ""}`}
                      onClick={() => setCategory(c.k)}
                    >
                      {c.l}
                    </button>
                  ))}
                </div>
              </Field>

              <div style={{ height: 18 }} />
              <Field label="Berita / Catatan (opsional)">
                <input
                  className="input"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={255}
                  placeholder="mis. Pembayaran invoice #204"
                />
              </Field>

              {detailValidation && amountRaw !== "" && (
                <div style={{ marginTop: 14 }}>
                  <Alert>{detailValidation}</Alert>
                </div>
              )}
              {err && (
                <div style={{ marginTop: 14 }}>
                  <Alert>{err}</Alert>
                </div>
              )}

              <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
                <button className="btn btn-outline" onClick={() => setStep(0)}>
                  <Icon name="arrow_back" /> Kembali
                </button>
                <button
                  className="btn"
                  style={{ flex: 1 }}
                  disabled={!!detailValidation || loading}
                  onClick={toOtpStep}
                >
                  {loading ? (
                    <>
                      <Spinner /> Mengirim OTP…
                    </>
                  ) : (
                    <>
                      Lanjutkan <Icon name="arrow_forward" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 — KONFIRMASI + OTP */}
          {step === 2 && (
            <div style={{ maxWidth: 520, margin: "0 auto" }} className="fade-up">
              <h2 style={{ marginBottom: 4 }}>Konfirmasi & OTP</h2>
              <p className="muted" style={{ marginBottom: 22 }}>
                Periksa rincian, lalu masukkan kode OTP.
              </p>

              <div
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 16,
                  overflow: "hidden",
                  marginBottom: 22,
                }}
              >
                <div
                  style={{
                    background: "var(--surface-soft)",
                    padding: "16px 18px",
                    textAlign: "center",
                  }}
                >
                  <div className="muted">Nominal Transfer</div>
                  <div
                    style={{ fontSize: 32, fontWeight: 800, letterSpacing: "-.8px" }}
                    className="tnum"
                  >
                    {formatMoneyMinor(amountMinor, currency)}
                  </div>
                </div>
                <div style={{ padding: "6px 18px" }}>
                  <div className="srow">
                    <span className="k">Penerima</span>
                    <span className="v">{recipient?.accountHolderName}</span>
                  </div>
                  <div className="srow">
                    <span className="k">Bank · Rekening</span>
                    <span className="v tnum">
                      {brand.name} · {toAccountNumber}
                    </span>
                  </div>
                  <div className="srow">
                    <span className="k">Sumber Dana</span>
                    <span className="v tnum">{fromAccountNumber}</span>
                  </div>
                  <div className="srow">
                    <span className="k">Berita</span>
                    <span className="v">{note || "—"}</span>
                  </div>
                  <div className="srow">
                    <span className="k">Biaya Admin</span>
                    <span className="v" style={{ color: "var(--primary)" }}>
                      Gratis
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  background: "var(--primary-soft)",
                  borderRadius: 14,
                  padding: "16px 18px",
                  textAlign: "center",
                }}
              >
                <div style={{ fontSize: 13, color: "var(--muted-2)", marginBottom: 3 }}>
                  Kode OTP dikirim ke nomor terdaftar
                </div>
                <div className="muted" style={{ marginBottom: 14 }}>
                  Masukkan 6 digit kode untuk menyelesaikan transfer
                </div>
                <input
                  className="input otp-input tnum"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="••••••"
                  autoFocus
                />
                {devOtp && (
                  <div className="faint" style={{ marginTop: 12 }}>
                    💡 Mode dev — OTP:{" "}
                    <b className="tnum" style={{ letterSpacing: 2 }}>
                      {devOtp}
                    </b>
                  </div>
                )}
              </div>

              {err && (
                <div style={{ marginTop: 14 }}>
                  <Alert>{err}</Alert>
                </div>
              )}

              <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
                <button
                  className="btn btn-outline"
                  onClick={() => {
                    setStep(1);
                    setErr(null);
                  }}
                >
                  <Icon name="arrow_back" /> Kembali
                </button>
                <button
                  className="btn"
                  style={{ flex: 1 }}
                  disabled={loading || otp.length !== 6}
                  onClick={confirm}
                >
                  {loading ? (
                    <>
                      <Spinner /> Memproses…
                    </>
                  ) : (
                    <>
                      <Icon name="lock" /> Konfirmasi Transfer
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 — SELESAI */}
          {step === 3 && receipt && (
            <div
              style={{ maxWidth: 460, margin: "0 auto", textAlign: "center" }}
              className="fade-up"
            >
              <div
                style={{
                  width: 88,
                  height: 88,
                  borderRadius: "50%",
                  background: "var(--primary-soft)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 20px",
                  animation: "pop .5s ease both",
                }}
              >
                <Icon name="check_circle" size={52} color="var(--primary)" />
              </div>
              <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-.5px" }}>
                Transfer Berhasil!
              </div>
              <div className="muted" style={{ margin: "6px 0 4px" }}>
                Dana telah dikirim ke
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 18 }}>
                {recipient?.accountHolderName}
              </div>
              <div
                style={{ fontSize: 38, fontWeight: 800, letterSpacing: "-1px", marginBottom: 22 }}
                className="tnum"
              >
                {formatMoneyMinor(toMinorUnits(receipt.amount, fraction), currency)}
              </div>

              <div
                style={{
                  border: "1px dashed #d3ded8",
                  borderRadius: 16,
                  padding: "18px 20px",
                  textAlign: "left",
                  background: "var(--surface-softer)",
                }}
              >
                <div className="srow" style={{ borderTop: "none" }}>
                  <span className="k">No. Referensi</span>
                  <span className="v tnum" style={{ fontSize: 12 }}>
                    {receipt.referenceId}
                  </span>
                </div>
                <div className="srow">
                  <span className="k">Rekening Tujuan</span>
                  <span className="v tnum">
                    {brand.name} · {receipt.counterpartyAccount}
                  </span>
                </div>
                <div className="srow">
                  <span className="k">Saldo Akhir</span>
                  <span className="v tnum">
                    {formatMoneyMinor(toMinorUnits(receipt.balanceAfter, fraction), currency)}
                  </span>
                </div>
                <div className="srow">
                  <span className="k">Waktu</span>
                  <span className="v">{new Date(receipt.createdAt).toLocaleString("id-ID")}</span>
                </div>
                <div className="srow">
                  <span className="k">Status</span>
                  <span className="v" style={{ color: "var(--primary)" }}>
                    Berhasil
                  </span>
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 22 }}>
                <button className="btn btn-outline" style={{ flex: 1 }} onClick={resetNew}>
                  Transfer Lagi
                </button>
                <button
                  className="btn"
                  style={{ flex: 1 }}
                  onClick={() => router.push("/dashboard")}
                >
                  Ke Beranda
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

export default function TransferPage() {
  return (
    <Suspense
      fallback={
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center" }}>
          <span className="muted">Memuat…</span>
        </div>
      }
    >
      <TransferInner />
    </Suspense>
  );
}
