// Bentuk data dari backend (selaras DTO response Spring). Dipakai lintas screen.

export type AutoSaveRule = "NONE" | "DAILY" | "WEEKLY" | "MONTHLY";

export type Account = {
  id: number;
  accountNumber: string;
  accountType: string;
  status: string;
  balance: string;
  currency: string;
  name?: string | null;
  category?: "MAIN" | "POCKET";
  targetAmount?: string | null;
  iconKey?: string | null;            // ikon pocket pilihan user (null → derivasi dari nama)
  autoSaveRule?: AutoSaveRule | null;
  autoSaveRuleLabel?: string | null;  // "Auto-save mingguan Rp 500 rb" / "Tanpa auto-save"
  autoSaveAmount?: string | null;
};

export type CardT = {
  id: number;
  maskedNumber: string;
  network: string;
  cardType: string;
  productName: string;
  holderName: string;
  expiry: string;
  status: string;
  dailyLimit?: string;
};

export type Txn = {
  id: number;
  referenceId?: string;
  type: string;
  status?: string;
  amount: string;
  balanceAfter?: string;
  counterpartyAccount: string;
  description: string | null;
  category?: string | null;
  categoryLabel?: string | null;
  createdAt: string;
};

export type SpendPoint = { year: number; month: number; label: string; total: string };

export type CategorySpend = { category: string; label: string; total: string };

export type MonthlySummary = { month: string; totalIn: string; totalOut: string };

export type Page<T> = { content: T[]; totalElements?: number; totalPages?: number; number?: number };

export type Biller = { key: string; label: string; sub: string; idLabel: string; sampleAmount: string };

export type BillInquiry = {
  biller: string;
  billerLabel: string;
  customerId: string;
  customerName: string;
  period: string;
  amount: string;
};

export type BillPayment = {
  id: number;
  biller: string;
  billerLabel: string;
  customerId: string;
  amount: string;
  period: string;
  createdAt: string;
};

export type Deposit = {
  id: number;
  principal: string;
  tenorMonths: number;
  ratePercent: string;
  interest: string;
  totalPayout: string;
  startAt: string;
  maturityAt: string;
  status: string;
};

export type SplitBill = {
  id: number;
  name: string;
  totalAmount: string;
  participantCount: number;
  perPerson: string;
  paidCount: number;
  settled: boolean;
  createdAt: string;
};

export type AccountInquiry = {
  accountNumber: string;
  accountHolderName: string;
  currency: string;
  status: string;
};

export type CardReveal = { number: string; cvv: string };

export type TransferRecipient = {
  accountNumber: string;
  accountHolderName: string;
  lastTransferAt?: string;
};
