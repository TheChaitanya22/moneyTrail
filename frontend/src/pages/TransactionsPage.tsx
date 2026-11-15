import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Search, ReceiptText, ChevronLeft, ChevronRight,
  Tag, Edit2, Check, X
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { Account, Category, PaymentMode, Transaction, TransactionDirection } from '../types';
import { formatINR, formatDate } from '../utils/formatters';

interface PaginatedTransactions {
  content: Transaction[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export const TransactionsPage: React.FC = () => {
  const queryClient = useQueryClient();

  // Filters State
  const [search, setSearch] = useState('');
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [selectedMode, setSelectedMode] = useState<PaymentMode | ''>('');
  const [selectedDirection, setSelectedDirection] = useState<TransactionDirection | ''>('');
  const [page, setPage] = useState(0);

  // Inline editing state
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteValue, setNoteValue] = useState('');
  const [editingCatTxnId, setEditingCatTxnId] = useState<string | null>(null);

  // 1. Fetch Accounts & Categories for filter dropdowns
  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  // 2. Fetch Transactions with server-side filters & pagination
  const { data: pagedData, isLoading } = useQuery({
    queryKey: [
      'transactions',
      page,
      search,
      selectedAccountId,
      selectedCategoryId,
      selectedMode,
      selectedDirection,
    ],
    queryFn: () => {
      const params = new URLSearchParams({
        page: page.toString(),
        size: '15',
        sort: 'transactionDate,desc',
      });
      if (search) params.set('search', search);
      if (selectedAccountId) params.set('accountId', selectedAccountId);
      if (selectedCategoryId) params.set('categoryId', selectedCategoryId);
      if (selectedMode) params.set('paymentMode', selectedMode);
      if (selectedDirection) params.set('direction', selectedDirection);

      return apiFetch<PaginatedTransactions>(`/transactions?${params.toString()}`);
    },
  });

  // 3. Inline Update Mutation
  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      categoryId,
      payeeName,
      userNotes,
    }: {
      id: string;
      categoryId?: string;
      payeeName?: string;
      userNotes?: string;
    }) => {
      return apiFetch(`/transactions/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ categoryId, payeeName, userNotes }),
      });
    },
    onSuccess: () => {
      setEditingCatTxnId(null);
      setEditingNoteId(null);
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
    },
  });

  const transactions = pagedData?.content || [];
  const totalPages = pagedData?.totalPages || 1;
  const totalElements = pagedData?.totalElements || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Transactions Ledger</h1>
          <p className="text-sm text-slate-400">
            {totalElements} transactions recorded. Filter, search, and edit categories inline.
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search Box */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search description, payee, UPI note..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Account Filter */}
          <div>
            <select
              value={selectedAccountId}
              onChange={(e) => {
                setSelectedAccountId(e.target.value);
                setPage(0);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">All Accounts</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} (•••• {acc.accountNumberLast4})
                </option>
              ))}
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={selectedCategoryId}
              onChange={(e) => {
                setSelectedCategoryId(e.target.value);
                setPage(0);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Payment Mode Filter */}
          <div>
            <select
              value={selectedMode}
              onChange={(e) => {
                setSelectedMode(e.target.value as PaymentMode | '');
                setPage(0);
              }}
              className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="">All Modes</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="ATM">ATM</option>
              <option value="TRANSFER">Transfer</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
        </div>

        {/* Direction Toggle Pills */}
        <div className="flex items-center gap-2 pt-1 border-t border-slate-800/60">
          <span className="text-[11px] text-slate-500">Direction:</span>
          {(['', 'DEBIT', 'CREDIT'] as const).map((dir) => (
            <button
              key={dir}
              onClick={() => {
                setSelectedDirection(dir);
                setPage(0);
              }}
              className={`px-2.5 py-0.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                selectedDirection === dir
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {dir === '' ? 'All' : dir === 'DEBIT' ? 'Spent (Debit)' : 'Received (Credit)'}
            </button>
          ))}
        </div>
      </div>

      {/* Transactions Data Table */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden shadow-sm">
        {isLoading ? (
          <div className="py-20 text-center text-slate-500 text-sm">Loading transactions...</div>
        ) : transactions.length === 0 ? (
          <div className="py-20 text-center">
            <ReceiptText className="w-12 h-12 text-slate-600 mx-auto mb-3" />
            <h3 className="font-medium text-slate-300">No Transactions Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              Upload bank statements in the "Import Statement" tab to populate your transactions.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800 font-medium">
                <tr>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Payee / Description</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Category (Click to edit)</th>
                  <th className="py-3 px-4">Note / Remark</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {transactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-800/30 transition-colors">
                    {/* Date */}
                    <td className="py-3 px-4 whitespace-nowrap text-slate-400 font-mono">
                      {formatDate(t.transactionDate)}
                    </td>

                    {/* Payee / Description */}
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-slate-200 truncate">
                        {t.payeeName || t.rawDescription.slice(0, 35)}
                      </div>
                      {t.payeeVpa && (
                        <div className="text-[10px] font-mono text-emerald-400/80 truncate">
                          {t.payeeVpa}
                        </div>
                      )}
                    </td>

                    {/* Payment Mode */}
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                        {t.paymentMode}
                      </span>
                    </td>

                    {/* Category (Inline Editable!) */}
                    <td className="py-3 px-4 whitespace-nowrap relative">
                      {editingCatTxnId === t.id ? (
                        <div className="flex items-center gap-1.5">
                          <select
                            defaultValue={t.category?.id || ''}
                            onChange={(e) => {
                              if (e.target.value) {
                                updateMutation.mutate({ id: t.id, categoryId: e.target.value });
                              }
                            }}
                            className="bg-slate-950 border border-emerald-500 rounded px-2 py-1 text-xs text-slate-200"
                            autoFocus
                          >
                            <option value="">Select...</option>
                            {categories.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => setEditingCatTxnId(null)}
                            className="p-1 text-slate-400 hover:text-slate-200"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => setEditingCatTxnId(t.id)}
                          className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium cursor-pointer hover:ring-1 hover:ring-slate-600 transition-all"
                          style={{
                            backgroundColor: t.category ? `${t.category.color}20` : '#334155',
                            color: t.category ? t.category.color : '#94A3B8',
                          }}
                        >
                          <Tag className="w-3 h-3 shrink-0" />
                          <span>{t.category ? t.category.name : 'Uncategorized'}</span>
                        </button>
                      )}
                    </td>

                    {/* User Notes (Inline Editable!) */}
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
                            className="bg-slate-950 border border-emerald-500 rounded px-2 py-0.5 text-xs text-slate-200 w-full"
                            autoFocus
                          />
                          <button
                            onClick={() => updateMutation.mutate({ id: t.id, userNotes: noteValue })}
                            className="p-1 text-emerald-400 hover:text-emerald-300"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setEditingNoteId(null)}
                            className="p-1 text-slate-400 hover:text-slate-200"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div
                          onClick={() => {
                            setEditingNoteId(t.id);
                            setNoteValue(t.userNotes || '');
                          }}
                          className="flex items-center gap-1.5 text-slate-400 hover:text-slate-200 cursor-pointer group"
                        >
                          <span className="italic truncate">{t.userNotes || 'Add note...'}</span>
                          <Edit2 className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      )}
                    </td>

                    {/* Amount */}
                    <td
                      className={`py-3 px-4 text-right font-bold font-mono whitespace-nowrap ${
                        t.direction === 'CREDIT' ? 'text-emerald-400' : 'text-slate-100'
                      }`}
                    >
                      {t.direction === 'CREDIT' ? '+' : '-'} {formatINR(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {totalPages > 1 && (
          <div className="p-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <div>
              Page <span className="text-slate-200 font-semibold">{page + 1}</span> of{' '}
              <span className="text-slate-200 font-semibold">{totalPages}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                disabled={page === 0}
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-lg cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" /> Previous
              </button>
              <button
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
                className="flex items-center gap-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 rounded-lg cursor-pointer"
              >
                Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
