import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, ReceiptText, ChevronLeft, ChevronRight,
  Edit2, Check, X, Copy, Eye, Layers, Users, ListFilter
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { Account, Category, PaymentMode, Transaction, TransactionDirection } from '../types';
import { formatINR, formatDate } from '../utils/formatters';
import { PageTransition } from '../components/ui/PageTransition';
import { CategorySelectOptions } from '../components/CategorySelectOptions';

interface PaginatedTransactions {
  content: Transaction[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const TransactionsPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchInput, setSearchInput] = useState(() => searchParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get('search') || '');
  const [selectedAccountId, setSelectedAccountId] = useState(() => searchParams.get('accountId') || '');
  const [selectedCategoryId, setSelectedCategoryId] = useState(() => searchParams.get('categoryId') || '');
  const [selectedBatchId, setSelectedBatchId] = useState(() => searchParams.get('importBatchId') || '');
  const [selectedMode, setSelectedMode] = useState<PaymentMode | ''>(() => (searchParams.get('paymentMode') as PaymentMode) || '');
  const [selectedDirection, setSelectedDirection] = useState<TransactionDirection | ''>('');
  const [needsLabelingOnly, setNeedsLabelingOnly] = useState(false);
  const [startDate, setStartDate] = useState(() => searchParams.get('startDate') || '');
  const [endDate, setEndDate] = useState(() => searchParams.get('endDate') || '');
  const [page, setPage] = useState(0);
  const [txnError, setTxnError] = useState<string | null>(null);

  const [personalShareInput, setPersonalShareInput] = useState('');
  const [linkDebitId, setLinkDebitId] = useState('');

  // Keep local filter state in sync when navigating between drill-down links while mounted
  useEffect(() => {
    const qSearch = searchParams.get('search') || '';
    const qAcc = searchParams.get('accountId') || '';
    const qCat = searchParams.get('categoryId') || '';
    const qBatch = searchParams.get('importBatchId') || '';
    const qMode = (searchParams.get('paymentMode') as PaymentMode) || '';
    const qStart = searchParams.get('startDate') || '';
    const qEnd = searchParams.get('endDate') || '';
    setSearchInput(qSearch);
    setDebouncedSearch(qSearch);
    setSelectedAccountId(qAcc);
    setSelectedCategoryId(qCat);
    setSelectedBatchId(qBatch);
    setSelectedMode(qMode);
    setStartDate(qStart);
    setEndDate(qEnd);
    setPage(0);
  }, [searchParams]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteValue, setNoteValue] = useState('');
  const [editingCatTxnId, setEditingCatTxnId] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCategoryId, setBulkCategoryId] = useState('');

  const [inspectedTxn, setInspectedTxn] = useState<Transaction | null>(null);
  const [copiedRrn, setCopiedRrn] = useState(false);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const { data: pagedData, isLoading } = useQuery({
    queryKey: [
      'transactions',
      page,
      debouncedSearch,
      selectedAccountId,
      selectedCategoryId,
      selectedBatchId,
      selectedMode,
      selectedDirection,
      needsLabelingOnly,
      startDate,
      endDate,
    ],
    queryFn: () => {
      const params = new URLSearchParams({
        page: page.toString(),
        size: '15',
        sort: 'transactionDate,desc',
      });
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (selectedAccountId) params.set('accountId', selectedAccountId);
      if (selectedCategoryId) params.set('categoryId', selectedCategoryId);
      if (selectedBatchId) params.set('importBatchId', selectedBatchId);
      if (selectedMode) params.set('paymentMode', selectedMode);
      if (selectedDirection) params.set('direction', selectedDirection);
      if (needsLabelingOnly) params.set('needsLabeling', 'true');
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);

      return apiFetch<PaginatedTransactions>(`/transactions?${params.toString()}`);
    },
  });

  // Fetch recent debits so CREDITS can be linked to an original split expense in 1 click
  const { data: recentDebitsData } = useQuery({
    queryKey: ['transactions', 'recent-debits-for-split'],
    queryFn: () => apiFetch<PaginatedTransactions>('/transactions?direction=DEBIT&size=40&sort=transactionDate,desc'),
    enabled: Boolean(inspectedTxn && inspectedTxn.direction === 'CREDIT'),
  });

  const openInspector = (t: Transaction) => {
    setInspectedTxn(t);
    setCopiedRrn(false);
    setPersonalShareInput(
      t.personalShareAmount !== undefined && t.personalShareAmount !== null
        ? String(t.personalShareAmount)
        : ''
    );
    setLinkDebitId(t.reimbursesTransactionId || '');
  };

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      categoryId?: string;
      payeeName?: string;
      userNotes?: string;
      personalShareAmount?: number;
      clearPersonalShare?: boolean;
      isReimbursement?: boolean;
      reimbursesTransactionId?: string;
      clearReimbursesLink?: boolean;
    }) => {
      const { id, ...body } = payload;
      return apiFetch<Transaction>(`/transactions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: (updated) => {
      setTxnError(null);
      setEditingCatTxnId(null);
      setEditingNoteId(null);
      if (inspectedTxn && updated && updated.id === inspectedTxn.id) {
        openInspector(updated);
      }
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
    },
    onError: (err: Error) => {
      setTxnError(err.message || 'Failed to update transaction.');
    },
  });

  const bulkMutation = useMutation({
    mutationFn: async () => {
      if (selectedIds.length === 0 || !bulkCategoryId) return;
      return apiFetch('/transactions/bulk-categorize', {
        method: 'POST',
        body: JSON.stringify({
          transactionIds: selectedIds,
          categoryId: bulkCategoryId,
        }),
      });
    },
    onSuccess: () => {
      setTxnError(null);
      setSelectedIds([]);
      setBulkCategoryId('');
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
    },
    onError: (err: Error) => {
      setTxnError(err.message || 'Bulk categorize failed.');
    },
  });

  const transactions = pagedData?.content || [];
  const totalPages = pagedData?.totalPages || 1;
  const totalElements = pagedData?.totalElements || 0;
  const allVisibleSelected = transactions.length > 0 && transactions.every((t) => selectedIds.includes(t.id));

  const toggleSelectAll = () => {
    setSelectedIds(allVisibleSelected ? [] : transactions.map((t) => t.id));
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <PageTransition className="space-y-5">
      <div>
        <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--mt-muted)' }}>
          {totalElements} records
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
          Transactions Ledger
        </h1>
      </div>

      {/* Filter Bar */}
      {txnError && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between"
          style={{ backgroundColor: 'var(--mt-warn-soft)', borderColor: 'var(--mt-warn)', color: 'var(--mt-warn)' }}
        >
          <span>{txnError}</span>
          <button onClick={() => setTxnError(null)} className="underline cursor-pointer">Dismiss</button>
        </div>
      )}

      <div className="mt-card rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--mt-muted)' }} />
            <input
              type="text"
              placeholder="Search payee, VPA, narration, note..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full rounded-lg border pl-9 pr-3 py-1.5 text-xs focus:outline-none"
              style={{
                backgroundColor: 'var(--mt-bg)',
                borderColor: 'var(--mt-border)',
                color: 'var(--mt-text)',
              }}
            />
          </div>

          <select
            value={selectedAccountId}
            onChange={(e) => { setSelectedAccountId(e.target.value); setPage(0); }}
            className="w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none"
            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
          >
            <option value="">All Accounts</option>
            {accounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name} (&bull;&bull;{acc.accountNumberLast4})
              </option>
            ))}
          </select>

          <select
            value={selectedCategoryId}
            onChange={(e) => { setSelectedCategoryId(e.target.value); setPage(0); }}
            className="w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none"
            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
          >
            <CategorySelectOptions categories={categories} placeholder="All Categories" />
          </select>

          <select
            value={selectedMode}
            onChange={(e) => { setSelectedMode(e.target.value as PaymentMode | ''); setPage(0); }}
            className="w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none"
            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
          >
            <option value="">All Modes</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="ATM">ATM</option>
            <option value="TRANSFER">Transfer</option>
            <option value="OTHER">Other</option>
          </select>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t text-xs"
          style={{ borderColor: 'var(--mt-border)' }}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {(['', 'DEBIT', 'CREDIT'] as const).map((dir) => {
              const active = selectedDirection === dir;
              return (
                <button
                  key={dir}
                  onClick={() => { setSelectedDirection(dir); setPage(0); }}
                  className="px-2.5 py-1 rounded-md font-medium border cursor-pointer mt-press"
                  style={{
                    backgroundColor: active ? 'var(--mt-accent)' : 'transparent',
                    color: active ? 'var(--mt-accent-fg)' : 'var(--mt-muted)',
                    borderColor: active ? 'var(--mt-accent)' : 'var(--mt-border)',
                  }}
                >
                  {dir === '' ? 'All' : dir === 'DEBIT' ? 'Spent' : 'Received'}
                </button>
              );
            })}

            <button
              onClick={() => { setNeedsLabelingOnly((v) => !v); setPage(0); }}
              className="ml-1 px-2.5 py-1 rounded-md font-medium border cursor-pointer mt-press"
              style={{
                backgroundColor: needsLabelingOnly ? 'var(--mt-amber-soft)' : 'transparent',
                color: needsLabelingOnly ? 'var(--mt-amber)' : 'var(--mt-muted)',
                borderColor: needsLabelingOnly ? 'var(--mt-amber)' : 'var(--mt-border)',
              }}
            >
              Uncategorized Only
            </button>

            {selectedBatchId && (
              <button
                onClick={() => {
                  setSelectedBatchId('');
                  const next = new URLSearchParams(searchParams);
                  next.delete('importBatchId');
                  setSearchParams(next);
                  setPage(0);
                }}
                className="ml-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium border cursor-pointer mt-press"
                style={{
                  backgroundColor: 'var(--mt-blue-soft)',
                  color: 'var(--mt-blue)',
                  borderColor: 'var(--mt-border)',
                }}
              >
                <span>Filtered by Import Batch</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setPage(0); }}
              className="rounded-lg border px-2 py-1 text-xs"
              style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
            />
            <span style={{ color: 'var(--mt-muted)' }}>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); setPage(0); }}
              className="rounded-lg border px-2 py-1 text-xs"
              style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
            />
          </div>
        </div>
      </div>

      {/* Animated Bulk Categorize Bar */}
      <AnimatePresence>
        {selectedIds.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs"
            style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border-strong)', boxShadow: 'var(--mt-shadow-card)' }}
          >
            <div className="flex items-center gap-2 font-medium">
              <Layers className="w-4 h-4" />
              <span>{selectedIds.length} selected</span>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={bulkCategoryId}
                onChange={(e) => setBulkCategoryId(e.target.value)}
                className="rounded-lg border px-3 py-1.5 text-xs"
                style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
              >
                <CategorySelectOptions categories={categories} placeholder="Assign category..." />
              </select>
              <button
                disabled={!bulkCategoryId || bulkMutation.isPending}
                onClick={() => bulkMutation.mutate()}
                className="px-3.5 py-1.5 rounded-lg font-medium disabled:opacity-40 cursor-pointer mt-press"
                style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
              >
                Apply
              </button>
              <button
                onClick={() => setSelectedIds([])}
                className="px-2 py-1.5 cursor-pointer"
                style={{ color: 'var(--mt-muted)' }}
              >
                Clear
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Table */}
      <div className="mt-card rounded-2xl overflow-hidden">
        {isLoading ? (
          <div className="py-16 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>Loading ledger...</div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <ReceiptText className="w-8 h-8 mx-auto" style={{ color: 'var(--mt-muted)' }} />
            <div className="text-sm font-medium">No transactions match</div>
            <p className="text-xs" style={{ color: 'var(--mt-muted)' }}>
              Import an ICICI statement or clear your filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b" style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}>
                <tr>
                  <th className="py-3 px-3 w-8">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      className="accent-current cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Payee &amp; VPA</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Note</th>
                  <th className="py-3 px-4 font-medium text-right">Amount</th>
                  <th className="py-3 px-2 w-8"></th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--mt-border)' }}>
                {transactions.map((t) => (
                  <tr
                    key={t.id}
                    className="transition-colors hover:bg-[var(--mt-surface-hover)]"
                    style={{ borderColor: 'var(--mt-border)' }}
                  >
                    <td className="py-3 px-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(t.id)}
                        onChange={() => toggleSelectRow(t.id)}
                        className="accent-current cursor-pointer"
                      />
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap font-mono-num" style={{ color: 'var(--mt-muted)' }}>
                      {formatDate(t.transactionDate)}
                    </td>

                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium truncate">
                        {t.payeeName || t.rawDescription.slice(0, 38)}
                      </div>
                      {t.payeeVpa && (
                        <div className="text-[11px] font-mono truncate" style={{ color: 'var(--mt-muted)' }}>
                          {t.payeeVpa}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 whitespace-nowrap">
                      {editingCatTxnId === t.id ? (
                        <div className="flex items-center gap-1">
                          <select
                            defaultValue={t.category?.id || ''}
                            onChange={(e) => {
                              if (e.target.value) {
                                updateMutation.mutate({ id: t.id, categoryId: e.target.value });
                              }
                            }}
                            className="rounded border px-2 py-1 text-xs"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border-strong)', color: 'var(--mt-text)' }}
                            autoFocus
                          >
                            <CategorySelectOptions categories={categories} placeholder="Select..." />
                          </select>
                          <button onClick={() => setEditingCatTxnId(null)} className="p-1 cursor-pointer" style={{ color: 'var(--mt-muted)' }}>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setEditingCatTxnId(t.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs cursor-pointer mt-press"
                          style={{
                            borderColor: 'var(--mt-border)',
                            backgroundColor: 'var(--mt-surface-soft)',
                            color: t.category ? 'var(--mt-text)' : 'var(--mt-muted)',
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: t.category ? t.category.color : 'var(--mt-muted)' }}
                          />
                          <span>
                            {t.category
                              ? t.category.parentName
                                ? `${t.category.parentName} › ${t.category.name}`
                                : t.category.name
                              : 'Uncategorized'}
                          </span>
                        </button>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-xs">
                      {editingNoteId === t.id ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={noteValue}
                            onChange={(e) => setNoteValue(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                updateMutation.mutate({ id: t.id, userNotes: noteValue });
                              }
                            }}
                            className="rounded border px-2 py-0.5 text-xs w-full"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border-strong)', color: 'var(--mt-text)' }}
                            autoFocus
                          />
                          <button onClick={() => updateMutation.mutate({ id: t.id, userNotes: noteValue })} className="p-1 cursor-pointer" style={{ color: 'var(--mt-good)' }}>
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button onClick={() => setEditingNoteId(null)} className="p-1 cursor-pointer" style={{ color: 'var(--mt-muted)' }}>
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => { setEditingNoteId(t.id); setNoteValue(t.userNotes || ''); }}
                          className="flex items-center gap-1.5 cursor-pointer group"
                          style={{ color: 'var(--mt-muted)' }}
                        >
                          <span className="truncate">{t.userNotes || 'Add note...'}</span>
                          <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                        </div>
                      )}
                    </td>

                    <td
                      className="py-3 px-4 text-right font-medium font-mono-num whitespace-nowrap"
                      style={{ color: t.direction === 'CREDIT' ? 'var(--mt-good)' : 'var(--mt-text)' }}
                    >
                      <div>
                        {t.direction === 'CREDIT' ? '+' : '-'} {formatINR(t.amount)}
                      </div>
                      {t.direction === 'DEBIT' &&
                        ((t.reimbursedAmount && t.reimbursedAmount > 0) ||
                          (t.personalShareAmount !== undefined && t.personalShareAmount !== null)) && (
                        <div className="text-[11px] font-normal mt-0.5" style={{ color: 'var(--mt-good)' }}>
                          My share {formatINR(t.effectiveAmount ?? t.amount)}
                        </div>
                      )}
                      {t.direction === 'CREDIT' && t.isReimbursement && (
                        <div className="text-[11px] font-normal mt-0.5" style={{ color: 'var(--mt-blue)' }}>
                          {t.reimbursesPayeeName ? `Split: ${t.reimbursesPayeeName}` : 'Reimbursement'}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-2 text-center">
                      <button
                        onClick={() => openInspector(t)}
                        className="p-1 cursor-pointer mt-press"
                        style={{ color: 'var(--mt-muted)' }}
                        title="Inspect raw ICICI details & splits"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div
            className="px-4 py-3 border-t flex items-center justify-between text-xs"
            style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
          >
            <span>
              Page <strong style={{ color: 'var(--mt-text)' }}>{page + 1}</strong> of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border disabled:opacity-40 cursor-pointer mt-press"
                style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border disabled:opacity-40 cursor-pointer mt-press"
                style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Animated Slide-Over Transaction Detail Drawer */}
      <AnimatePresence>
        {inspectedTxn && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => setInspectedTxn(null)}
            className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
          >
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-full p-6 overflow-y-auto space-y-5 border-l"
              style={{
                backgroundColor: 'var(--mt-surface)',
                borderColor: 'var(--mt-border)',
                boxShadow: 'var(--mt-shadow-float)',
              }}
            >
              <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--mt-border)' }}>
                <h3 className="font-heading text-lg font-semibold">Transaction Details</h3>
                <button onClick={() => setInspectedTxn(null)} className="p-1 cursor-pointer mt-press" style={{ color: 'var(--mt-muted)' }}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div
                className="p-4 rounded-xl border flex items-center justify-between"
                style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
              >
                <div>
                  <div className="text-xs" style={{ color: 'var(--mt-muted)' }}>{formatDate(inspectedTxn.transactionDate)}</div>
                  <div className="font-semibold text-sm mt-0.5">{inspectedTxn.payeeName || 'Unknown Payee'}</div>
                </div>
                <div
                  className="text-xl font-semibold font-mono-num"
                  style={{ color: inspectedTxn.direction === 'CREDIT' ? 'var(--mt-good)' : 'var(--mt-text)' }}
                >
                  {inspectedTxn.direction === 'CREDIT' ? '+' : '-'} {formatINR(inspectedTxn.amount)}
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-1" style={{ color: 'var(--mt-muted)' }}>Raw Bank Narration</div>
                  <div
                    className="p-3 rounded-lg border font-mono text-[11px] break-all"
                    style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)' }}
                  >
                    {inspectedTxn.rawDescription}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)' }}>
                    <div style={{ color: 'var(--mt-muted)' }}>Account</div>
                    <div className="font-medium mt-0.5">{inspectedTxn.accountName || 'ICICI Account'}</div>
                  </div>
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)' }}>
                    <div style={{ color: 'var(--mt-muted)' }}>Mode</div>
                    <div className="font-mono mt-0.5">{inspectedTxn.paymentMode}</div>
                  </div>
                </div>

                {inspectedTxn.payeeVpa && (
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)' }}>
                    <div style={{ color: 'var(--mt-muted)' }}>UPI VPA</div>
                    <div className="font-mono mt-0.5">{inspectedTxn.payeeVpa}</div>
                  </div>
                )}

                {inspectedTxn.upiRefNumber && (
                  <div
                    className="p-3 rounded-lg border flex items-center justify-between"
                    style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)' }}
                  >
                    <div>
                      <div style={{ color: 'var(--mt-muted)' }}>12-Digit UPI RRN</div>
                      <div className="font-mono mt-0.5">{inspectedTxn.upiRefNumber}</div>
                    </div>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(inspectedTxn.upiRefNumber || '');
                        setCopiedRrn(true);
                        setTimeout(() => setCopiedRrn(false), 1500);
                      }}
                      className="flex items-center gap-1 px-2.5 py-1 rounded border cursor-pointer mt-press"
                      style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
                    >
                      <Copy className="w-3 h-3" />
                      {copiedRrn ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                )}

                {inspectedTxn.balanceAfter !== undefined && inspectedTxn.balanceAfter !== null && (
                  <div className="p-3 rounded-lg border" style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)' }}>
                    <div style={{ color: 'var(--mt-muted)' }}>Balance After</div>
                    <div className="font-mono-num mt-0.5">{formatINR(inspectedTxn.balanceAfter)}</div>
                  </div>
                )}

                {/* Friend Splits & Reimbursements */}
                <div
                  className="p-4 rounded-xl border space-y-3"
                  style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <Users className="w-3.5 h-3.5" style={{ color: 'var(--mt-muted)' }} />
                      <span>
                        {inspectedTxn.direction === 'DEBIT'
                          ? 'Friend Split / My Share'
                          : 'Reimbursement / Payback'}
                      </span>
                    </div>
                    {inspectedTxn.direction === 'DEBIT' && (
                      <span className="font-mono-num" style={{ color: 'var(--mt-good)' }}>
                        Net You: {formatINR(inspectedTxn.effectiveAmount ?? inspectedTxn.amount)}
                      </span>
                    )}
                  </div>

                  {inspectedTxn.direction === 'DEBIT' ? (
                    <div className="space-y-2.5">
                      {(inspectedTxn.reimbursedAmount || 0) > 0 && (
                        <div className="text-[11px]" style={{ color: 'var(--mt-good)' }}>
                          Linked friend paybacks: <strong>{formatINR(inspectedTxn.reimbursedAmount || 0)}</strong>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[2, 3, 4].map((ways) => {
                          const share = Math.round((inspectedTxn.amount / ways) * 100) / 100;
                          return (
                            <button
                              key={ways}
                              type="button"
                              onClick={() => {
                                setPersonalShareInput(String(share));
                                updateMutation.mutate({ id: inspectedTxn.id, personalShareAmount: share });
                              }}
                              className="px-2.5 py-1 rounded-md border font-medium cursor-pointer mt-press"
                              style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
                            >
                              Split {ways}&times; ({formatINR(share)})
                            </button>
                          );
                        })}
                        {inspectedTxn.personalShareAmount !== undefined && inspectedTxn.personalShareAmount !== null && (
                          <button
                            type="button"
                            onClick={() => {
                              setPersonalShareInput('');
                              updateMutation.mutate({ id: inspectedTxn.id, clearPersonalShare: true });
                            }}
                            className="px-2 py-1 rounded-md cursor-pointer"
                            style={{ color: 'var(--mt-muted)' }}
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          placeholder="Custom my share (₹)"
                          value={personalShareInput}
                          onChange={(e) => setPersonalShareInput(e.target.value)}
                          className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
                          style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                        />
                        <button
                          type="button"
                          disabled={personalShareInput === '' || updateMutation.isPending}
                          onClick={() =>
                            updateMutation.mutate({
                              id: inspectedTxn.id,
                              personalShareAmount: Number(personalShareInput),
                            })
                          }
                          className="px-3 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer mt-press"
                          style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                        >
                          Save Share
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <label className="flex items-center gap-2 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={Boolean(inspectedTxn.isReimbursement)}
                          onChange={(e) =>
                            updateMutation.mutate({
                              id: inspectedTxn.id,
                              isReimbursement: e.target.checked,
                              ...(e.target.checked ? {} : { clearReimbursesLink: true }),
                            })
                          }
                          className="accent-current"
                        />
                        <span>Count as Friend Payback / Reimbursement (exclude from Income)</span>
                      </label>

                      <div>
                        <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>
                          Link to Original Expense (Optional)
                        </label>
                        <div className="flex items-center gap-2">
                          <select
                            value={linkDebitId}
                            onChange={(e) => setLinkDebitId(e.target.value)}
                            className="flex-1 rounded-lg border px-2.5 py-1.5 text-xs"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            <option value="">Not linked to specific expense</option>
                            {inspectedTxn.reimbursesTransactionId &&
                              !(recentDebitsData?.content || []).some((d) => d.id === inspectedTxn.reimbursesTransactionId) && (
                                <option value={inspectedTxn.reimbursesTransactionId}>
                                  {inspectedTxn.reimbursesPayeeName || 'Linked expense'} &middot; {formatINR(inspectedTxn.reimbursesAmount)} ({formatDate(inspectedTxn.reimbursesTransactionDate)})
                                </option>
                              )}
                            {(recentDebitsData?.content || []).map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.payeeName || d.rawDescription.slice(0, 24)} &middot; {formatINR(d.amount)} ({formatDate(d.transactionDate)})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={updateMutation.isPending}
                            onClick={() =>
                              updateMutation.mutate({
                                id: inspectedTxn.id,
                                reimbursesTransactionId: linkDebitId || undefined,
                                clearReimbursesLink: !linkDebitId,
                                isReimbursement: linkDebitId ? true : Boolean(inspectedTxn.isReimbursement),
                              })
                            }
                            className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer mt-press"
                            style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                          >
                            Save
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Shortcut to Flexible Rule Builder */}
                <button
                  type="button"
                  onClick={() => {
                    const p = new URLSearchParams({
                      tab: 'rules',
                      create: '1',
                      accountId: inspectedTxn.accountId,
                      direction: inspectedTxn.direction,
                      paymentMode: inspectedTxn.paymentMode,
                    });
                    if (inspectedTxn.payeeVpa) p.set('vpa', inspectedTxn.payeeVpa);
                    if (inspectedTxn.payeeName) p.set('payee', inspectedTxn.payeeName);
                    if (inspectedTxn.userNotes) p.set('note', inspectedTxn.userNotes);
                    navigate(`/rules?${p.toString()}`);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-medium cursor-pointer mt-press"
                  style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span>Create Auto-Rule from This Transaction</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
};
