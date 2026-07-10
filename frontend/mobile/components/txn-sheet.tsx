// Sheet detail transaksi (bottom sheet) — sesuai desain: ikon besar, nominal,
// status, lalu kartu rincian bergaris putus-putus. Dipakai Beranda & Riwayat.
import React from "react";
import { Modal, View, Text, Pressable, StyleSheet, Share } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Txn } from "../lib/types";
import { formatMoney } from "../lib/money";
import { formatDateTime } from "../lib/format";
import { txnVisual, isCreditTxn } from "../lib/txn";
import { colors, radius, spacing } from "../lib/theme";

export function TxnSheet({
  txn,
  currency = "IDR",
  onClose,
}: {
  txn: Txn | null;
  currency?: string;
  onClose: () => void;
}) {
  const visible = !!txn;
  const credit = txn ? isCreditTxn(txn) : false;
  const v = txn ? txnVisual(txn) : null;
  const title = txn?.description || txn?.type || "";
  const amountCol = credit ? colors.success : colors.ink;
  const ref = txn?.referenceId || (txn ? `NBK${String(txn.id).padStart(8, "0")}` : "");

  async function onShare() {
    if (!txn) return;
    try {
      await Share.share({
        message: `${title}\n${credit ? "+" : "-"}${formatMoney(txn.amount, currency)}\n${formatDateTime(
          txn.createdAt
        )}\nRef: ${ref}`,
      });
    } catch {
      /* dibatalkan user — abaikan */
    }
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={styles.wrap} pointerEvents="box-none">
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {txn && v ? (
            <>
              <View style={styles.head}>
                <View style={[styles.icon, { backgroundColor: v.bg }]}>
                  <Ionicons name={v.icon} size={30} color={v.fg} />
                </View>
                <Text style={styles.title} numberOfLines={1}>{title}</Text>
                {txn.counterpartyAccount ? (
                  <Text style={styles.sub} numberOfLines={1}>{txn.counterpartyAccount}</Text>
                ) : null}
                <Text style={[styles.amount, { color: amountCol }]}>
                  {credit ? "+ " : "- "}{formatMoney(txn.amount, currency)}
                </Text>
                <View style={styles.statusPill}>
                  <Ionicons name="checkmark-circle" size={15} color={colors.success} />
                  <Text style={styles.statusText}>{credit ? "Diterima" : "Berhasil"}</Text>
                </View>
              </View>

              <View style={styles.detailBox}>
                <DetailRow label="Jenis transaksi" value={credit ? "Dana masuk" : "Dana keluar"} />
                <DetailRow label="Waktu" value={formatDateTime(txn.createdAt)} />
                {txn.categoryLabel ? <DetailRow label="Kategori" value={txn.categoryLabel} /> : null}
                <DetailRow label="No. Referensi" value={ref} last />
              </View>

              <View style={styles.actions}>
                <Pressable style={styles.btnOutline} onPress={onShare}>
                  <Ionicons name="share-outline" size={18} color={colors.muted2} />
                  <Text style={styles.btnOutlineText}>Bagikan</Text>
                </Pressable>
                <Pressable style={styles.btnDark} onPress={onClose}>
                  <Text style={styles.btnDarkText}>Selesai</Text>
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

function DetailRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.detailRow, last && { borderBottomWidth: 0 }]}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(30,20,10,0.45)" },
  wrap: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.xl,
    paddingTop: 10,
    paddingBottom: spacing.xxl + 8,
  },
  handle: { width: 40, height: 5, borderRadius: 3, backgroundColor: colors.border, alignSelf: "center", marginBottom: 18 },

  head: { alignItems: "center" },
  icon: { width: 60, height: 60, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 15, fontWeight: "800", color: colors.ink, marginTop: 12 },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  amount: { fontSize: 30, fontWeight: "800", letterSpacing: -0.7, marginTop: 12 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: radius.pill,
    marginTop: 10,
  },
  statusText: { fontSize: 11.5, fontWeight: "700", color: colors.success },

  detailBox: {
    borderWidth: 1,
    borderColor: "#e0d3c0",
    borderStyle: "dashed",
    borderRadius: radius.lg,
    paddingHorizontal: spacing.lg,
    marginTop: 20,
    backgroundColor: colors.surfaceSofter,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: "#f1e7d8",
  },
  detailLabel: { color: colors.muted, fontSize: 12.5 },
  detailValue: { color: colors.ink, fontSize: 12.5, fontWeight: "700", flexShrink: 1, textAlign: "right" },

  actions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
  btnOutline: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.borderInput,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  btnOutlineText: { color: colors.muted2, fontSize: 13.5, fontWeight: "700" },
  btnDark: {
    flex: 1,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  btnDarkText: { color: colors.white, fontSize: 13.5, fontWeight: "700" },
});
