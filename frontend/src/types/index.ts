export type AccountType = 'SAVINGS' | 'CURRENT' | 'CREDIT_CARD';

export type PaymentMode = 'UPI' | 'CARD' | 'ATM' | 'TRANSFER' | 'OTHER';

export type TransactionDirection = 'DEBIT' | 'CREDIT';

export type RuleMatchType = 'EXACT_VPA' | 'VPA_CONTAINS' | 'KEYWORD_CONTAINS' | 'REGEX';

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
  createdAt: string;
}

export interface Transaction {
  id: string;
  accountId: string;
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
  dedupeHash: string;
  createdAt: string;
}

export interface CategorizationRule {
  id: string;
  priority: number;
  matchType: RuleMatchType;
  matchPattern: string;
  targetCategory: Category;
  payeeLabel?: string;
  isActive: boolean;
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
}

export interface ImportPreviewResponse {
  totalRowsDetected: number;
  newRowsCount: number;
  duplicateRowsCount: number;
  previewRows: ImportPreviewRow[];
}
