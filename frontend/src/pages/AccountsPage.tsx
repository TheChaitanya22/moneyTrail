import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import { Plus, Building2, Trash2, Edit2, X } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Account, AccountType } from '../types';
import { PageTransition } from '../components/ui/PageTransition';

export const AccountsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [bankName, setBankName] = useState('ICICI Bank');
  const [accountNumberLast4, setAccountNumberLast4] = useState('');
  const [accountType, setAccountType] = useState<AccountType>('SAVINGS');
  const [currency] = useState('INR');
  const [errorMsg, setErrorMsg] = useState('');

  const { data: accounts = [], isLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

  const saveAccountMutation = useMutation({
    mutationFn: async () => {
      if (!name.trim()) throw new Error('Account name is required');
      if (!bankName.trim()) throw new Error('Bank name is required');
      if (!/^\d{4}$/.test(accountNumberLast4)) {
        throw new Error('Last 4 digits must be exactly 4 numeric digits');
      }

      const payload = {
        name: name.trim(),
        bankName: bankName.trim(),
        accountNumberLast4: accountNumberLast4.trim(),
        accountType,
        currency,
      };

      if (editingId) {
        return apiFetch(`/accounts/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
      }
      return apiFetch('/accounts', { method: 'POST', body: JSON.stringify(payload) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setShowModal(false);
      setEditingId(null);
      setName('');
      setAccountNumberLast4('');
      setErrorMsg('');
    },
    onError: (err: Error) => {
      setErrorMsg(err.message || 'Failed to save account');
    },
  });

  const deleteAccountMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/accounts/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setConfirmDeleteId(null);
      setErrorMsg('');
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
    onError: (err: Error) => {
      setConfirmDeleteId(null);
      setErrorMsg(err.message || 'Failed to delete account');
    },
  });

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setBankName('ICICI Bank');
    setAccountNumberLast4('');
    setAccountType('SAVINGS');
    setErrorMsg('');
    setShowModal(true);
  };

  const openEditModal = (acc: Account) => {
    setEditingId(acc.id);
    setName(acc.name);
    setBankName(acc.bankName);
    setAccountNumberLast4(acc.accountNumberLast4);
    setAccountType(acc.accountType);
    setErrorMsg('');
    setShowModal(true);
  };

  return (
    <PageTransition className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--mt-muted)' }}>
            Connected Sources
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
            Bank Accounts
          </h1>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer mt-press"
          style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
        >
          <Plus className="w-4 h-4" /> Add Account
        </button>
      </div>

      {isLoading ? (
        <div className="py-12 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>Loading accounts...</div>
      ) : accounts.length === 0 ? (
        <div className="mt-card rounded-2xl p-12 text-center space-y-3">
          <Building2 className="w-9 h-9 mx-auto" style={{ color: 'var(--mt-muted)' }} />
          <div className="font-semibold text-sm">No Bank Accounts Yet</div>
          <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--mt-muted)' }}>
            Add your ICICI Bank account to start importing statements.
          </p>
          <button
            onClick={openAddModal}
            className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer mt-press"
            style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
          >
            Add ICICI Account
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {accounts.map((acc) => (
            <motion.div
              key={acc.id}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.16 }}
              className="mt-card mt-card-interactive rounded-2xl p-5 space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="p-2.5 rounded-xl border"
                    style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-sm">{acc.name}</h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--mt-muted)' }}>
                      {acc.bankName} &middot; &bull;&bull;&bull;&bull; {acc.accountNumberLast4}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span
                    className="text-[11px] px-2 py-0.5 rounded border font-medium"
                    style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                  >
                    {acc.accountType}
                  </span>
                  <button
                    onClick={() => openEditModal(acc)}
                    className="p-1.5 cursor-pointer mt-press"
                    style={{ color: 'var(--mt-muted)' }}
                    title="Edit Account"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setConfirmDeleteId(acc.id)}
                    className="p-1.5 cursor-pointer mt-press"
                    style={{ color: 'var(--mt-warn)' }}
                    title="Delete Account"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between text-xs"
                style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
              >
                <span>Currency: {acc.currency}</span>
                <span>Ready for ICICI statements</span>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Add / Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              className="mt-card rounded-2xl w-full max-w-md p-6 space-y-4"
              style={{ boxShadow: 'var(--mt-shadow-float)' }}
            >
              <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--mt-border)' }}>
                <h3 className="font-heading text-lg font-semibold">
                  {editingId ? 'Edit Account' : 'Add Bank Account'}
                </h3>
                <button onClick={() => setShowModal(false)} className="cursor-pointer mt-press" style={{ color: 'var(--mt-muted)' }}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              {errorMsg && (
                <div
                  className="p-3 rounded-lg border text-xs"
                  style={{ backgroundColor: 'var(--mt-warn-soft)', borderColor: 'var(--mt-warn)', color: 'var(--mt-warn)' }}
                >
                  {errorMsg}
                </div>
              )}

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Friendly Name</label>
                  <input
                    type="text"
                    placeholder="e.g. ICICI Salary"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2"
                    style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                  />
                </div>

                <div>
                  <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Bank Name</label>
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2"
                    style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Last 4 Digits</label>
                    <input
                      type="text"
                      maxLength={4}
                      placeholder="3037"
                      value={accountNumberLast4}
                      onChange={(e) => setAccountNumberLast4(e.target.value.replace(/\D/g, ''))}
                      className="w-full rounded-lg border px-3 py-2 font-mono"
                      style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                    />
                  </div>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Account Type</label>
                    <select
                      value={accountType}
                      onChange={(e) => setAccountType(e.target.value as AccountType)}
                      className="w-full rounded-lg border px-3 py-2"
                      style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                    >
                      <option value="SAVINGS">SAVINGS</option>
                      <option value="CURRENT">CURRENT</option>
                      <option value="CREDIT_CARD">CREDIT_CARD</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--mt-border)' }}>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-lg border text-xs cursor-pointer mt-press"
                  style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saveAccountMutation.isPending}
                  onClick={() => saveAccountMutation.mutate()}
                  className="px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer mt-press"
                  style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                >
                  {editingId ? 'Update' : 'Save Account'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {confirmDeleteId && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              className="mt-card rounded-2xl w-full max-w-sm p-6 space-y-4"
              style={{ boxShadow: 'var(--mt-shadow-float)' }}
            >
              <h3 className="font-heading text-lg font-semibold">Delete Account?</h3>
              <p className="text-xs" style={{ color: 'var(--mt-muted)' }}>
                This permanently removes the account and all imported transactions belonging to it.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  onClick={() => setConfirmDeleteId(null)}
                  className="px-4 py-2 rounded-lg border text-xs cursor-pointer mt-press"
                  style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                >
                  Cancel
                </button>
                <button
                  onClick={() => deleteAccountMutation.mutate(confirmDeleteId)}
                  className="px-4 py-2 rounded-lg text-xs font-medium text-white cursor-pointer mt-press"
                  style={{ backgroundColor: 'var(--mt-warn)' }}
                >
                  Delete Permanently
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
};
