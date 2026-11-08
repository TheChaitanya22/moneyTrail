import React, { useState } from 'react';
import { Tags, Sparkles, ListFilter } from 'lucide-react';

export const RulesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'queue' | 'rules' | 'categories'>('queue');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Categorization &amp; Rules</h1>
          <p className="text-sm text-slate-400">
            Train MoneyTrail to automatically categorize UPI payees and keywords, and clear unmapped payees.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('queue')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'queue'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Needs Labeling Queue
        </button>

        <button
          onClick={() => setActiveTab('rules')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'rules'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ListFilter className="w-4 h-4" />
          Active Rules
        </button>

        <button
          onClick={() => setActiveTab('categories')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'categories'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Tags className="w-4 h-4" />
          Categories
        </button>
      </div>

      {/* Tab Content */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-8 min-h-[300px] flex flex-col items-center justify-center text-center">
        {activeTab === 'queue' && (
          <div>
            <Sparkles className="w-10 h-10 text-emerald-400/60 mx-auto mb-2" />
            <h3 className="font-medium text-slate-200">Queue is Clear!</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              When statements are imported, any unmapped UPI payees or merchants will appear here for fast, one-click categorization.
            </p>
          </div>
        )}

        {activeTab === 'rules' && (
          <div>
            <ListFilter className="w-10 h-10 text-slate-600 mx-auto mb-2" />
            <h3 className="font-medium text-slate-200">Categorization Rules Engine</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              Rules are evaluated by priority to automatically assign categories and merchant labels to new transactions.
            </p>
          </div>
        )}

        {activeTab === 'categories' && (
          <div>
            <Tags className="w-10 h-10 text-slate-600 mx-auto mb-2" />
            <h3 className="font-medium text-slate-200">Default Categories Seeded</h3>
            <p className="text-xs text-slate-500 max-w-sm mt-1">
              Food, Groceries, Travel, Shopping, Bills, Rent, Entertainment, Health, Transfers, Cash, and Other.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
