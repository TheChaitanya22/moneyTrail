import React from 'react';
import { Search, Filter, ReceiptText } from 'lucide-react';

export const TransactionsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Transactions</h1>
          <p className="text-sm text-slate-400">View, search, filter, and categorize all imported bank transactions.</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search description, payee, or UPI ref..."
            className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <button className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-sm transition-colors border border-slate-700">
          <Filter className="w-4 h-4" />
          Filters
        </button>
      </div>

      {/* Table Placeholder */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl overflow-hidden min-h-[350px] flex flex-col items-center justify-center p-8 text-center">
        <ReceiptText className="w-12 h-12 text-slate-600 mb-3" />
        <h3 className="font-medium text-slate-300">No Transactions Found</h3>
        <p className="text-xs text-slate-500 max-w-sm mt-1">
          Upload bank statements in the "Import Statement" tab to populate transactions with automatic UPI parsing and deduplication.
        </p>
      </div>
    </div>
  );
};

