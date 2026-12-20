import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import { UploadCloud, FileSpreadsheet, RefreshCw, Check, AlertCircle, ChevronDown, History, RotateCcw, ArrowRight } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Account, AccountStatementMapping, ImportBatch, ImportPreviewResponse } from '../types';
import { formatINR, formatDate } from '../utils/formatters';
import { PageTransition } from '../components/ui/PageTransition';

export const ImportPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showMapper, setShowMapper] = useState(false);

  const [dateColumn, setDateColumn] = useState('Transaction Date');
  const [dateFormat, setDateFormat] = useState('dd,MM,yyyy');
  const [descriptionColumn, setDescriptionColumn] = useState('Transaction Remarks');
  const [debitColumn, setDebitColumn] = useState('Withdrawal Amount(INR)');
  const [creditColumn, setCreditColumn] = useState('Deposit Amount(INR)');
  const [balanceColumn, setBalanceColumn] = useState('');

  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [previewData, setPreviewData] = useState<ImportPreviewResponse | null>(null);
  const [importResult, setImportResult] = useState<{ total: number; imported: number; duplicates: number } | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [confirmUndoId, setConfirmUndoId] = useState<string | null>(null);
  const [undoBanner, setUndoBanner] = useState<string | null>(null);

  const { data: batches = [] } = useQuery({
    queryKey: ['import-batches'],
    queryFn: () => apiFetch<ImportBatch[]>('/imports/batches'),
  });

  const undoBatchMutation = useMutation({
    mutationFn: (batchId: string) =>
      apiFetch<{ message: string; deletedTransactions: number }>(`/imports/batches/${batchId}`, { method: 'DELETE' }),
    onSuccess: (res) => {
      setConfirmUndoId(null);
      setUndoBanner(res?.message || 'Import batch rolled back.');
      queryClient.invalidateQueries({ queryKey: ['import-batches'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
    },
    onError: (err: Error) => {
      setErrorBanner(err.message || 'Failed to roll back batch.');
      setConfirmUndoId(null);
    },
  });

  const { data: accounts = [], isLoading: accountsLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: async () => {
      const list = await apiFetch<Account[]>('/accounts');
      if (list.length > 0 && !selectedAccountId) {
        setSelectedAccountId(list[0].id);
      }
      return list;
    },
  });

  const buildMappingPayload = (
    overrides?: Partial<{
      dateColumn: string;
      dateFormat: string;
      descriptionColumn: string;
      debitColumn: string;
      creditColumn: string;
      balanceColumn: string;
    }>
  ) => ({
    dateColumn: overrides?.dateColumn ?? dateColumn,
    dateFormat: overrides?.dateFormat ?? dateFormat,
    descriptionColumn: overrides?.descriptionColumn ?? descriptionColumn,
    debitColumn: overrides?.debitColumn ?? debitColumn,
    creditColumn: overrides?.creditColumn ?? creditColumn,
    balanceColumn: (overrides?.balanceColumn ?? balanceColumn) || undefined,
    hasHeader: true,
  });

  const runPreview = async (file: File, accountId: string, mappingPayload: ReturnType<typeof buildMappingPayload>) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('accountId', accountId);
    formData.append('mapping', JSON.stringify(mappingPayload));
    return apiFetch<ImportPreviewResponse>('/imports/preview', {
      method: 'POST',
      body: formData,
    });
  };

  const inspectAndAutoPreviewMutation = useMutation({
    mutationFn: async ({ file, accountId }: { file: File; accountId: string }) => {
      setErrorBanner(null);
      setPreviewData(null);

      const formData = new FormData();
      formData.append('file', file);
      const headers = await apiFetch<string[]>('/imports/inspect', {
        method: 'POST',
        body: formData,
      });

      if (headers.length === 0) {
        throw new Error('Could not detect ICICI headers in this file. Verify it is an ICICI .xlsx or .csv export.');
      }

      const nextDate = headers.includes('Transaction Date') ? 'Transaction Date' : dateColumn;
      const nextDesc = headers.includes('Transaction Remarks') ? 'Transaction Remarks' : descriptionColumn;
      const nextDebit = headers.includes('Withdrawal Amount(INR)') ? 'Withdrawal Amount(INR)' : debitColumn;
      const nextCredit = headers.includes('Deposit Amount(INR)') ? 'Deposit Amount(INR)' : creditColumn;
      const nextBalance = headers.includes('Balance(INR)') ? 'Balance(INR)' : '';

      setDetectedHeaders(headers);
      setDateColumn(nextDate);
      setDescriptionColumn(nextDesc);
      setDebitColumn(nextDebit);
      setCreditColumn(nextCredit);
      setBalanceColumn(nextBalance);

      if (!accountId) return null;

      return runPreview(
        file,
        accountId,
        buildMappingPayload({
          dateColumn: nextDate,
          descriptionColumn: nextDesc,
          debitColumn: nextDebit,
          creditColumn: nextCredit,
          balanceColumn: nextBalance,
        })
      );
    },
    onSuccess: (preview) => {
      if (preview) setPreviewData(preview);
    },
    onError: (err: Error) => {
      setErrorBanner(err.message || 'Failed to read ICICI statement.');
      setShowMapper(true);
    },
  });

  const refreshPreviewMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile || !selectedAccountId) return null;
      setErrorBanner(null);
      return runPreview(selectedFile, selectedAccountId, buildMappingPayload());
    },
    onSuccess: (preview) => {
      if (preview) setPreviewData(preview);
    },
    onError: (err: Error) => {
      setErrorBanner(err.message || 'Failed to preview rows with updated mapping.');
    },
  });

  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile || !selectedAccountId) return;
      setErrorBanner(null);
      const mappingPayload = buildMappingPayload();

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('accountId', selectedAccountId);
      formData.append('mapping', JSON.stringify(mappingPayload));

      const res = await apiFetch<{ totalRows: number; importedRows: number; duplicateRows: number }>('/imports/confirm', {
        method: 'POST',
        body: formData,
      });

      // Persist mapping only after import succeeds so failed uploads never overwrite working mappings
      await apiFetch(`/accounts/${selectedAccountId}/mapping`, {
        method: 'POST',
        body: JSON.stringify(mappingPayload),
      });

      return res;
    },
    onSuccess: (res) => {
      if (res) {
        setImportResult({
          total: res.totalRows,
          imported: res.importedRows,
          duplicates: res.duplicateRows,
        });
        queryClient.invalidateQueries({ queryKey: ['import-batches'] });
        queryClient.invalidateQueries({ queryKey: ['transactions'] });
        queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      }
    },
    onError: (err: Error) => {
      setErrorBanner(err.message || 'Failed to import statement.');
    },
  });

  const loadSavedMapping = async (accId: string) => {
    if (!accId) return;
    let effectiveMapping = buildMappingPayload();
    try {
      const saved = await apiFetch<AccountStatementMapping>(`/accounts/${accId}/mapping`);
      if (saved && saved.dateColumn) {
        setDateColumn(saved.dateColumn);
        setDateFormat(saved.dateFormat || 'dd,MM,yyyy');
        setDescriptionColumn(saved.descriptionColumn);
        setDebitColumn(saved.debitColumn || '');
        setCreditColumn(saved.creditColumn || '');
        setBalanceColumn(saved.balanceColumn || '');
        effectiveMapping = buildMappingPayload({
          dateColumn: saved.dateColumn,
          dateFormat: saved.dateFormat || 'dd,MM,yyyy',
          descriptionColumn: saved.descriptionColumn,
          debitColumn: saved.debitColumn || '',
          creditColumn: saved.creditColumn || '',
          balanceColumn: saved.balanceColumn || '',
        });
      }
    } catch {
      // Defaults apply
    }

    // Re-run preview against the newly selected account so duplicate counts are never stale
    if (selectedFile) {
      setErrorBanner(null);
      try {
        const preview = await runPreview(selectedFile, accId, effectiveMapping);
        setPreviewData(preview);
      } catch (err) {
        setPreviewData(null);
        setErrorBanner(err instanceof Error ? err.message : 'Failed to preview rows for selected account.');
      }
    }
  };

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    setImportResult(null);
    inspectAndAutoPreviewMutation.mutate({ file, accountId: selectedAccountId });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelect(file);
  };

  return (
    <PageTransition className="max-w-4xl mx-auto space-y-6">
      <div>
        <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--mt-muted)' }}>
          1-Step ICICI Ingestion
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
          Import Statement
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--mt-muted)' }}>
          Drop your ICICI .xlsx or .csv export. Extra columns (S No., Value Date, Cheque Number) are ignored automatically.
        </p>
      </div>

      {errorBanner && (
        <div
          className="flex items-start gap-2.5 p-4 rounded-xl border text-xs"
          style={{ backgroundColor: 'var(--mt-warn-soft)', borderColor: 'var(--mt-warn)', color: 'var(--mt-warn)' }}
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorBanner}</span>
        </div>
      )}

      {importResult ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mt-card rounded-2xl p-8 text-center space-y-3"
        >
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center mx-auto"
            style={{ backgroundColor: 'var(--mt-good-soft)', color: 'var(--mt-good)' }}
          >
            <Check className="w-5 h-5" />
          </div>
          <h2 className="font-heading text-xl font-semibold">Import Complete</h2>
          <p className="text-xs" style={{ color: 'var(--mt-muted)' }}>
            Imported <strong style={{ color: 'var(--mt-good)' }}>{importResult.imported}</strong> new transactions
            {importResult.duplicates > 0 ? ` (${importResult.duplicates} duplicates skipped)` : ''}.
          </p>
          <button
            onClick={() => {
              setImportResult(null);
              setSelectedFile(null);
              setPreviewData(null);
              setDetectedHeaders([]);
              setErrorBanner(null);
            }}
            className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer mt-press"
            style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
          >
            Import Another File
          </button>
        </motion.div>
      ) : (
        <div className="space-y-5">
          <div className="mt-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="text-xs font-medium">Target ICICI Account</label>
              {accountsLoading ? (
                <span className="text-xs" style={{ color: 'var(--mt-muted)' }}>Loading...</span>
              ) : accounts.length === 0 ? (
                <span className="text-xs" style={{ color: 'var(--mt-amber)' }}>
                  Add an ICICI account in the Accounts tab first.
                </span>
              ) : (
                <select
                  value={selectedAccountId}
                  onChange={(e) => {
                    setSelectedAccountId(e.target.value);
                    loadSavedMapping(e.target.value);
                  }}
                  className="rounded-lg border px-3 py-1.5 text-xs sm:w-72"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.bankName} &mdash; {acc.name} (&bull;&bull;{acc.accountNumberLast4})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <motion.div
              animate={{ scale: isDragging ? 1.015 : 1 }}
              transition={{ type: 'spring', stiffness: 400, damping: 28 }}
              onDragEnter={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={(e) => { e.preventDefault(); setIsDragging(false); }}
              onDrop={handleDrop}
              className="border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center text-center transition-colors"
              style={{
                backgroundColor: isDragging ? 'var(--mt-surface-soft)' : 'var(--mt-bg)',
                borderColor: isDragging ? 'var(--mt-accent)' : 'var(--mt-border-strong)',
              }}
            >
              <UploadCloud className="w-9 h-9 mb-3" style={{ color: 'var(--mt-muted)' }} />
              <div className="text-sm font-medium">Drop ICICI .xlsx or .csv here</div>
              <p className="text-xs mt-1" style={{ color: 'var(--mt-muted)' }}>
                Headers and dd,MM,yyyy dates are detected automatically.
              </p>
              <label
                className="mt-4 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer mt-press"
                style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
              >
                Choose File
                <input
                  type="file"
                  accept=".csv, .xlsx, .xls"
                  className="hidden"
                  onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
                />
              </label>

              {inspectAndAutoPreviewMutation.isPending && (
                <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: 'var(--mt-muted)' }}>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Parsing ICICI statement...
                </div>
              )}

              {selectedFile && !inspectAndAutoPreviewMutation.isPending && (
                <div
                  className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-md border text-xs"
                  style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" style={{ color: 'var(--mt-good)' }} />
                  <span>{selectedFile.name}</span>
                </div>
              )}
            </motion.div>
          </div>

          {detectedHeaders.length > 0 && (
            <div className="mt-card rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => setShowMapper((v) => !v)}
                className="w-full px-5 py-3 flex items-center justify-between text-xs font-medium cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <motion.span animate={{ rotate: showMapper ? 180 : 0 }} transition={{ duration: 0.2 }} className="inline-flex">
                    <ChevronDown className="w-4 h-4" />
                  </motion.span>
                  Adjust Column Mapping ({detectedHeaders.length} headers detected)
                </span>
                <span style={{ color: 'var(--mt-muted)' }}>Auto-mapped for ICICI</span>
              </button>

              <AnimatePresence initial={false}>
                {showMapper && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                    className="overflow-hidden"
                  >
                    <div className="px-5 pb-5 pt-2 border-t space-y-4 text-xs" style={{ borderColor: 'var(--mt-border)' }}>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Date Column</label>
                          <select
                            value={dateColumn}
                            onChange={(e) => setDateColumn(e.target.value)}
                            className="w-full rounded-lg border px-3 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            {detectedHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Date Format</label>
                          <input
                            type="text"
                            value={dateFormat}
                            onChange={(e) => setDateFormat(e.target.value)}
                            className="w-full rounded-lg border px-3 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Remarks / Narration Column</label>
                          <select
                            value={descriptionColumn}
                            onChange={(e) => setDescriptionColumn(e.target.value)}
                            className="w-full rounded-lg border px-3 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            {detectedHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Withdrawal Column</label>
                          <select
                            value={debitColumn}
                            onChange={(e) => setDebitColumn(e.target.value)}
                            className="w-full rounded-lg border px-3 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            <option value="">(None)</option>
                            {detectedHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Deposit Column</label>
                          <select
                            value={creditColumn}
                            onChange={(e) => setCreditColumn(e.target.value)}
                            className="w-full rounded-lg border px-3 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            <option value="">(None)</option>
                            {detectedHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </div>
                        <div>
                          <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Balance Column (Optional)</label>
                          <select
                            value={balanceColumn}
                            onChange={(e) => setBalanceColumn(e.target.value)}
                            className="w-full rounded-lg border px-3 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            <option value="">(None)</option>
                            {detectedHeaders.map((h) => <option key={h} value={h}>{h}</option>)}
                          </select>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => refreshPreviewMutation.mutate()}
                        className="px-3.5 py-1.5 rounded-lg border font-medium cursor-pointer mt-press"
                        style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                      >
                        Re-Preview with Mapping
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <AnimatePresence>
            {previewData && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="space-y-4"
              >
                <div className="mt-card grid grid-cols-3 rounded-2xl divide-x overflow-hidden">
                  <div className="p-4" style={{ borderColor: 'var(--mt-border)' }}>
                    <div className="text-xs" style={{ color: 'var(--mt-muted)' }}>Rows Detected</div>
                    <div className="text-xl font-semibold font-mono-num mt-1">{previewData.totalRowsDetected}</div>
                  </div>
                  <div className="p-4" style={{ borderColor: 'var(--mt-border)' }}>
                    <div className="text-xs" style={{ color: 'var(--mt-muted)' }}>New Transactions</div>
                    <div className="text-xl font-semibold font-mono-num mt-1" style={{ color: 'var(--mt-good)' }}>
                      {previewData.newRowsCount}
                    </div>
                  </div>
                  <div className="p-4" style={{ borderColor: 'var(--mt-border)' }}>
                    <div className="text-xs" style={{ color: 'var(--mt-muted)' }}>Duplicates Skipped</div>
                    <div className="text-xl font-semibold font-mono-num mt-1" style={{ color: 'var(--mt-amber)' }}>
                      {previewData.duplicateRowsCount}
                    </div>
                  </div>
                </div>

                {previewData.balanceCheckAvailable && (
                  <div
                    className="flex items-center justify-between px-4 py-2.5 rounded-xl border text-xs"
                    style={{
                      backgroundColor: (previewData.balanceMismatchCount || 0) > 0 ? 'var(--mt-warn-soft)' : 'var(--mt-good-soft)',
                      borderColor: (previewData.balanceMismatchCount || 0) > 0 ? 'var(--mt-warn)' : 'var(--mt-border)',
                      color: (previewData.balanceMismatchCount || 0) > 0 ? 'var(--mt-warn)' : 'var(--mt-good)',
                    }}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      {(previewData.balanceMismatchCount || 0) > 0 ? (
                        <>
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>
                            Balance check found {previewData.balanceMismatchCount} row gap{(previewData.balanceMismatchCount || 0) === 1 ? '' : 's'} — verify statement export completeness before importing.
                          </span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4 shrink-0" />
                          <span>Running balance check passed across all rows (no missing transactions detected).</span>
                        </>
                      )}
                    </span>
                  </div>
                )}

                <div className="mt-card rounded-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b flex justify-between items-center text-xs" style={{ borderColor: 'var(--mt-border)' }}>
                    <span className="font-semibold">Preview (First 10 rows)</span>
                    <span style={{ color: 'var(--mt-muted)' }}>ICICI UPI Parser</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b" style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}>
                        <tr>
                          <th className="py-2.5 px-3 font-medium">Date</th>
                          <th className="py-2.5 px-3 font-medium">Payee</th>
                          <th className="py-2.5 px-3 font-medium">Note</th>
                          <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                          <th className="py-2.5 px-3 font-medium text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y" style={{ borderColor: 'var(--mt-border)' }}>
                        {previewData.previewRows.map((row, idx) => (
                          <tr
                            key={idx}
                            style={{
                              borderColor: 'var(--mt-border)',
                              backgroundColor: row.balanceMismatch ? 'var(--mt-warn-soft)' : undefined,
                            }}
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap font-mono-num" style={{ color: 'var(--mt-muted)' }}>
                              {formatDate(row.transactionDate?.toString())}
                            </td>
                            <td className="py-2.5 px-3 font-medium">
                              <div>{row.payeeName || row.rawDescription.slice(0, 32)}</div>
                              {row.balanceMismatch && row.expectedBalance != null && (
                                <div className="text-[10px] font-mono-num mt-0.5" style={{ color: 'var(--mt-warn)' }}>
                                  Expected bal {formatINR(row.expectedBalance)} vs {formatINR(row.balanceAfter)}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 italic" style={{ color: 'var(--mt-muted)' }}>
                              {row.userRemark || '—'}
                            </td>
                            <td
                              className="py-2.5 px-3 text-right font-medium font-mono-num whitespace-nowrap"
                              style={{ color: row.direction === 'CREDIT' ? 'var(--mt-good)' : 'var(--mt-text)' }}
                            >
                              {row.direction === 'CREDIT' ? '+' : '-'} {formatINR(row.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className="px-2 py-0.5 rounded text-[11px] font-medium"
                                style={{
                                  backgroundColor: row.isDuplicate ? 'var(--mt-amber-soft)' : 'var(--mt-good-soft)',
                                  color: row.isDuplicate ? 'var(--mt-amber)' : 'var(--mt-good)',
                                }}
                              >
                                {row.isDuplicate ? 'Duplicate' : 'New'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    disabled={confirmMutation.isPending || previewData.newRowsCount === 0}
                    onClick={() => confirmMutation.mutate()}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer mt-press"
                    style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                  >
                    {confirmMutation.isPending && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                    Import {previewData.newRowsCount} New Transactions
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Import Batch History & 1-Click Undo */}
      <div className="mt-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b flex items-center justify-between gap-3" style={{ borderColor: 'var(--mt-border)' }}>
          <div className="flex items-center gap-2">
            <History className="w-4 h-4" style={{ color: 'var(--mt-muted)' }} />
            <div>
              <h2 className="text-sm font-semibold">Import Batch History</h2>
              <p className="text-xs" style={{ color: 'var(--mt-muted)' }}>
                Roll back any accidental upload cleanly in one click.
              </p>
            </div>
          </div>
          <span className="text-xs font-mono-num" style={{ color: 'var(--mt-muted)' }}>
            {batches.length} upload{batches.length === 1 ? '' : 's'}
          </span>
        </div>

        {undoBanner && (
          <div
            className="px-5 py-2.5 border-b text-xs flex items-center justify-between"
            style={{ backgroundColor: 'var(--mt-good-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-good)' }}
          >
            <span>{undoBanner}</span>
            <button onClick={() => setUndoBanner(null)} className="underline cursor-pointer">Dismiss</button>
          </div>
        )}

        {batches.length === 0 ? (
          <div className="py-10 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>
            No statement batches uploaded yet.
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--mt-border)' }}>
            {batches.map((b) => {
              const confirming = confirmUndoId === b.id;
              return (
                <div
                  key={b.id}
                  className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-[var(--mt-surface-hover)] transition-colors"
                  style={{ borderColor: 'var(--mt-border)' }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--mt-muted)' }} />
                      <span className="font-medium truncate">{b.fileName}</span>
                      <span
                        className="px-2 py-0.5 rounded text-[11px] border"
                        style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                      >
                        {b.accountName} (&bull;&bull;{b.accountNumberLast4})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3" style={{ color: 'var(--mt-muted)' }}>
                      <span className="font-mono-num">
                        <strong style={{ color: 'var(--mt-good)' }}>+{b.importedRows}</strong> imported
                        {b.duplicateRows > 0 ? ` · ${b.duplicateRows} dupes skipped` : ''}
                      </span>
                      {b.startDate && b.endDate && (
                        <span>
                          Covers {formatDate(b.startDate)} &ndash; {formatDate(b.endDate)}
                        </span>
                      )}
                      <span>Uploaded {formatDate(b.importedAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => navigate(`/transactions?importBatchId=${b.id}`)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer mt-press"
                      style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                    >
                      <span>View ({b.activeTransactionCount})</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>

                    {confirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={undoBatchMutation.isPending}
                          onClick={() => undoBatchMutation.mutate(b.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium cursor-pointer mt-press"
                          style={{ backgroundColor: 'var(--mt-warn)', color: '#FFFFFF' }}
                        >
                          <RotateCcw className="w-3 h-3" />
                          {undoBatchMutation.isPending ? 'Removing...' : 'Confirm Undo'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmUndoId(null)}
                          className="px-2 py-1.5 cursor-pointer"
                          style={{ color: 'var(--mt-muted)' }}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmUndoId(b.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-medium cursor-pointer mt-press"
                        style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-warn)' }}
                        title="Undo this import batch and remove its transactions"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Undo</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PageTransition>
  );
};
