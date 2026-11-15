import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Building2, Trash2, CheckCircle2, ShieldCheck, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Account, AccountType } from '../types';

export const AccountsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [showAddModal, setShowAddModal] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('ICICI Bank');
  const [accountNumberLast4, setAccountNumberLast4] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('SAVINGS');
  const [currency] = useState('INR');
  const [errorMsg, setErrorMsg] = useState('');

  // 1. Fetch Accounts
  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

  // 2. Add Account Mutation
  const addAccountMutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('Account name is required');
      if (!bankName.trim()) throw new Error('Bank name is required');
      if (!/^\d{4}$/.test(accountNumberLast4)) {
        throw new Error('Last 4 digits must be exactly 4 numeric digits');
      }

      return apiFetch('/accounts', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          bankName: bankName.trim(),
          accountNumberLast4: accountNumberLast4.trim(),
          accountType,
          currency,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setShowAddModal(false);
      setName('');
      setAccountNumberLast4('');
      setErrorMsg('');
    },
    onError: (err: any) => {
      setErrorMsg(err.message || 'Failed to create account');
    },
  });

  // 3. Delete Account Mutation
  const deleteAccountMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/accounts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Bank Accounts</h1>
          <p className="text-sm text-slate-400">
            Manage your connected bank accounts (e.g. ICICI Bank, Bank of India) and their statement sources.
          </p>
        </div>
        <button
          onClick={() => {
            setErrorMsg('');
            setShowAddModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-medium rounded-lg text-sm transition-colors shadow-lg shadow-emerald-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Account
        </button>
      </div>

      {/* Account Cards */}
      {isLoading ? (
        <div className="py-12 text-center text-slate-500 text-sm">Loading accounts...</div>
      ) : accounts.length === 0 ? (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center">
          <Building2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="font-semibold text-slate-100">No Bank Accounts Added Yet</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1 mb-4">
            Add your ICICI Bank, Bank of India, or other accounts to start tracking your bank statements.
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 bg-emerald-500 text-slate-950 font-bold text-xs rounded-lg hover:bg-emerald-600 transition-colors cursor-pointer"
          >
            Create Your First Account
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {accounts.map((acc) => {
            const isIcici = acc.bankName.toLowerCase().includes('icici');
            const isBoi = acc.bankName.toLowerCase().includes('india');

            return (
              <div
                key={acc.id}
                className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 relative overflow-hidden group hover:border-slate-700 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-3 rounded-xl border ${
                        isIcici
                          ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                          : isBoi
                          ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                      }`}
                    >
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-100">{acc.name}</h3>
                      <p className="text-xs text-slate-400">
                        {acc.bankName} &bull; &bull;&bull;&bull;&bull; {acc.accountNumberLast4}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
                      {acc.accountType}
                    </span>
                    <button
                      onClick={() => {
                        if (confirm(`Are you sure you want to delete ${acc.name}?`)) {
                          deleteAccountMutation.mutate(acc.id);
                        }
                      }}
                      className="p-1 text-slate-500 hover:text-rose-400 transition-colors cursor-pointer"
                      title="Delete Account"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
                  <div className="flex items-center gap-1.5 text-emerald-400/90 font-mono text-[11px]">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Currency: {acc.currency}</span>
                  </div>
                  <span className="text-slate-500">Ready for Import</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Account Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-emerald-400" />
                Add Bank Account
              </h3>
              <button
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs">
                {errorMsg}
              </div>
            )}

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-400 mb-1 font-medium">Account Friendly Name</label>
                <input
                  type="text"
                  placeholder="e.g. ICICI Salary, BOI Personal"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1 font-medium">Bank Name</label>
                <input
                  type="text"
                  placeholder="e.g. ICICI Bank or Bank of India"
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Last 4 Digits</label>
                  <input
                    type="text"
                    maxLength={4}
                    placeholder="1234"
                    value={accountNumberLast4}
                    onChange={(e) => setAccountNumberLast4(e.target.value.replace(/\D/g, ''))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 font-mono text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-400 mb-1 font-medium">Account Type</label>
                  <select
                    value={accountType}
                    onChange={(e) => setAccountType(e.target.value as AccountType)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="SAVINGS">SAVINGS</option>
                    <option value="CURRENT">CURRENT</option>
                    <option value="CREDIT_CARD">CREDIT_CARD</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={addAccountMutation.isPending}
                onClick={() => addAccountMutation.mutate()}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold rounded-lg text-xs cursor-pointer shadow-sm transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                Save Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
