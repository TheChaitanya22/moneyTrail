import React, { useState } from 'react';
import { UploadCloud, FileSpreadsheet, CheckCircle2 } from 'lucide-react';

export const ImportPage: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">Import Statement</h1>
        <p className="text-sm text-slate-400">
          Upload bank statements (.csv or .xlsx) from ICICI Bank or Bank of India. Files are parsed in-memory, deduplicated, and deleted immediately.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2 text-emerald-400">
          <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center font-bold text-xs">1</div>
          <span className="text-sm font-medium">Select &amp; Upload</span>
        </div>
        <div className="flex items-center gap-2 text-slate-500">
          <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center font-bold text-xs">2</div>
          <span className="text-sm font-medium">Map Columns</span>
        </div>
        <div className="flex items-center gap-2 text-slate-500">
          <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center font-bold text-xs">3</div>
          <span className="text-sm font-medium">Preview &amp; Confirm</span>
        </div>
      </div>

      {/* Upload Box */}
      <div className="border-2 border-dashed border-slate-800 hover:border-emerald-500/50 rounded-2xl p-10 flex flex-col items-center justify-center text-center transition-colors bg-slate-900/40">
        <UploadCloud className="w-12 h-12 text-slate-500 mb-4" />
        <h3 className="font-semibold text-slate-200">Drag &amp; drop statement file here</h3>
        <p className="text-xs text-slate-400 mt-1">Supports CSV, XLSX up to 10MB</p>
        <label className="mt-4 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-medium rounded-lg text-sm cursor-pointer transition-colors shadow-lg shadow-emerald-500/20">
          Browse File
          <input
            type="file"
            accept=".csv, .xlsx, .xls"
            className="hidden"
            onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
          />
        </label>
        {selectedFile && (
          <div className="mt-4 flex items-center gap-2 text-sm text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-lg border border-emerald-500/20">
            <FileSpreadsheet className="w-4 h-4" />
            <span>{selectedFile.name}</span>
          </div>
        )}
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-3 p-4 bg-slate-900/60 border border-slate-800 rounded-xl text-xs text-slate-400">
        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <strong className="text-slate-200">100% Local Processing:</strong> Your financial statements never leave this machine. Uploaded files are processed in-memory and permanently discarded immediately after deduplication.
        </div>
      </div>
    </div>
  );
};
