export type AccountType = 'SAVINGS' | 'CURRENT' | 'CREDIT_CARD';

export type PaymentMode = 'UPI' | 'CARD' | 'ATM' | 'TRANSFER' | 'OTHER';

export type TransactionDirection = 'DEBIT' | 'CREDIT';

export type RuleMatchType = 'EXACT_VPA' | 'VPA_CONTAINS' | 'KEYWORD_CONTAINS' | 'REGEX';

export type RuleField = 'ANY_TEXT' | 'PAYEE_VPA' | 'PAYEE_NAME' | 'USER_NOTES' | 'RAW_DESCRIPTION';

export type RuleOperator = 'CONTAINS' | 'EQUALS' | 'STARTS_WITH' | 'NOT_CONTAINS' | 'REGEX';

export type RuleConditionLogic = 'ALL' | 'ANY';

export interface RuleCondition {
  field: RuleField;
  operator: RuleOperator;
  value: string;
}

export interface Account {
  id: string;
  name: string;
  bankName: string;
  accountNumberLast4: string;
  accountType: AccountType;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccountStatementMapping {
  id: string;
  accountId: string;
  dateColumn: string;
  dateFormat: string;
  descriptionColumn: string;
  debitColumn?: string;
  creditColumn?: string;
  amountColumn?: string;
  typeColumn?: string;
  balanceColumn?: string;
  hasHeader: boolean;
  skipRows: number;
}

export interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  isSystem: boolean;
  parentId?: string | null;
  parentName?: string | null;
  createdAt: string;
}

export interface Transaction {
  id: string;
  accountId: string;
  accountName?: string;
  bankName?: string;
  importBatchId?: string;
  transactionDate: string;
  valueDate?: string;
  rawDescription: string;
  cleanDescription?: string;
  amount: number;
  direction: TransactionDirection;
  balanceAfter?: number;
  paymentMode: PaymentMode;
  upiRefNumber?: string;
  payeeVpa?: string;
  payeeName?: string;
  category?: Category;
  userNotes?: string;
  isCategorized: boolean;
  personalShareAmount?: number | null;
  reimbursedAmount?: number;
  effectiveAmount?: number;
  isReimbursement?: boolean;
  reimbursesTransactionId?: string | null;
  reimbursesPayeeName?: string | null;
  reimbursesTransactionDate?: string | null;
  reimbursesAmount?: number | null;
  dedupeHash: string;
  createdAt: string;
}

export interface CategorizationRule {
  id: string;
  ruleName?: string | null;
  priority: number;
  matchType: RuleMatchType;
  matchPattern: string;
  accountId?: string | null;
  accountName?: string | null;
  direction?: TransactionDirection | null;
  paymentMode?: PaymentMode | null;
  minAmount?: number | null;
  maxAmount?: number | null;
  conditionLogic?: RuleConditionLogic;
  conditions?: RuleCondition[];
  targetCategory: Category;
  payeeLabel?: string | null;
  markAsReimbursement?: boolean;
  isActive: boolean;
}

export interface RulePreviewResponse {
  totalMatches: number;
  uncategorizedMatches: number;
  sampleTransactions: Transaction[];
}

export interface ImportBatch {
  id: string;
  accountId: string;
  accountName: string;
  bankName: string;
  accountNumberLast4: string;
  fileName: string;
  totalRows: number;
  importedRows: number;
  duplicateRows: number;
  activeTransactionCount: number;
  startDate?: string | null;
  endDate?: string | null;
  importedAt: string;
}

export interface ImportPreviewRow {
  rowNumber: number;
  transactionDate: string;
  rawDescription: string;
  cleanDescription?: string;
  amount: number;
  direction: TransactionDirection;
  paymentMode: PaymentMode;
  upiRefNumber?: string;
  payeeVpa?: string;
  payeeName?: string;
  userRemark?: string;
  balanceAfter?: number;
  dedupeHash: string;
  isDuplicate: boolean;
  balanceMismatch?: boolean;
  expectedBalance?: number | null;
}

export interface ImportPreviewResponse {
  totalRowsDetected: number;
  newRowsCount: number;
  duplicateRowsCount: number;
  balanceCheckAvailable?: boolean;
  balanceMismatchCount?: number;
  previewRows: ImportPreviewRow[];
}

export interface SubcategoryBreakdown {
  categoryId: string;
  categoryName: string;
  totalAmount: number;
  transactionCount: number;
  averageAmount: number;
  percentageOfParent: number;
}

export interface CategoryBreakdown {
  categoryId: string | null;
  categoryName: string;
  color: string;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
  deltaVsLastMonth: number | null;
  subcategories: SubcategoryBreakdown[];
}

export interface CumulativeDayStat {
  day: number;
  currentCumulative: number | null;
  previousCumulative: number | null;
}

export interface CalendarDayStat {
  day: number;
  date: string;
  amount: number;
  transactionCount: number;
  hasCoverage?: boolean;
}

export interface WeekdayStat {
  dayLabel: string;
  totalAmount: number;
  averageAmount: number;
  transactionCount: number;
  weekend: boolean;
}

export interface TicketTierStat {
  label: string;
  hint: string;
  count: number;
  totalAmount: number;
  percentage: number;
}

export interface RepeatHabitStat {
  payeeName: string;
  count: number;
  averageAmount: number;
  totalAmount: number;
}

export interface ModeBreakdownStat {
  paymentMode: PaymentMode;
  totalAmount: number;
  transactionCount: number;
  percentage: number;
}

export interface AccountBreakdownStat {
  accountId: string;
  accountName: string;
  bankName: string;
  totalSpent: number;
  transactionCount: number;
}

export interface TopPayeeStat {
  payeeName: string;
  totalAmount: number;
  transactionCount: number;
}

export interface PersonalInsights {
  month: string;
  totalSpent: number;
  grossSpent: number;
  reimbursedTotal: number;
  pendingSplitTotal?: number;
  dailyAverage: number;
  deltaVsLastMonth: number | null;
  activeDaysCount: number;
  zeroSpendDaysCount: number;
  bestZeroSpendStreak: number;
  microSpendCount: number;
  microSpendTotal: number;
  weekendAvgDaily: number;
  weekdayAvgDaily: number;
  uncategorizedCount: number;
  investmentsCategoryId?: string | null;
  investedOut: number;
  investmentWithdrawn: number;
  netInvested: number;
  categoryBreakdown: CategoryBreakdown[];
  cumulativeSeries: CumulativeDayStat[];
  calendarDays: CalendarDayStat[];
  weekdayStats: WeekdayStat[];
  ticketTiers: TicketTierStat[];
  repeatHabits: RepeatHabitStat[];
  modeBreakdown: ModeBreakdownStat[];
  accountBreakdown: AccountBreakdownStat[];
  topPayees: TopPayeeStat[];
}
