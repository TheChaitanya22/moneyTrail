import React from 'react';
import { Plus, Building2 } from 'lucide-react';

export const AccountsPage: React.FC = () => {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Bank Accounts</h1>
          <p className="text-sm text-slate-400">
            Manage your connected bank accounts (e.g. ICICI Bank, Bank of India) and their column mapping settings.
          </p>
        </div>
        <button
          onClick={() => alert('Add Account feature coming in Milestone 2!')}
          className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-medium rounded-lg text-sm transition-colors shadow-lg shadow-emerald-500/20 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Account
        </button>
      </div>

      {/* Account Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 relative overflow-hidden group hover:border-slate-700 transition-colors">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-100">ICICI Bank</h3>
                <p className="text-xs text-slate-400">Savings Account &bull; &bull;&bull;&bull;&bull; 1234</p>
              </div>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
              SAVINGS
            </span>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Currency: INR</span>
            <span className="text-slate-500">Ready for Import</span>
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 relative overflow-hidden group hover:border-slate-700 transition-colors">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-500/10 text-blue-400 rounded-xl border border-blue-500/20">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-semibold text-slate-100">Bank of India</h3>
                <p className="text-xs text-slate-400">Savings Account &bull; &bull;&bull;&bull;&bull; 5678</p>
              </div>
            </div>
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-medium">
              SAVINGS
            </span>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
            <span>Currency: INR</span>
            <span className="text-slate-500">Ready for Import</span>
          </div>
        </div>
      </div>
    </div>
  );
};
