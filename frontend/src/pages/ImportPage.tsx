import React, { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { UploadCloud, FileSpreadsheet, CheckCircle2, ArrowRight, RefreshCw, Check } from 'lucide-react';
import { apiFetch } from '../api/client';
import { Account, AccountStatementMapping, ImportPreviewResponse } from '../types';
import { formatINR, formatDate } from '../utils/formatters';

export const ImportPage: React.FC = () => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Mapping Form State
  const [dateColumn, setDateColumn] = useState('');
  const [dateFormat, setDateFormat] = useState('dd,MM,yyyy');
  const [descriptionColumn, setDescriptionColumn] = useState('');
  const [debitColumn, setDebitColumn] = useState('');
  const [creditColumn, setCreditColumn] = useState('');
  const [balanceColumn, setBalanceColumn] = useState('');

  // Detected Headers from file
  const [detectedHeaders, setDetectedHeaders] = useState<string[]>([]);
  const [previewData, setPreviewData] = useState<ImportPreviewResponse | null>(null);
  const [importResult, setImportResult] = useState<{ total: number; imported: number; duplicates: number } | null>(null);

  // 1. Fetch Accounts
  const { data: accounts = [], isLoading: accountsLoading } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

  // 2. Inspect File Headers Mutation
  const inspectMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      return apiFetch<string[]>('/imports/inspect', {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: (headers) => {
      setDetectedHeaders(headers);
      // Auto-guess headers for ICICI
      if (headers.includes('Transaction Date')) setDateColumn('Transaction Date');
      if (headers.includes('Transaction Remarks')) setDescriptionColumn('Transaction Remarks');
      if (headers.includes('Withdrawal Amount(INR)')) setDebitColumn('Withdrawal Amount(INR)');
      if (headers.includes('Deposit Amount(INR)')) setCreditColumn('Deposit Amount(INR)');
      if (headers.includes('Balance(INR)')) setBalanceColumn('Balance(INR)');
    },
  });

  // 3. Check for Saved Mapping when account is selected
  const loadSavedMapping = async (accId: string) => {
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
      // No saved mapping yet, defaults apply
    }
  };

  // 4. Preview Mutation
  const previewMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile || !selectedAccountId) return;
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('accountId', selectedAccountId);
      formData.append(
        'mapping',
        JSON.stringify({
          dateColumn,
          dateFormat,
          descriptionColumn,
          debitColumn,
          creditColumn,
          balanceColumn,
          hasHeader: true,
        })
      );
      return apiFetch<ImportPreviewResponse>('/imports/preview', {
        method: 'POST',
        body: formData,
      });
    },
    onSuccess: (data) => {
      if (data) {
        setPreviewData(data);
        setStep(3);
      }
    },
  });

  // 5. Confirm Import Mutation
  const confirmMutation = useMutation({
    mutationFn: async () => {
      if (!selectedFile || !selectedAccountId) return;
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('accountId', selectedAccountId);
      formData.append(
        'mapping',
        JSON.stringify({
          dateColumn,
          dateFormat,
          descriptionColumn,
          debitColumn,
          creditColumn,
          balanceColumn,
          hasHeader: true,
        })
      );

      // Also persist the mapping for this account
      await apiFetch(`/accounts/${selectedAccountId}/mapping`, {
        method: 'POST',
        body: JSON.stringify({
          dateColumn,
          dateFormat,
          descriptionColumn,
          debitColumn,
          creditColumn,
          balanceColumn,
          hasHeader: true,
        }),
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
      }
    },
  });

  const handleFileSelect = (file: File) => {
    setSelectedFile(file);
    inspectMutation.mutate(file);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Import Statement</h1>
        <p className="text-sm text-slate-400">
          Upload bank statements (.csv or .xlsx) from ICICI Bank or Bank of India. Files are parsed in-memory, deduplicated, and deleted immediately.
        </p>
      </div>

      {/* Stepper Header */}
      <div className="grid grid-cols-3 gap-4 border-b border-slate-800 pb-4">
        <div className={`flex items-center gap-2 ${step >= 1 ? 'text-emerald-400' : 'text-slate-500'}`}>
          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${step >= 1 ? 'bg-emerald-500/20' : 'bg-slate-800'}`}>1</div>
          <span className="text-sm font-medium">Select &amp; Upload</span>
        </div>
        <div className={`flex items-center gap-2 ${step >= 2 ? 'text-emerald-400' : 'text-slate-500'}`}>
          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${step >= 2 ? 'bg-emerald-500/20' : 'bg-slate-800'}`}>2</div>
          <span className="text-sm font-medium">Map Columns</span>
        </div>
        <div className={`flex items-center gap-2 ${step >= 3 ? 'text-emerald-400' : 'text-slate-500'}`}>
          <div className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${step >= 3 ? 'bg-emerald-500/20' : 'bg-slate-800'}`}>3</div>
          <span className="text-sm font-medium">Preview &amp; Confirm</span>
        </div>
      </div>

      {/* SUCCESS BANNER */}
      {importResult && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-6 text-center space-y-3">
          <div className="w-12 h-12 bg-emerald-500/20 text-emerald-400 rounded-full flex items-center justify-center mx-auto">
            <Check className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-100">Import Successful!</h2>
          <p className="text-sm text-slate-300">
            Successfully imported <strong className="text-emerald-400">{importResult.imported}</strong> new transactions.
            {importResult.duplicates > 0 && (
              <span className="text-slate-400"> ({importResult.duplicates} duplicates were safely skipped).</span>
            )}
          </p>
          <button
            onClick={() => {
              setImportResult(null);
              setStep(1);
              setSelectedFile(null);
              setPreviewData(null);
            }}
            className="px-4 py-2 bg-emerald-500 text-slate-950 font-medium rounded-lg text-sm hover:bg-emerald-400 transition-colors"
          >
            Import Another File
          </button>
        </div>
      )}

      {/* STEP 1: SELECT ACCOUNT & FILE */}
      {!importResult && step === 1 && (
        <div className="space-y-6">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
            <label className="block text-sm font-medium text-slate-200">
              1. Choose Bank Account
            </label>
            {accountsLoading ? (
              <div className="text-sm text-slate-500">Loading accounts...</div>
            ) : accounts.length === 0 ? (
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                No bank accounts found. Please add an account in the Accounts tab first!
              </div>
            ) : (
              <select
                value={selectedAccountId}
                onChange={(e) => {
                  setSelectedAccountId(e.target.value);
                  loadSavedMapping(e.target.value);
                }}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="">Select an account...</option>
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.bankName} - {acc.name} (•••• {acc.accountNumberLast4})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Upload Dropzone */}
          <div className="border-2 border-dashed border-slate-800 hover:border-emerald-500/50 rounded-2xl p-10 flex flex-col items-center justify-center text-center transition-colors bg-slate-900/40">
            <UploadCloud className="w-12 h-12 text-slate-500 mb-4" />
            <h3 className="font-semibold text-slate-200">Drag &amp; drop statement file here</h3>
            <p className="text-xs text-slate-400 mt-1">Supports CSV and XLSX from ICICI &amp; Bank of India</p>
            <label className="mt-4 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-medium rounded-lg text-sm cursor-pointer transition-colors shadow-lg shadow-emerald-500/20">
              Browse File
              <input
                type="file"
                accept=".csv, .xlsx, .xls"
                className="hidden"
                onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])}
              />
            </label>
            {selectedFile && (
              <div className="mt-4 flex items-center gap-2 text-sm text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
                <FileSpreadsheet className="w-4 h-4" />
                <span>{selectedFile.name}</span>
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button
              disabled={!selectedAccountId || !selectedFile}
              onClick={() => setStep(2)}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 disabled:hover:bg-emerald-500 text-slate-950 font-medium rounded-lg text-sm transition-colors cursor-pointer"
            >
              Next: Map Columns <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: COLUMN MAPPING */}
      {!importResult && step === 2 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-6">
          <div className="flex justify-between items-center border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-100">Configure Column Mapping</h2>
              <p className="text-xs text-slate-400">Match the columns in your statement to MoneyTrail fields.</p>
            </div>
            <span className="text-xs text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
              {detectedHeaders.length} headers detected
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Date Column *</label>
              <select
                value={dateColumn}
                onChange={(e) => setDateColumn(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200"
              >
                <option value="">Select column...</option>
                {detectedHeaders.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Date Format *</label>
              <input
                type="text"
                value={dateFormat}
                onChange={(e) => setDateFormat(e.target.value)}
                placeholder="dd,MM,yyyy or dd/MM/yyyy"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-400 mb-1">Description / Narration Column *</label>
              <select
                value={descriptionColumn}
                onChange={(e) => setDescriptionColumn(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200"
              >
                <option value="">Select column...</option>
                {detectedHeaders.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Withdrawal / Debit Column</label>
              <select
                value={debitColumn}
                onChange={(e) => setDebitColumn(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200"
              >
                <option value="">(None)</option>
                {detectedHeaders.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Deposit / Credit Column</label>
              <select
                value={creditColumn}
                onChange={(e) => setCreditColumn(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-200"
              >
                <option value="">(None)</option>
                {detectedHeaders.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-800">
            <button
              onClick={() => setStep(1)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm"
            >
              Back
            </button>
            <button
              disabled={!dateColumn || !descriptionColumn || previewMutation.isPending}
              onClick={() => previewMutation.mutate()}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-slate-950 font-medium rounded-lg text-sm cursor-pointer"
            >
              {previewMutation.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
              Preview Parsed Rows <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: PREVIEW & CONFIRM */}
      {!importResult && step === 3 && previewData && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-slate-400">Total Rows Detected</span>
              <div className="text-xl font-bold text-slate-100 mt-1">{previewData.totalRowsDetected}</div>
            </div>
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-emerald-400">New Transactions</span>
              <div className="text-xl font-bold text-emerald-400 mt-1">{previewData.newRowsCount}</div>
            </div>
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4">
              <span className="text-xs text-amber-400">Duplicates Skipped</span>
              <div className="text-xl font-bold text-amber-400 mt-1">{previewData.duplicateRowsCount}</div>
            </div>
          </div>

          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex justify-between items-center">
              <h3 className="font-semibold text-sm text-slate-200">Sample Parsed Transactions (First 10)</h3>
              <span className="text-xs text-slate-400">Parsed with ICICI UPI Strategy</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3">Extracted Payee</th>
                    <th className="py-2.5 px-3">Mode</th>
                    <th className="py-2.5 px-3">Note</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {previewData.previewRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-300">{formatDate(row.transactionDate?.toString())}</td>
                      <td className="py-2.5 px-3 font-medium text-slate-200">
                        {row.payeeName || row.rawDescription.slice(0, 30)}
                        {row.payeeVpa && <div className="text-[10px] text-slate-500">{row.payeeVpa}</div>}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                          {row.paymentMode}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-400 italic">
                        {row.userRemark || '-'}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-medium whitespace-nowrap ${
                        row.direction === 'CREDIT'
                          ? 'text-emerald-400'
                          : 'text-slate-100'
                      }`}>
                        {row.direction === 'CREDIT' ? '+' : '-'} {formatINR(row.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.isDuplicate ? (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 text-[10px] border border-amber-500/20">
                            Duplicate
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] border border-emerald-500/20">
                            New
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-between pt-4 border-t border-slate-800">
            <button
              onClick={() => setStep(2)}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm"
            >
              Back to Mapping
            </button>
            <button
              disabled={confirmMutation.isPending || previewData.newRowsCount === 0}
              onClick={() => confirmMutation.mutate()}
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-40 text-slate-950 font-bold rounded-lg text-sm cursor-pointer shadow-lg shadow-emerald-500/20"
            >
              {confirmMutation.isPending ? <RefreshCw className="w-4 h-4 animate-spin" /> : null}
              Confirm &amp; Import ({previewData.newRowsCount} New)
            </button>
          </div>
        </div>
      )}

      {/* Local-First Notice */}
      <div className="flex items-start gap-3 p-4 bg-slate-900/60 border border-slate-800 rounded-xl text-xs text-slate-400">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-200">100% Local Ingestion:</strong> Your financial statement is parsed in-memory, checked against SHA-256 dedupe keys in PostgreSQL, and deleted immediately. No financial data leaves this machine.
        </div>
      </div>
    </div>
  );
};
