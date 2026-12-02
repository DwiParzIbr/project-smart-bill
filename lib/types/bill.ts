export type ShareType = "equal" | "percentage" | "fixed" | "portion";

export type BillCategory =
  | "food"
  | "coffee"
  | "groceries"
  | "sports"
  | "travel"
  | "office"
  | "other";

export const BILL_CATEGORIES: {
  id: BillCategory;
  label: string;
  shortLabel: string;
  color: string;
  bgClass: string;
}[] = [
  { id: "food", label: "Makan & Resto", shortLabel: "Makan", color: "#0284c7", bgClass: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800" },
  { id: "coffee", label: "Kopi & Nongkrong", shortLabel: "Kopi", color: "#d97706", bgClass: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800" },
  { id: "groceries", label: "Belanja & Patungan", shortLabel: "Belanja", color: "#059669", bgClass: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800" },
  { id: "sports", label: "Olahraga & Hobi", shortLabel: "Olahraga", color: "#7c3aed", bgClass: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800" },
  { id: "travel", label: "Travel & Liburan", shortLabel: "Travel", color: "#0d9488", bgClass: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800" },
  { id: "office", label: "Kantor & Reimburse", shortLabel: "Kantor", color: "#4f46e5", bgClass: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800" },
  { id: "other", label: "Lainnya", shortLabel: "Lainnya", color: "#64748b", bgClass: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700" },
];

export interface FriendContact {
  name: string;
  phone?: string;
}

export interface FriendGroup {
  id: string;
  name: string;
  color: string;
  members: FriendContact[];
  createdAt: string;
  updatedAt: string;
}

export interface TripEvent {
  id: string;
  name: string;
  description?: string;
  billIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type ThemePreference = "light" | "dark" | "system";

export interface AppPreferences {
  theme: ThemePreference;
  defaultTaxRate: number;
  defaultServiceRate: number;
  defaultCurrency: string;
  defaultRoundingStep: RoundingStep;
}

export interface Participant {
  id: string;
  name: string;
  displayOrder: number;
  phone?: string;
}

export interface PaymentAccount {
  id: string;
  provider: string; // e.g. "BCA", "Mandiri", "BRI", "BNI", "Bank Jago", "SeaBank", "GoPay", "OVO", "DANA", "ShopeePay"
  accountNumber: string; // e.g. "1234567890" or "08123456789"
  accountHolder: string; // e.g. "Dwi Fariz"
}

export interface HostPaymentProfile {
  hostName: string;
  accounts: PaymentAccount[];
  qrisImageUrl?: string | null;
  customNotes?: string;
}

export interface ItemAssignment {
  id: string;
  participantId: string;
  shareType: ShareType;
  shareValue: number; // For equal: 1; for percentage: 0-100; for fixed: nominal
  allocatedAmount?: number; // Calculated amount in lowest currency unit (e.g. Rupiah)
}

export interface BillItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number; // in lowest currency unit (integer)
  totalPrice: number; // quantity * unitPrice
  assignments: ItemAssignment[];
}

export type TaxBasis = "after_discount" | "before_discount" | "custom";
export type ServiceBasis = "before_discount" | "after_discount" | "custom";
export type RoundingStep = 1 | 100 | 500 | 1000;
export type RoundingMode = "nearest" | "up" | "down";

export interface BillCharges {
  taxRate: number; // percentage, e.g. 10 for 10%
  taxBasis: TaxBasis;
  customTaxBase?: number;

  serviceRate: number; // percentage, e.g. 5 for 5%
  serviceBasis: ServiceBasis;
  customServiceBase?: number;

  discountType: "percentage" | "fixed";
  discountValue: number; // percentage (0-100) or nominal amount

  additionalFee: number; // e.g. parking, take-away box, etc.
  
  roundingStep: RoundingStep;
  roundingMode: RoundingMode;
}

export interface BillPayer {
  participantId: string;
  amount: number;
}

export interface DebtSettlement {
  fromParticipantId: string;
  fromName: string;
  toParticipantId: string;
  toName: string;
  amount: number;
}

export interface CorporateReimbursementProfile {
  companyName: string;
  employeeName: string;
  employeeId?: string;
  department?: string;
  expenseCategory?: string;
  claimNumber?: string;
  notes?: string;
}

export interface BillData {
  id: string;
  title: string;
  currency: string;
  date: string;
  category?: BillCategory;
  tripId?: string;
  participants: Participant[];
  items: BillItem[];
  charges: BillCharges;
  status: "draft" | "calculated" | "completed";
  source?: "scan" | "manual" | "quick";
  payers?: BillPayer[];
  receiptImageUrl?: string;
  reimbursementProfile?: CorporateReimbursementProfile;
  createdAt: string;
  updatedAt: string;
}

export interface ParticipantCalculation {
  participantId: string;
  name: string;
  itemSubtotal: number;
  items: {
    itemId: string;
    itemName: string;
    shareType: ShareType;
    shareValue: number;
    allocatedAmount: number;
  }[];
  proportionalDiscount: number;
  proportionalService: number;
  proportionalTax: number;
  proportionalAdditionalFee: number;
  rawTotal: number;
  roundingDiff: number;
  finalTotal: number;
  paymentStatus: "pending" | "paid";
  paidAt?: string;
}

export interface BillCalculationResult {
  subtotal: number;
  discountAmount: number;
  serviceChargeAmount: number;
  taxAmount: number;
  additionalFeeAmount: number;
  rawGrandTotal: number;
  roundingAdjustment: number;
  finalGrandTotal: number;
  participants: ParticipantCalculation[];
  isBalanced: boolean;
  discrepancy: number; // Should be 0 when balanced
}
