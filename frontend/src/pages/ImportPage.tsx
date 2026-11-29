import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { UploadCloud, FileSpreadsheet, RefreshCw, Check, AlertCircle, ChevronDown, ChevronRight } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Account, AccountStatementMapping, ImportPreviewResponse } from '../types';
import { formatINR, formatDate } from '../utils/formatters';

export const ImportPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showMapper, setShowMapper] = useState(false);

  // ICICI auto-detected mapping state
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

      if (!accountId) {
        return null;
      }

      const preview = await runPreview(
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
      return preview;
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

      await apiFetch(`/accounts/${selectedAccountId}/mapping`, {
        method: 'POST',
        body: JSON.stringify(mappingPayload),
      });

      return apiFetch<{ totalRows: number; importedRows: number; duplicateRows: number }>('/imports/confirm', {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: (res) => {
      if (res) {
        setImportResult({
          total: res.totalRows,
          imported: res.importedRows,
          duplicates: res.duplicateRows,
        });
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
    try {
      const saved = await apiFetch<AccountStatementMapping>(`/accounts/${accId}/mapping`);
      if (saved && saved.dateColumn) {
        setDateColumn(saved.dateColumn);
        setDateFormat(saved.dateFormat || 'dd,MM,yyyy');
        setDescriptionColumn(saved.descriptionColumn);
        setDebitColumn(saved.debitColumn || '');
        setCreditColumn(saved.creditColumn || '');
        setBalanceColumn(saved.balanceColumn || '');
      }
    } catch {
      // Defaults apply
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
    <div className="max-w-4xl mx-auto space-y-6">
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
        <div
          className="rounded-xl border p-8 text-center space-y-3"
          style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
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
            className="px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
          >
            Import Another File
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Account Picker + Dropzone */}
          <div
            className="rounded-xl border p-5 space-y-4"
            style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
          >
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

            <div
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
                className="mt-4 px-4 py-2 rounded-lg text-xs font-medium cursor-pointer"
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
            </div>
          </div>

          {/* Collapsible Column Mapping Accordion */}
          {detectedHeaders.length > 0 && (
            <div
              className="rounded-xl border overflow-hidden"
              style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
            >
              <button
                type="button"
                onClick={() => setShowMapper((v) => !v)}
                className="w-full px-5 py-3 flex items-center justify-between text-xs font-medium cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {showMapper ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  Adjust Column Mapping ({detectedHeaders.length} headers detected)
                </span>
                <span style={{ color: 'var(--mt-muted)' }}>Auto-mapped for ICICI</span>
              </button>

              {showMapper && (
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
                    className="px-3.5 py-1.5 rounded-lg border font-medium cursor-pointer"
                    style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                  >
                    Re-Preview with Mapping
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Immediate Preview & Confirm */}
          {previewData && (
            <div className="space-y-4">
              <div
                className="grid grid-cols-3 rounded-xl border divide-x overflow-hidden"
                style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
              >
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

              <div
                className="rounded-xl border overflow-hidden"
                style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
              >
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
                        <tr key={idx} style={{ borderColor: 'var(--mt-border)' }}>
                          <td className="py-2.5 px-3 whitespace-nowrap font-mono-num" style={{ color: 'var(--mt-muted)' }}>
                            {formatDate(row.transactionDate?.toString())}
                          </td>
                          <td className="py-2.5 px-3 font-medium">
                            {row.payeeName || row.rawDescription.slice(0, 32)}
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
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                >
                  {confirmMutation.isPending && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  Import {previewData.newRowsCount} New Transactions
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
