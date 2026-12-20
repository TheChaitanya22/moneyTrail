import {
  Account,
  CategorizationRule,
  Category,
  ImportBatch,
  ImportPreviewResponse,
  PersonalInsights,
  RuleCondition,
  RulePreviewResponse,
  Transaction,
} from '../types';

// Stateful in-memory mock store for frontend-only UI testing.
// Flip DEFAULT_DEMO_MODE = false in client.ts (or toggle Demo Mode in Sidebar) to use live backend.

const nowIso = new Date().toISOString();

export let mockAccounts: Account[] = [
  {
    id: 'acc-icici-1',
    name: 'ICICI Salary',
    bankName: 'ICICI Bank',
    accountNumberLast4: '3037',
    accountType: 'SAVINGS',
    currency: 'INR',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
  {
    id: 'acc-icici-2',
    name: 'ICICI Coral Card',
    bankName: 'ICICI Bank',
    accountNumberLast4: '8812',
    accountType: 'CREDIT_CARD',
    currency: 'INR',
    createdAt: nowIso,
    updatedAt: nowIso,
  },
];

export let mockCategories: Category[] = [
  { id: 'cat-food', name: 'Food', color: '#EA580C', icon: 'Utensils', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },
  { id: 'cat-food-delivery', name: 'Food Delivery', color: '#EA580C', icon: 'Bike', isSystem: true, parentId: 'cat-food', parentName: 'Food', createdAt: nowIso },
  { id: 'cat-food-street', name: 'Street Food & Chai', color: '#D97706', icon: 'Coffee', isSystem: true, parentId: 'cat-food', parentName: 'Food', createdAt: nowIso },
  { id: 'cat-food-dineout', name: 'Dine Out & Cafes', color: '#C2410C', icon: 'UtensilsCrossed', isSystem: true, parentId: 'cat-food', parentName: 'Food', createdAt: nowIso },

  { id: 'cat-groc', name: 'Groceries', color: '#15803D', icon: 'ShoppingBag', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },

  { id: 'cat-travel', name: 'Travel', color: '#0369A1', icon: 'Plane', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },
  { id: 'cat-travel-fuel', name: 'Petrol & Fuel', color: '#0284C7', icon: 'Fuel', isSystem: true, parentId: 'cat-travel', parentName: 'Travel', createdAt: nowIso },
  { id: 'cat-travel-cabs', name: 'Cabs & Auto', color: '#06B6D4', icon: 'Car', isSystem: true, parentId: 'cat-travel', parentName: 'Travel', createdAt: nowIso },

  { id: 'cat-shop', name: 'Shopping', color: '#6D28D9', icon: 'ShoppingBag', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },
  { id: 'cat-bills', name: 'Bills', color: '#B91C1C', icon: 'Receipt', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },
  { id: 'cat-subs', name: 'Subscriptions', color: '#DC2626', icon: 'Repeat', isSystem: true, parentId: 'cat-bills', parentName: 'Bills', createdAt: nowIso },
  { id: 'cat-invest', name: 'Investments', color: '#0F766E', icon: 'TrendingUp', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },
  { id: 'cat-invest-mf', name: 'Mutual Funds & SIPs', color: '#0D9488', icon: 'PieChart', isSystem: true, parentId: 'cat-invest', parentName: 'Investments', createdAt: nowIso },
  { id: 'cat-invest-stocks', name: 'Stocks & Trading', color: '#0F766E', icon: 'CandlestickChart', isSystem: true, parentId: 'cat-invest', parentName: 'Investments', createdAt: nowIso },
  { id: 'cat-invest-ipo', name: 'IPO / ASBA', color: '#115E59', icon: 'Landmark', isSystem: true, parentId: 'cat-invest', parentName: 'Investments', createdAt: nowIso },
  { id: 'cat-income', name: 'Income', color: '#15803D', icon: 'Wallet', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },
  { id: 'cat-income-salary', name: 'Salary', color: '#15803D', icon: 'Briefcase', isSystem: true, parentId: 'cat-income', parentName: 'Income', createdAt: nowIso },
  { id: 'cat-income-refunds', name: 'Refunds & Cashback', color: '#16A34A', icon: 'RotateCcw', isSystem: true, parentId: 'cat-income', parentName: 'Income', createdAt: nowIso },
  { id: 'cat-transfers', name: 'Transfers', color: '#64748B', icon: 'ArrowLeftRight', isSystem: true, parentId: null, parentName: null, createdAt: nowIso },
];

const catById = (id: string) => mockCategories.find((c) => c.id === id);

export let mockImportBatches: ImportBatch[] = [
  {
    id: 'batch-nov-sal',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    accountNumberLast4: '3037',
    fileName: 'OpTransactionHistoryUX3_Nov2026.xlsx',
    totalRows: 17,
    importedRows: 15,
    duplicateRows: 2,
    activeTransactionCount: 15,
    startDate: '2026-11-01',
    endDate: '2026-11-28',
    importedAt: new Date(Date.now() - 86400_000 * 2).toISOString(),
  },
  {
    id: 'batch-nov-card',
    accountId: 'acc-icici-2',
    accountName: 'ICICI Coral Card',
    bankName: 'ICICI Bank',
    accountNumberLast4: '8812',
    fileName: 'ICICI_Coral_Stmt_Nov2026.csv',
    totalRows: 3,
    importedRows: 2,
    duplicateRows: 1,
    activeTransactionCount: 2,
    startDate: '2026-11-05',
    endDate: '2026-11-19',
    importedAt: new Date(Date.now() - 86400_000 * 5).toISOString(),
  },
];

export let mockTransactions: Transaction[] = [
  {
    id: 'tx-1',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-28',
    rawDescription: 'UPI/SWIGGY/XXiggy@icici/Dinner/ICICI Bank/191712626915/UPIeea84d4e',
    amount: 342,
    direction: 'DEBIT',
    balanceAfter: 54120.5,
    paymentMode: 'UPI',
    upiRefNumber: '191712626915',
    payeeVpa: 'XXiggy@icici',
    payeeName: 'Swiggy',
    category: catById('cat-food-delivery'),
    userNotes: 'Paneer bowl',
    isCategorized: true,
    dedupeHash: 'h-1',
    createdAt: nowIso,
  },
  {
    id: 'tx-2',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-27',
    rawDescription: 'UPI/Shyam ras/XX8382@ybl/momo/YES BANK L/667272819475/ICI410eff52',
    amount: 120,
    direction: 'DEBIT',
    balanceAfter: 54462.5,
    paymentMode: 'UPI',
    upiRefNumber: '667272819475',
    payeeVpa: 'XX8382@ybl',
    payeeName: 'Shyam Ras',
    category: catById('cat-food-street'),
    userNotes: 'momo',
    isCategorized: true,
    dedupeHash: 'h-2',
    createdAt: nowIso,
  },
  {
    id: 'tx-3',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-25',
    rawDescription: 'UPI/Blinkit/XX.rzp@hdfcban/Pay via Ra/HDFC BANK/210125828655/UPI33c4afd',
    amount: 428,
    direction: 'DEBIT',
    balanceAfter: 54582.5,
    paymentMode: 'UPI',
    upiRefNumber: '210125828655',
    payeeVpa: 'XX.rzp@hdfcban',
    payeeName: 'Blinkit',
    category: catById('cat-groc'),
    userNotes: 'Eggs, bread, coffee',
    isCategorized: true,
    dedupeHash: 'h-3',
    createdAt: nowIso,
  },
  {
    id: 'tx-16',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-24',
    rawDescription: 'UPI/Rahul Verma/rahul.v@okicici/pizza split/ICICI Bank/667899112233/ICI7aa123',
    amount: 1200,
    direction: 'CREDIT',
    balanceAfter: 55010.5,
    paymentMode: 'UPI',
    upiRefNumber: '667899112233',
    payeeVpa: 'rahul.v@okicici',
    payeeName: 'Rahul Verma',
    category: catById('cat-income-refunds'),
    userNotes: 'pizza split',
    isCategorized: true,
    isReimbursement: true,
    reimbursesTransactionId: 'tx-4',
    reimbursesPayeeName: 'Pizza Hut',
    reimbursesTransactionDate: '2026-11-23',
    reimbursesAmount: 2400,
    dedupeHash: 'h-16',
    createdAt: nowIso,
  },
  {
    id: 'tx-17',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-24',
    rawDescription: 'UPI/Aman Shah/aman.s@okaxis/pizza share/AXIS BANK/667899114455/AXI9021',
    amount: 600,
    direction: 'CREDIT',
    balanceAfter: 53810.5,
    paymentMode: 'UPI',
    upiRefNumber: '667899114455',
    payeeVpa: 'aman.s@okaxis',
    payeeName: 'Aman Shah',
    category: catById('cat-income-refunds'),
    userNotes: 'pizza share',
    isCategorized: true,
    isReimbursement: true,
    reimbursesTransactionId: 'tx-4',
    reimbursesPayeeName: 'Pizza Hut',
    reimbursesTransactionDate: '2026-11-23',
    reimbursesAmount: 2400,
    dedupeHash: 'h-17',
    createdAt: nowIso,
  },
  {
    id: 'tx-4',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-23',
    rawDescription: 'UPI/Pizza Hut/XX.rzp@rxairte/Pay Via Ra/AIRTEL PAY/667821335529/ICI5caee37',
    amount: 2400,
    direction: 'DEBIT',
    balanceAfter: 53210.5,
    paymentMode: 'UPI',
    upiRefNumber: '667821335529',
    payeeVpa: 'XX.rzp@rxairte',
    payeeName: 'Pizza Hut',
    category: catById('cat-food-dineout'),
    userNotes: 'Group dinner (4 friends)',
    isCategorized: true,
    reimbursedAmount: 1800,
    effectiveAmount: 600,
    dedupeHash: 'h-4',
    createdAt: nowIso,
  },
  {
    id: 'tx-5',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-21',
    rawDescription: 'UPI/SHREE GODA/XX8217@pty/petrol/YES BANK P/667416929221/ICI1a8521e',
    amount: 500,
    direction: 'DEBIT',
    balanceAfter: 55610.5,
    paymentMode: 'UPI',
    upiRefNumber: '667416929221',
    payeeVpa: 'XX8217@pty',
    payeeName: 'Shree Goda Petrol',
    category: catById('cat-travel-fuel'),
    userNotes: 'petrol',
    isCategorized: true,
    dedupeHash: 'h-5',
    createdAt: nowIso,
  },
  {
    id: 'tx-18',
    accountId: 'acc-icici-2',
    accountName: 'ICICI Coral Card',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-card',
    transactionDate: '2026-11-19',
    rawDescription: 'VPS/AMAZON PAY INDIA/BENGALURU/8812',
    amount: 1299,
    direction: 'DEBIT',
    paymentMode: 'CARD',
    payeeName: 'Amazon India',
    category: catById('cat-shop'),
    userNotes: 'Desk lamp',
    isCategorized: true,
    dedupeHash: 'h-18',
    createdAt: nowIso,
  },
  {
    id: 'tx-6',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-18',
    rawDescription: 'UPI/SWIGGY/XXiggy@icici/NO REMARK/ICICI Bank/175958427507/UPIc28b6da',
    amount: 295,
    direction: 'DEBIT',
    balanceAfter: 56110.5,
    paymentMode: 'UPI',
    upiRefNumber: '175958427507',
    payeeVpa: 'XXiggy@icici',
    payeeName: 'Swiggy',
    category: catById('cat-food-delivery'),
    userNotes: 'Lunch bowl',
    isCategorized: true,
    dedupeHash: 'h-6',
    createdAt: nowIso,
  },
  {
    id: 'tx-7',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-15',
    rawDescription: 'UPI/Third Wave/thirdwave@okaxis/iced latte/AXIS BANK/667112233445/AXI9123',
    amount: 260,
    direction: 'DEBIT',
    balanceAfter: 56405.5,
    paymentMode: 'UPI',
    upiRefNumber: '667112233445',
    payeeVpa: 'thirdwave@okaxis',
    payeeName: 'Third Wave Coffee',
    category: undefined,
    userNotes: 'iced latte',
    isCategorized: false,
    dedupeHash: 'h-7',
    createdAt: nowIso,
  },
  {
    id: 'tx-8',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-12',
    rawDescription: 'UPI/Uber India/uber@axisbank/ride/AXIS BANK/667998877665/AXI8812',
    amount: 185,
    direction: 'DEBIT',
    balanceAfter: 56665.5,
    paymentMode: 'UPI',
    upiRefNumber: '667998877665',
    payeeVpa: 'uber@axisbank',
    payeeName: 'Uber India',
    category: undefined,
    userNotes: 'Office ride',
    isCategorized: false,
    dedupeHash: 'h-8',
    createdAt: nowIso,
  },
  {
    id: 'tx-9',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-10',
    rawDescription: 'UPI/SHRAVAN BH/XXtkia@pty/Pani puri/YES BANK P/630772826066/ICI55619f7',
    amount: 60,
    direction: 'DEBIT',
    balanceAfter: 56850.5,
    paymentMode: 'UPI',
    upiRefNumber: '630772826066',
    payeeVpa: 'XXtkia@pty',
    payeeName: 'Shravan Bhel',
    category: catById('cat-food-street'),
    userNotes: 'Pani puri',
    isCategorized: true,
    dedupeHash: 'h-9',
    createdAt: nowIso,
  },
  {
    id: 'tx-10',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-06',
    rawDescription: 'CMS/ CMS5969498834/PHONON COMMUNICATIONS PVT LTD',
    amount: 48500,
    direction: 'CREDIT',
    balanceAfter: 56910.5,
    paymentMode: 'TRANSFER',
    payeeName: 'Phonon Communications',
    category: catById('cat-income-salary'),
    userNotes: 'November Salary',
    isCategorized: true,
    dedupeHash: 'h-10',
    createdAt: nowIso,
  },
  {
    id: 'tx-11',
    accountId: 'acc-icici-2',
    accountName: 'ICICI Coral Card',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-card',
    transactionDate: '2026-11-05',
    rawDescription: 'VPS/APPLE MEDIA SERVICES/MUMBAI/5412',
    amount: 199,
    direction: 'DEBIT',
    paymentMode: 'CARD',
    payeeName: 'Apple Media Services',
    category: undefined,
    userNotes: 'iCloud+',
    isCategorized: false,
    dedupeHash: 'h-11',
    createdAt: nowIso,
  },
  {
    id: 'tx-12',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-03',
    rawDescription: 'UPI/Amul/XX.rzp@icici/Pay via Ra/ICICI Bank/223828610598/UPIbe04c87',
    amount: 330,
    direction: 'DEBIT',
    balanceAfter: 8410.5,
    paymentMode: 'UPI',
    upiRefNumber: '223828610598',
    payeeVpa: 'XX.rzp@icici',
    payeeName: 'Amul Parlour',
    category: catById('cat-groc'),
    userNotes: 'Milk & butter',
    isCategorized: true,
    dedupeHash: 'h-12',
    createdAt: nowIso,
  },
  {
    id: 'tx-13',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-08',
    rawDescription: 'UPI/BSE STAR MF/bsestarmf@icici/Nifty 50 SIP/ICICI Bank/667123456789/UPIsip1',
    amount: 5000,
    direction: 'DEBIT',
    balanceAfter: 51910.5,
    paymentMode: 'UPI',
    upiRefNumber: '667123456789',
    payeeVpa: 'bsestarmf@icici',
    payeeName: 'Mutual Fund SIP',
    category: catById('cat-invest-mf'),
    userNotes: 'Nifty 50 Index SIP',
    isCategorized: true,
    dedupeHash: 'h-13',
    createdAt: nowIso,
  },
  {
    id: 'tx-14',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-14',
    rawDescription: 'UPI/BSE IPO ASBA/bseipo@icici/IPO Allotment/ICICI Bank/667987654321/UPIipo1',
    amount: 14850,
    direction: 'DEBIT',
    balanceAfter: 37060.5,
    paymentMode: 'UPI',
    upiRefNumber: '667987654321',
    payeeVpa: 'bseipo@icici',
    payeeName: 'IPO ASBA Allotment',
    category: catById('cat-invest-ipo'),
    userNotes: '1 lot allotted',
    isCategorized: true,
    dedupeHash: 'h-14',
    createdAt: nowIso,
  },
  {
    id: 'tx-15',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    bankName: 'ICICI Bank',
    importBatchId: 'batch-nov-sal',
    transactionDate: '2026-11-22',
    rawDescription: 'NEFT/ZERODHA BROKING LTD/ICCL/PAYOUT',
    amount: 18500,
    direction: 'CREDIT',
    balanceAfter: 55560.5,
    paymentMode: 'TRANSFER',
    payeeName: 'Zerodha',
    category: catById('cat-invest-stocks'),
    userNotes: 'IPO listing sale payout',
    isCategorized: true,
    dedupeHash: 'h-15',
    createdAt: nowIso,
  },
];

export let mockRules: CategorizationRule[] = [
  {
    id: 'rule-1',
    ruleName: 'Swiggy Orders',
    priority: 10,
    matchType: 'EXACT_VPA',
    matchPattern: 'XXiggy@icici',
    direction: 'DEBIT',
    paymentMode: 'UPI',
    conditionLogic: 'ALL',
    conditions: [{ field: 'PAYEE_VPA', operator: 'EQUALS', value: 'XXiggy@icici' }],
    targetCategory: catById('cat-food-delivery')!,
    payeeLabel: 'Swiggy',
    markAsReimbursement: false,
    isActive: true,
  },
  {
    id: 'rule-2',
    ruleName: 'Street Momos via Note',
    priority: 15,
    matchType: 'KEYWORD_CONTAINS',
    matchPattern: 'momo',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    direction: 'DEBIT',
    conditionLogic: 'ANY',
    conditions: [
      { field: 'USER_NOTES', operator: 'CONTAINS', value: 'momo' },
      { field: 'USER_NOTES', operator: 'CONTAINS', value: 'pani puri' },
    ],
    targetCategory: catById('cat-food-street')!,
    payeeLabel: 'Street Food',
    markAsReimbursement: false,
    isActive: true,
  },
  {
    id: 'rule-3',
    ruleName: 'Friend Split Paybacks',
    priority: 20,
    matchType: 'KEYWORD_CONTAINS',
    matchPattern: 'split',
    direction: 'CREDIT',
    paymentMode: 'UPI',
    conditionLogic: 'ANY',
    conditions: [
      { field: 'USER_NOTES', operator: 'CONTAINS', value: 'split' },
      { field: 'USER_NOTES', operator: 'CONTAINS', value: 'share' },
    ],
    targetCategory: catById('cat-income-refunds')!,
    markAsReimbursement: true,
    isActive: true,
  },
  {
    id: 'rule-4',
    ruleName: 'Salary Credit on ICICI Salary',
    priority: 5,
    matchType: 'KEYWORD_CONTAINS',
    matchPattern: 'cms/',
    accountId: 'acc-icici-1',
    accountName: 'ICICI Salary',
    direction: 'CREDIT',
    minAmount: 25000,
    conditionLogic: 'ALL',
    conditions: [{ field: 'RAW_DESCRIPTION', operator: 'CONTAINS', value: 'cms/' }],
    targetCategory: catById('cat-income-salary')!,
    payeeLabel: 'Phonon Salary',
    markAsReimbursement: false,
    isActive: true,
  },
];

function computeReimbursedMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const t of mockTransactions) {
    if (t.direction === 'CREDIT' && t.reimbursesTransactionId) {
      map[t.reimbursesTransactionId] = (map[t.reimbursesTransactionId] || 0) + t.amount;
    }
  }
  return map;
}

function hydrateTxn(t: Transaction, reimbursedMap: Record<string, number>): Transaction {
  const reimbursedAmount = t.direction === 'DEBIT' ? reimbursedMap[t.id] || 0 : 0;
  const effectiveAmount =
    t.direction === 'DEBIT'
      ? t.personalShareAmount !== undefined && t.personalShareAmount !== null
        ? Math.max(0, t.personalShareAmount)
        : Math.max(0, t.amount - reimbursedAmount)
      : t.amount;
  const linked = t.reimbursesTransactionId
    ? mockTransactions.find((d) => d.id === t.reimbursesTransactionId)
    : undefined;
  return {
    ...t,
    reimbursedAmount,
    effectiveAmount,
    reimbursesPayeeName: linked?.payeeName ?? t.reimbursesPayeeName ?? null,
    reimbursesTransactionDate: linked?.transactionDate ?? t.reimbursesTransactionDate ?? null,
    reimbursesAmount: linked?.amount ?? t.reimbursesAmount ?? null,
  };
}

function evalCond(txn: Transaction, cond: RuleCondition): boolean {
  const needle = (cond.value || '').trim();
  if (!needle) return false;
  const hay = (str?: string) => (str || '').trim();
  const matchStr = (target: string): boolean => {
    const h = hay(target);
    const hl = h.toLowerCase();
    const nl = needle.toLowerCase();
    switch (cond.operator) {
      case 'CONTAINS':
        return hl.includes(nl);
      case 'EQUALS':
        return h !== '' && hl === nl;
      case 'STARTS_WITH':
        return hl.startsWith(nl);
      case 'NOT_CONTAINS':
        return !hl.includes(nl);
      case 'REGEX':
        if (!h) return false;
        try {
          return new RegExp(needle, 'i').test(h);
        } catch {
          return false;
        }
    }
  };
  if (cond.field === 'ANY_TEXT') {
    const fields = [txn.rawDescription, txn.payeeName || '', txn.payeeVpa || '', txn.userNotes || ''];
    if (cond.operator === 'NOT_CONTAINS') {
      return fields.every((f) => !f.toLowerCase().includes(needle.toLowerCase()));
    }
    return fields.some((f) => matchStr(f));
  }
  switch (cond.field) {
    case 'PAYEE_VPA':
      return matchStr(txn.payeeVpa || '');
    case 'PAYEE_NAME':
      return matchStr(txn.payeeName || '');
    case 'USER_NOTES':
      return matchStr(txn.userNotes || '');
    case 'RAW_DESCRIPTION':
      return matchStr(txn.rawDescription || '');
  }
}

function matchesMockRule(txn: Transaction, rule: Partial<CategorizationRule>): boolean {
  if (rule.accountId && txn.accountId !== rule.accountId) return false;
  if (rule.direction && txn.direction !== rule.direction) return false;
  if (rule.paymentMode && txn.paymentMode !== rule.paymentMode) return false;
  if (rule.minAmount !== undefined && rule.minAmount !== null && txn.amount < rule.minAmount) return false;
  if (rule.maxAmount !== undefined && rule.maxAmount !== null && txn.amount > rule.maxAmount) return false;

  const conds = (rule.conditions || []).filter((c) => c.value?.trim());
  if (conds.length > 0) {
    return rule.conditionLogic === 'ANY'
      ? conds.some((c) => evalCond(txn, c))
      : conds.every((c) => evalCond(txn, c));
  }

  const pat = (rule.matchPattern || '').trim();
  if (!pat) {
    return Boolean(rule.accountId || rule.direction || rule.paymentMode || rule.minAmount || rule.maxAmount);
  }
  const patL = pat.toLowerCase();
  if (rule.matchType === 'EXACT_VPA') return (txn.payeeVpa || '').toLowerCase() === patL;
  if (rule.matchType === 'VPA_CONTAINS') return (txn.payeeVpa || '').toLowerCase().includes(patL);
  if (rule.matchType === 'REGEX') {
    try {
      const re = new RegExp(pat, 'i');
      return re.test(txn.rawDescription) || re.test(txn.payeeName || '') || re.test(txn.userNotes || '') || re.test(txn.payeeVpa || '');
    } catch {
      return false;
    }
  }
  return (
    txn.rawDescription.toLowerCase().includes(patL) ||
    (txn.payeeName || '').toLowerCase().includes(patL) ||
    (txn.userNotes || '').toLowerCase().includes(patL) ||
    (txn.payeeVpa || '').toLowerCase().includes(patL)
  );
}

function getMockAnalyticsTxns(month: string, accountId?: string, excludeTransfers = true) {
  const reimbMap = computeReimbursedMap();
  return mockTransactions
    .map((t) => hydrateTxn(t, reimbMap))
    .filter((t) => t.transactionDate.startsWith(month))
    .filter((t) => !accountId || t.accountId === accountId)
    .filter((t) => !excludeTransfers || (t.category?.name !== 'Transfers' && t.category?.parentName !== 'Transfers'));
}

function buildMockInsights(month: string, accountId?: string, excludeTransfers = true, excludeInvestments = true): PersonalInsights {
  const monthTxns = getMockAnalyticsTxns(month, accountId, excludeTransfers);

  let investedOut = 0;
  let investmentWithdrawn = 0;
  for (const t of monthTxns) {
    if (t.category?.parentName === 'Investments' || t.category?.name === 'Investments') {
      if (t.direction === 'DEBIT') investedOut += t.amount;
      else investmentWithdrawn += t.amount;
    }
  }

  const debits = monthTxns.filter(
    (t) =>
      t.direction === 'DEBIT' &&
      (!excludeInvestments || (t.category?.parentName !== 'Investments' && t.category?.name !== 'Investments'))
  );

  const effAmt = (t: Transaction) => t.effectiveAmount ?? t.amount;
  const grossSpent = debits.reduce((s, t) => s + t.amount, 0);
  const netSpent = debits.reduce((s, t) => s + effAmt(t), 0);
  const reimbursedTotal = Math.round(
    debits.reduce((s, t) => s + Math.min(t.amount, t.reimbursedAmount || 0), 0) * 100
  ) / 100;
  const pendingSplitTotal = Math.round(
    debits.reduce((s, t) => {
      if (t.personalShareAmount === undefined || t.personalShareAmount === null) return s;
      const expectedFromFriends = Math.max(0, t.amount - t.personalShareAmount);
      return s + Math.max(0, expectedFromFriends - (t.reimbursedAmount || 0));
    }, 0) * 100
  ) / 100;
  const uncategorizedCount = monthTxns.filter((t) => !t.isCategorized).length;

  const [yNum, mNum] = month.split('-').map(Number);
  const daysInMonth = yNum && mNum ? new Date(yNum, mNum, 0).getDate() : 30;
  const maxDayInMonth = debits.reduce((max, t) => Math.max(max, Number(t.transactionDate.slice(8, 10))), 0);
  const effectiveDays = maxDayInMonth > 0 ? Math.min(daysInMonth, Math.max(maxDayInMonth, 28)) : 0;
  const byDay: Record<number, Transaction[]> = {};
  for (const t of debits) {
    const day = Number(t.transactionDate.slice(8, 10));
    byDay[day] = byDay[day] || [];
    byDay[day].push(t);
  }

  let zeroSpendDaysCount = 0;
  let curStreak = 0;
  let bestZeroSpendStreak = 0;
  const calendarDays = Array.from({ length: daysInMonth }, (_, idx) => {
    const day = idx + 1;
    const hasCoverage = day <= effectiveDays;
    const list = byDay[day] || [];
    const amount = Math.round(list.reduce((s, t) => s + effAmt(t), 0) * 100) / 100;
    if (hasCoverage) {
      if (amount === 0) {
        zeroSpendDaysCount++;
        curStreak++;
        bestZeroSpendStreak = Math.max(bestZeroSpendStreak, curStreak);
      } else {
        curStreak = 0;
      }
    }
    return {
      day,
      date: `${month}-${String(day).padStart(2, '0')}`,
      amount,
      transactionCount: list.length,
      hasCoverage,
    };
  });

  // Cumulative pacing vs previous month
  let runCur = 0;
  let runPrev = 0;
  const cumulativeSeries = calendarDays.map((cd, i) => {
    runCur += cd.amount;
    runPrev += i % 4 === 0 ? 180 : i % 6 === 0 ? 1150 : 280;
    return {
      day: cd.day,
      currentCumulative: Math.round(runCur),
      previousCumulative: Math.round(runPrev),
    };
  });

  // Category -> Subcategory breakdown
  const parentBuckets: Record<string, { id: string | null; color: string; txns: Transaction[] }> = {};
  for (const t of debits) {
    const pName = t.category?.parentName || t.category?.name || 'Uncategorized';
    const pObj = t.category?.parentId ? catById(t.category.parentId) : t.category;
    if (!parentBuckets[pName]) {
      parentBuckets[pName] = {
        id: pObj?.id || null,
        color: pObj?.color || '#94A3B8',
        txns: [],
      };
    }
    parentBuckets[pName].txns.push(t);
  }

  const categoryBreakdown = Object.entries(parentBuckets)
    .map(([name, info]) => {
      const totalAmount = Math.round(info.txns.reduce((s, t) => s + effAmt(t), 0) * 100) / 100;
      const subMap: Record<string, { id: string; txns: Transaction[] }> = {};
      for (const t of info.txns) {
        if (t.category?.parentId) {
          subMap[t.category.name] = subMap[t.category.name] || { id: t.category.id, txns: [] };
          subMap[t.category.name].txns.push(t);
        }
      }
      const subcategories = Object.entries(subMap)
        .map(([sName, sInfo]) => {
          const sTotal = Math.round(sInfo.txns.reduce((s, t) => s + effAmt(t), 0) * 100) / 100;
          return {
            categoryId: sInfo.id,
            categoryName: sName,
            totalAmount: sTotal,
            transactionCount: sInfo.txns.length,
            averageAmount: Math.round(sTotal / sInfo.txns.length),
            percentageOfParent: totalAmount > 0 ? Math.round((sTotal / totalAmount) * 1000) / 10 : 0,
          };
        })
        .sort((a, b) => b.totalAmount - a.totalAmount);

      return {
        categoryId: info.id,
        categoryName: name,
        color: info.color,
        totalAmount,
        transactionCount: info.txns.length,
        percentage: netSpent > 0 ? Math.round((totalAmount / netSpent) * 1000) / 10 : 0,
        deltaVsLastMonth: null,
        subcategories,
      };
    })
    .filter((c) => c.totalAmount > 0)
    .sort((a, b) => b.totalAmount - a.totalAmount);

  // Weekday Stats (Mon=0..Sun=6)
  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const wdTotals = [0, 0, 0, 0, 0, 0, 0];
  const wdCounts = [0, 0, 0, 0, 0, 0, 0];
  const wdOccurrences = [0, 0, 0, 0, 0, 0, 0];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(yNum || 2026, (mNum || 11) - 1, d);
    const idx = (dt.getDay() + 6) % 7;
    wdOccurrences[idx]++;
    const list = byDay[d] || [];
    wdCounts[idx] += list.length;
    wdTotals[idx] += list.reduce((s, t) => s + effAmt(t), 0);
  }
  const weekdayStats = dayLabels.map((label, i) => ({
    dayLabel: label,
    totalAmount: Math.round(wdTotals[i]),
    averageAmount: wdOccurrences[i] > 0 ? Math.round(wdTotals[i] / wdOccurrences[i]) : 0,
    transactionCount: wdCounts[i],
    weekend: i >= 5,
  }));
  const weekdayAvgDaily = Math.round(weekdayStats.slice(0, 5).reduce((s, w) => s + w.averageAmount, 0) / 5);
  const weekendAvgDaily = Math.round(weekdayStats.slice(5).reduce((s, w) => s + w.averageAmount, 0) / 2);

  // Ticket Tiers
  const micro = debits.filter((t) => effAmt(t) > 0 && effAmt(t) < 200);
  const everyday = debits.filter((t) => effAmt(t) >= 200 && effAmt(t) < 1000);
  const medium = debits.filter((t) => effAmt(t) >= 1000 && effAmt(t) < 5000);
  const major = debits.filter((t) => effAmt(t) >= 5000);
  const makeTier = (label: string, hint: string, list: Transaction[]) => {
    const total = Math.round(list.reduce((s, t) => s + effAmt(t), 0) * 100) / 100;
    return {
      label,
      hint,
      count: list.length,
      totalAmount: total,
      percentage: netSpent > 0 ? Math.round((total / netSpent) * 1000) / 10 : 0,
    };
  };

  // Mode, Account, Payee Breakdown
  const modeMap: Record<string, Transaction[]> = {};
  const accMap: Record<string, Transaction[]> = {};
  const payeeMap: Record<string, Transaction[]> = {};
  for (const t of debits) {
    if (effAmt(t) <= 0) continue;
    modeMap[t.paymentMode] = modeMap[t.paymentMode] || [];
    modeMap[t.paymentMode].push(t);
    accMap[t.accountId] = accMap[t.accountId] || [];
    accMap[t.accountId].push(t);
    const pKey = t.payeeName || t.payeeVpa || t.rawDescription;
    payeeMap[pKey] = payeeMap[pKey] || [];
    payeeMap[pKey].push(t);
  }

  const modeBreakdown = Object.entries(modeMap)
    .map(([mode, list]) => {
      const total = Math.round(list.reduce((s, t) => s + effAmt(t), 0) * 100) / 100;
      return {
        paymentMode: mode as Transaction['paymentMode'],
        totalAmount: total,
        transactionCount: list.length,
        percentage: netSpent > 0 ? Math.round((total / netSpent) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.totalAmount - a.totalAmount);

  const accountBreakdown = Object.entries(accMap)
    .map(([id, list]) => ({
      accountId: id,
      accountName: list[0].accountName || 'ICICI Account',
      bankName: list[0].bankName || 'ICICI Bank',
      totalSpent: Math.round(list.reduce((s, t) => s + effAmt(t), 0) * 100) / 100,
      transactionCount: list.length,
    }))
    .sort((a, b) => b.totalSpent - a.totalSpent);

  const topPayees = Object.entries(payeeMap)
    .map(([name, list]) => ({
      payeeName: name,
      totalAmount: Math.round(list.reduce((s, t) => s + effAmt(t), 0) * 100) / 100,
      transactionCount: list.length,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, 6);

  const repeatHabits = Object.entries(payeeMap)
    .filter(([, list]) => list.length >= 2)
    .map(([name, list]) => {
      const total = Math.round(list.reduce((s, t) => s + effAmt(t), 0) * 100) / 100;
      return {
        payeeName: name,
        count: list.length,
        averageAmount: Math.round(total / list.length),
        totalAmount: total,
      };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    month,
    totalSpent: Math.round(netSpent * 100) / 100,
    grossSpent: Math.round(grossSpent * 100) / 100,
    reimbursedTotal,
    pendingSplitTotal,
    dailyAverage: effectiveDays > 0 ? Math.round(netSpent / effectiveDays) : 0,
    deltaVsLastMonth: null,
    activeDaysCount: effectiveDays,
    zeroSpendDaysCount,
    bestZeroSpendStreak,
    microSpendCount: micro.length,
    microSpendTotal: Math.round(micro.reduce((s, t) => s + effAmt(t), 0) * 100) / 100,
    weekendAvgDaily,
    weekdayAvgDaily,
    uncategorizedCount,
    investmentsCategoryId: 'cat-invest',
    investedOut,
    investmentWithdrawn,
    netInvested: investedOut - investmentWithdrawn,
    categoryBreakdown,
    cumulativeSeries,
    calendarDays,
    weekdayStats,
    ticketTiers: [
      makeTier('Micro (< ₹200)', 'Chai, snacks, quick UPI', micro),
      makeTier('Everyday (₹200 – ₹999)', 'Food delivery, fuel, groceries', everyday),
      makeTier('Medium (₹1k – ₹4.9k)', 'Shopping, outings', medium),
      makeTier('Major (₹5,000+)', 'Rent, large bills, trips', major),
    ],
    repeatHabits,
    modeBreakdown,
    accountBreakdown,
    topPayees,
  };
}

export async function handleMockRequest<T>(endpoint: string, options?: RequestInit): Promise<T> {
  await new Promise((r) => setTimeout(r, 85));

  const method = (options?.method || 'GET').toUpperCase();
  const [path, queryStr] = endpoint.split('?');
  const params = new URLSearchParams(queryStr || '');
  const body = options?.body && typeof options.body === 'string' ? JSON.parse(options.body) : null;

  // Accounts
  if (path === '/accounts' && method === 'GET') {
    return [...mockAccounts] as T;
  }
  if (path === '/accounts' && method === 'POST') {
    const created: Account = {
      id: `acc-${Date.now()}`,
      name: body.name,
      bankName: body.bankName,
      accountNumberLast4: body.accountNumberLast4,
      accountType: body.accountType,
      currency: body.currency || 'INR',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    mockAccounts = [...mockAccounts, created];
    return created as T;
  }
  if (path.startsWith('/accounts/') && path.endsWith('/mapping')) {
    return {} as T;
  }
  if (path.startsWith('/accounts/') && method === 'PUT') {
    const id = path.split('/')[2];
    mockAccounts = mockAccounts.map((a) => (a.id === id ? { ...a, ...body, updatedAt: new Date().toISOString() } : a));
    return mockAccounts.find((a) => a.id === id) as T;
  }
  if (path.startsWith('/accounts/') && method === 'DELETE') {
    const id = path.split('/')[2];
    mockAccounts = mockAccounts.filter((a) => a.id !== id);
    return {} as T;
  }

  // Categories
  if (path === '/categories' && method === 'GET') {
    return [...mockCategories] as T;
  }
  if (path === '/categories' && method === 'POST') {
    const parent = body.parentId ? catById(body.parentId) : undefined;
    const created: Category = {
      id: `cat-${Date.now()}`,
      name: body.name,
      color: body.color || '#64748B',
      icon: body.icon || 'Tag',
      isSystem: false,
      parentId: parent?.id || null,
      parentName: parent?.name || null,
      createdAt: new Date().toISOString(),
    };
    mockCategories = [...mockCategories, created];
    return created as T;
  }

  // Dashboard
  if (path === '/dashboard/available-months') {
    return ['2026-11', '2026-10', '2026-09'] as T;
  }
  if (path === '/dashboard/summary') {
    const month = params.get('month') || '2026-11';
    const accId = params.get('accountId') || undefined;
    const excludeTransfers = params.get('excludeTransfers') !== 'false';
    const excludeInvestments = params.get('excludeInvestments') !== 'false';
    const ins = buildMockInsights(month, accId, excludeTransfers, excludeInvestments);
    const txns = getMockAnalyticsTxns(month, accId, excludeTransfers).filter(
      (t) => !excludeInvestments || (t.category?.parentName !== 'Investments' && t.category?.name !== 'Investments')
    );
    const totalReceived = txns
      .filter((t) => t.direction === 'CREDIT' && !t.isReimbursement)
      .reduce((s, t) => s + t.amount, 0);
    const netSavings = totalReceived - ins.totalSpent;
    return {
      month,
      totalSpent: ins.totalSpent,
      grossSpent: ins.grossSpent,
      reimbursedTotal: ins.reimbursedTotal,
      pendingSplitTotal: ins.pendingSplitTotal,
      totalReceived,
      netSavings,
      savingsRate: totalReceived > 0 ? Math.round((netSavings / totalReceived) * 1000) / 10 : 0,
      totalTransactions: txns.length,
    } as T;
  }
  if (path === '/dashboard/insights') {
    return buildMockInsights(
      params.get('month') || '2026-11',
      params.get('accountId') || undefined,
      params.get('excludeTransfers') !== 'false',
      params.get('excludeInvestments') !== 'false'
    ) as T;
  }
  if (path === '/dashboard/monthly-trend') {
    const accId = params.get('accountId') || undefined;
    const excludeTransfers = params.get('excludeTransfers') !== 'false';
    const excludeInvestments = params.get('excludeInvestments') !== 'false';
    const nov = buildMockInsights('2026-11', accId, excludeTransfers, excludeInvestments);
    const novTxns = getMockAnalyticsTxns('2026-11', accId, excludeTransfers).filter(
      (t) => !excludeInvestments || (t.category?.parentName !== 'Investments' && t.category?.name !== 'Investments')
    );
    const novRec = novTxns
      .filter((t) => t.direction === 'CREDIT' && !t.isReimbursement)
      .reduce((s, t) => s + t.amount, 0);
    return [
      { month: '2026-06', spent: 11400, received: 46000, netSavings: 34600 },
      { month: '2026-07', spent: 13200, received: 46000, netSavings: 32800 },
      { month: '2026-08', spent: 9850, received: 48500, netSavings: 38650 },
      { month: '2026-09', spent: 14100, received: 48500, netSavings: 34400 },
      { month: '2026-10', spent: 12264.7, received: 48500, netSavings: 36235.3 },
      { month: '2026-11', spent: nov.totalSpent, received: novRec, netSavings: novRec - nov.totalSpent },
    ] as T;
  }

  // Transactions
  if (path === '/transactions' && method === 'GET') {
    const reimbMap = computeReimbursedMap();
    let list = mockTransactions.map((t) => hydrateTxn(t, reimbMap));
    const search = params.get('search')?.toLowerCase();
    const accountId = params.get('accountId');
    const categoryId = params.get('categoryId');
    const importBatchId = params.get('importBatchId');
    const mode = params.get('paymentMode');
    const dir = params.get('direction');
    const startDate = params.get('startDate');
    const endDate = params.get('endDate');
    const needsLabeling = params.get('needsLabeling') === 'true';

    if (search) {
      list = list.filter(
        (t) =>
          (t.payeeName || '').toLowerCase().includes(search) ||
          (t.payeeVpa || '').toLowerCase().includes(search) ||
          (t.userNotes || '').toLowerCase().includes(search) ||
          t.rawDescription.toLowerCase().includes(search)
      );
    }
    if (accountId) list = list.filter((t) => t.accountId === accountId);
    if (importBatchId) list = list.filter((t) => t.importBatchId === importBatchId);
    if (categoryId) {
      list = list.filter((t) => t.category?.id === categoryId || t.category?.parentId === categoryId);
    }
    if (mode) list = list.filter((t) => t.paymentMode === mode);
    if (dir) list = list.filter((t) => t.direction === dir);
    if (startDate) list = list.filter((t) => t.transactionDate >= startDate);
    if (endDate) list = list.filter((t) => t.transactionDate <= endDate);
    if (needsLabeling) list = list.filter((t) => !t.isCategorized);

    const page = Number(params.get('page') || 0);
    const size = Number(params.get('size') || 15);
    const slice = list.slice(page * size, (page + 1) * size);
    return {
      content: slice,
      totalElements: list.length,
      totalPages: Math.max(1, Math.ceil(list.length / size)),
      number: page,
      size,
    } as T;
  }
  if (path.startsWith('/transactions/') && method === 'PATCH') {
    const id = path.split('/')[2];
    const existing = mockTransactions.find((t) => t.id === id);
    if (existing && body.personalShareAmount !== undefined && body.clearPersonalShare !== true) {
      if (existing.direction !== 'DEBIT') {
        throw new Error('Personal share can only be set on outgoing (DEBIT) expenses.');
      }
      if (body.personalShareAmount < 0 || body.personalShareAmount > existing.amount) {
        throw new Error('Personal share must be between ₹0 and the total expense amount.');
      }
    }
    const cat = body.categoryId ? catById(body.categoryId) : undefined;
    mockTransactions = mockTransactions.map((t) => {
      if (t.id !== id) return t;
      const nextShare =
        body.clearPersonalShare === true
          ? null
          : body.personalShareAmount !== undefined
            ? body.personalShareAmount
            : t.personalShareAmount;
      const nextReimbursesId =
        body.clearReimbursesLink === true
          ? null
          : body.reimbursesTransactionId !== undefined
            ? body.reimbursesTransactionId
            : t.reimbursesTransactionId;
      const nextIsReimb =
        body.isReimbursement !== undefined
          ? body.isReimbursement
          : body.clearReimbursesLink === true
            ? false
            : body.reimbursesTransactionId
              ? true
              : t.isReimbursement;
      return {
        ...t,
        category: cat ?? t.category,
        isCategorized: cat ? true : t.isCategorized,
        userNotes: body.userNotes !== undefined ? body.userNotes : t.userNotes,
        payeeName: body.payeeName !== undefined ? body.payeeName : t.payeeName,
        personalShareAmount: nextShare,
        reimbursesTransactionId: nextReimbursesId,
        isReimbursement: Boolean(nextIsReimb),
      };
    });
    const updated = mockTransactions.find((t) => t.id === id)!;
    return hydrateTxn(updated, computeReimbursedMap()) as T;
  }
  if (path === '/transactions/bulk-categorize' && method === 'POST') {
    const ids: string[] = body.transactionIds || [];
    const cat = catById(body.categoryId);
    mockTransactions = mockTransactions.map((t) =>
      ids.includes(t.id) && cat ? { ...t, category: cat, isCategorized: true } : t
    );
    return { updatedCount: ids.length } as T;
  }

  // Labeling Queue
  if (path === '/labeling-queue' && method === 'GET') {
    const unmapped = mockTransactions.filter((t) => !t.isCategorized);
    return unmapped.map((t) => ({
      payeeIdentifier: (t.payeeVpa || t.payeeName || t.rawDescription).toLowerCase(),
      samplePayeeName: t.payeeName || t.rawDescription,
      sampleVpa: t.payeeVpa || '',
      sampleNotes: t.userNotes || '',
      transactionCount: 1,
      totalAmount: t.amount,
      sampleTransactionId: t.id,
    })) as T;
  }
  if (path === '/labeling-queue/ai-suggest' && method === 'POST') {
    return {
      'thirdwave@okaxis': { categoryName: 'Dine Out & Cafes', confidence: 0.94, reasoning: 'Specialty coffee shop' },
      'uber@axisbank': { categoryName: 'Cabs & Auto', confidence: 0.97, reasoning: 'Cab ride service' },
      'apple media services': { categoryName: 'Subscriptions', confidence: 0.92, reasoning: 'Recurring iCloud storage' },
    } as T;
  }
  if (path === '/labeling-queue/resolve' && method === 'POST') {
    const cat = catById(body.targetCategoryId);
    const pat = (body.matchPattern || '').toLowerCase();
    mockTransactions = mockTransactions.map((t) => {
      const match =
        (t.payeeVpa && t.payeeVpa.toLowerCase() === pat) ||
        (t.payeeName && t.payeeName.toLowerCase().includes(pat)) ||
        t.rawDescription.toLowerCase().includes(pat);
      if (!match || !cat) return t;
      return {
        ...t,
        category: cat,
        payeeName: body.friendlyPayeeLabel || t.payeeName,
        isCategorized: true,
      };
    });
    if (body.createRule && cat) {
      mockRules = [
        {
          id: `rule-${Date.now()}`,
          ruleName: body.friendlyPayeeLabel || body.matchPattern,
          priority: 50,
          matchType: body.matchType,
          matchPattern: body.matchPattern,
          conditionLogic: 'ALL',
          conditions: [],
          targetCategory: cat,
          payeeLabel: body.friendlyPayeeLabel,
          isActive: true,
        },
        ...mockRules,
      ];
    }
    return { updatedCount: 1 } as T;
  }

  // Rules
  if (path === '/rules' && method === 'GET') {
    return [...mockRules] as T;
  }
  if (path === '/rules/preview' && method === 'POST') {
    const matched = mockTransactions.filter((t) => matchesMockRule(t, body));
    const reimbMap = computeReimbursedMap();
    const res: RulePreviewResponse = {
      totalMatches: matched.length,
      uncategorizedMatches: matched.filter((t) => !t.isCategorized).length,
      sampleTransactions: matched.slice(0, 6).map((t) => hydrateTxn(t, reimbMap)),
    };
    return res as T;
  }
  if (path === '/rules' && method === 'POST') {
    const cat = catById(body.targetCategoryId)!;
    const acc = body.accountId ? mockAccounts.find((a) => a.id === body.accountId) : undefined;
    const conds: RuleCondition[] = body.conditions || [];
    const created: CategorizationRule = {
      id: `rule-${Date.now()}`,
      ruleName: body.ruleName || null,
      priority: body.priority ?? 100,
      matchType: body.matchType || 'KEYWORD_CONTAINS',
      matchPattern: body.matchPattern || conds[0]?.value || acc?.name || 'Custom Rule',
      accountId: acc?.id || null,
      accountName: acc?.name || null,
      direction: body.direction || null,
      paymentMode: body.paymentMode || null,
      minAmount: body.minAmount ?? null,
      maxAmount: body.maxAmount ?? null,
      conditionLogic: body.conditionLogic || 'ALL',
      conditions: conds,
      targetCategory: cat,
      payeeLabel: body.payeeLabel || null,
      markAsReimbursement: Boolean(body.markAsReimbursement),
      isActive: body.isActive ?? true,
    };
    mockRules = [...mockRules, created].sort((a, b) => a.priority - b.priority);
    mockTransactions = mockTransactions.map((t) => {
      if ((body.overwriteExisting || !t.isCategorized) && created.isActive && matchesMockRule(t, created)) {
        return {
          ...t,
          category: cat,
          payeeName: created.payeeLabel || t.payeeName,
          isReimbursement: created.markAsReimbursement && t.direction === 'CREDIT' ? true : t.isReimbursement,
          isCategorized: true,
        };
      }
      return t;
    });
    return created as T;
  }
  if (path.startsWith('/rules/') && path.endsWith('/apply') && method === 'POST') {
    const id = path.split('/')[2];
    const rule = mockRules.find((r) => r.id === id);
    const includeCategorized = params.get('includeCategorized') === 'true';
    let updatedCount = 0;
    if (rule && rule.isActive) {
      mockTransactions = mockTransactions.map((t) => {
        if ((includeCategorized || !t.isCategorized) && matchesMockRule(t, rule)) {
          updatedCount++;
          return {
            ...t,
            category: rule.targetCategory,
            payeeName: rule.payeeLabel || t.payeeName,
            isReimbursement: rule.markAsReimbursement && t.direction === 'CREDIT' ? true : t.isReimbursement,
            isCategorized: true,
          };
        }
        return t;
      });
    }
    return { updatedCount, message: `Applied rule to ${updatedCount} transactions.` } as T;
  }
  if (path.startsWith('/rules/') && method === 'PUT') {
    const id = path.split('/')[2];
    const cat = catById(body.targetCategoryId)!;
    const acc = body.accountId ? mockAccounts.find((a) => a.id === body.accountId) : undefined;
    const conds: RuleCondition[] = body.conditions || [];
    mockRules = mockRules.map((r) =>
      r.id === id
        ? {
            ...r,
            ruleName: body.ruleName ?? null,
            priority: body.priority,
            matchType: body.matchType || 'KEYWORD_CONTAINS',
            matchPattern: body.matchPattern || conds[0]?.value || acc?.name || 'Custom Rule',
            accountId: acc?.id || null,
            accountName: acc?.name || null,
            direction: body.direction || null,
            paymentMode: body.paymentMode || null,
            minAmount: body.minAmount ?? null,
            maxAmount: body.maxAmount ?? null,
            conditionLogic: body.conditionLogic || 'ALL',
            conditions: conds,
            targetCategory: cat,
            payeeLabel: body.payeeLabel ?? null,
            markAsReimbursement: Boolean(body.markAsReimbursement),
            isActive: body.isActive,
          }
        : r
    );
    return mockRules.find((r) => r.id === id) as T;
  }
  if (path.startsWith('/rules/') && method === 'DELETE') {
    const id = path.split('/')[2];
    mockRules = mockRules.filter((r) => r.id !== id);
    return {} as T;
  }
  if (path === '/rules/apply-retroactive' && method === 'POST') {
    let count = 0;
    mockTransactions = mockTransactions.map((t) => {
      if (t.isCategorized) return t;
      const match = mockRules.find((r) => r.isActive && matchesMockRule(t, r));
      if (!match) return t;
      count++;
      return {
        ...t,
        category: match.targetCategory,
        payeeName: match.payeeLabel || t.payeeName,
        isReimbursement: match.markAsReimbursement && t.direction === 'CREDIT' ? true : t.isReimbursement,
        isCategorized: true,
      };
    });
    return { updatedCount: count } as T;
  }

  // Imports & Batch History
  if (path === '/imports/batches' && method === 'GET') {
    const accFilter = params.get('accountId');
    return mockImportBatches
      .filter((b) => !accFilter || b.accountId === accFilter)
      .map((b) => ({
        ...b,
        activeTransactionCount: mockTransactions.filter((t) => t.importBatchId === b.id).length,
      })) as T;
  }
  if (path.startsWith('/imports/batches/') && method === 'DELETE') {
    const batchId = path.split('/')[3];
    const target = mockImportBatches.find((b) => b.id === batchId);
    const before = mockTransactions.length;
    const removedIds = new Set(mockTransactions.filter((t) => t.importBatchId === batchId).map((t) => t.id));
    mockTransactions = mockTransactions
      .filter((t) => t.importBatchId !== batchId)
      .map((t) =>
        t.reimbursesTransactionId && removedIds.has(t.reimbursesTransactionId)
          ? { ...t, reimbursesTransactionId: null }
          : t
      );
    const deleted = before - mockTransactions.length;
    mockImportBatches = mockImportBatches.filter((b) => b.id !== batchId);
    return {
      batchId,
      fileName: target?.fileName || 'statement',
      deletedTransactions: deleted,
      message: `Rolled back '${target?.fileName || 'statement'}' and removed ${deleted} transactions.`,
    } as T;
  }
  if (path === '/imports/inspect') {
    return [
      'S No.',
      'Value Date',
      'Transaction Date',
      'Cheque Number',
      'Transaction Remarks',
      'Withdrawal Amount(INR)',
      'Deposit Amount(INR)',
    ] as T;
  }
  if (path === '/imports/preview') {
    const preview: ImportPreviewResponse = {
      totalRowsDetected: 15,
      newRowsCount: 12,
      duplicateRowsCount: 3,
      balanceCheckAvailable: true,
      balanceMismatchCount: 0,
      previewRows: [
        {
          rowNumber: 14,
          transactionDate: '2026-11-02',
          rawDescription: 'UPI/Shyam ras/XX8382@ybl/momo/YES BANK L/667272819475/ICI410eff52',
          amount: 120,
          direction: 'DEBIT',
          paymentMode: 'UPI',
          payeeName: 'Shyam ras',
          payeeVpa: 'XX8382@ybl',
          userRemark: 'momo',
          dedupeHash: 'demo-1',
          isDuplicate: false,
        },
        {
          rowNumber: 15,
          transactionDate: '2026-11-03',
          rawDescription: 'UPI/Blinkit/XX.rzp@hdfcban/Pay via Ra/HDFC BANK/210125828655/UPI33c4afd',
          amount: 228,
          direction: 'DEBIT',
          paymentMode: 'UPI',
          payeeName: 'Blinkit',
          payeeVpa: 'XX.rzp@hdfcban',
          userRemark: 'Pay via Ra',
          dedupeHash: 'demo-2',
          isDuplicate: true,
        },
      ],
    };
    return preview as T;
  }
  if (path === '/imports/confirm') {
    const newBatch: ImportBatch = {
      id: `batch-${Date.now()}`,
      accountId: 'acc-icici-1',
      accountName: 'ICICI Salary',
      bankName: 'ICICI Bank',
      accountNumberLast4: '3037',
      fileName: 'Uploaded_ICICI_Statement.xlsx',
      totalRows: 15,
      importedRows: 12,
      duplicateRows: 3,
      activeTransactionCount: 12,
      startDate: '2026-11-01',
      endDate: '2026-11-28',
      importedAt: new Date().toISOString(),
    };
    mockImportBatches = [newBatch, ...mockImportBatches];
    return { totalRows: 15, importedRows: 12, duplicateRows: 3, batchId: newBatch.id } as T;
  }

  return {} as T;
}
