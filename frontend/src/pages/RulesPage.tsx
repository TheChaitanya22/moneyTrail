import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Tags, Sparkles, Plus, ListFilter, CheckCircle, RefreshCw,
  ShieldCheck, Bot
} from 'lucide-react';
import { apiFetch } from '../api/client';
import { Category, CategorizationRule, RuleMatchType } from '../types';
import { formatINR } from '../utils/formatters';

interface NeedsLabelingItem {
  payeeIdentifier: string;
  samplePayeeName: string;
  sampleVpa: string;
  sampleNotes: string;
  transactionCount: number;
  totalAmount: number;
  sampleTransactionId: string;
  suggestedCategoryName?: string;
  suggestedCategoryId?: string;
  confidence?: number;
  aiReasoning?: string;
}

export const RulesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'queue' | 'rules' | 'categories'>('queue');
  // Modals state
  const [showAddRuleModal, setShowAddRuleModal] = useState(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);

  // New Rule Form
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRuleType, setNewRuleType] = useState<RuleMatchType>('KEYWORD_CONTAINS');
  const [newRuleCategoryId, setNewRuleCategoryId] = useState('');
  const [newRuleLabel, setNewRuleLabel] = useState('');
  const [newRulePriority, setNewRulePriority] = useState(100);

  // New Category Form
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#3B82F6');
  const newCatIcon = 'Tag';

  // Selected Category per queue item for quick resolution
  const [selectedCategories, setSelectedCategories] = useState<Record<string, string>>({});
  const [friendlyLabels, setFriendlyLabels] = useState<Record<string, string>>({});

  // 1. Fetch Categories
  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  // 2. Fetch Needs Labeling Queue
  const { data: queue = [], isLoading: queueLoading } = useQuery({
    queryKey: ['labeling-queue'],
    queryFn: () => apiFetch<NeedsLabelingItem[]>('/labeling-queue'),
  });

  // 3. Fetch Active Rules
  const { data: rules = [] } = useQuery({
    queryKey: ['rules'],
    queryFn: () => apiFetch<CategorizationRule[]>('/rules'),
  });

  // 4. Resolve Queue Item Mutation
  const resolveMutation = useMutation({
    mutationFn: async ({
      pattern,
      type,
      categoryId,
      label,
    }: {
      pattern: string;
      type: RuleMatchType;
      categoryId: string;
      label?: string;
    }) => {
      return apiFetch('/labeling-queue/resolve', {
        method: 'POST',
        body: JSON.stringify({
          matchPattern: pattern,
          matchType: type,
          targetCategoryId: categoryId,
          friendlyPayeeLabel: label,
          createRule: true,
        }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  // 5. Create Rule Mutation
  const createRuleMutation = useMutation({
    mutationFn: async () => {
      return apiFetch('/rules', {
        method: 'POST',
        body: JSON.stringify({
          matchPattern: newRulePattern,
          matchType: newRuleType,
          targetCategoryId: newRuleCategoryId,
          payeeLabel: newRuleLabel || undefined,
          priority: newRulePriority,
        }),
      });
    },
    onSuccess: () => {
      setShowAddRuleModal(false);
      setNewRulePattern('');
      setNewRuleLabel('');
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });

  // 6. Create Category Mutation
  const createCategoryMutation = useMutation({
    mutationFn: async () => {
      return apiFetch('/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: newCatName,
          color: newCatColor,
          icon: newCatIcon,
        }),
      });
    },
    onSuccess: () => {
      setShowAddCategoryModal(false);
      setNewCatName('');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });

  // 7. Apply Rules Retroactively
  const applyRetroMutation = useMutation({
    mutationFn: () => apiFetch('/rules/apply-retroactive', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Categorization &amp; Rules</h1>
          <p className="text-sm text-slate-400">
            Train MoneyTrail to automatically categorize payees and keywords with 1-click rules and Gemini AI assistance.
          </p>
        </div>

        {activeTab === 'rules' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => applyRetroMutation.mutate()}
              disabled={applyRetroMutation.isPending}
              className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs transition-colors border border-slate-700 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${applyRetroMutation.isPending ? 'animate-spin' : ''}`} />
              Re-apply All Rules
            </button>
            <button
              onClick={() => setShowAddRuleModal(true)}
              className="flex items-center gap-2 px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-medium rounded-lg text-xs transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Rule
            </button>
          </div>
        )}

        {activeTab === 'categories' && (
          <button
            onClick={() => setShowAddCategoryModal(true)}
            className="flex items-center gap-2 px-4 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-medium rounded-lg text-xs transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Category
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('queue')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'queue'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          Needs Labeling Queue
          {queue.length > 0 && (
            <span className="px-1.5 py-0.2 bg-emerald-500 text-slate-950 rounded-full text-xs font-bold">
              {queue.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('rules')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'rules'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ListFilter className="w-4 h-4" />
          Active Rules ({rules.length})
        </button>

        <button
          onClick={() => setActiveTab('categories')}
          className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
            activeTab === 'categories'
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Tags className="w-4 h-4" />
          Categories ({categories.length})
        </button>
      </div>

      {/* TAB 1: NEEDS LABELING QUEUE */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          {queueLoading ? (
            <div className="text-center py-12 text-slate-500">Loading unmapped payees...</div>
          ) : queue.length === 0 ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center">
              <CheckCircle className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
              <h3 className="font-semibold text-slate-100">Queue is 100% Cleared!</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                All your imported transactions have been categorized. Any future unknown vendors will appear here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {queue.map((item) => {
                const effectiveCatId =
                  selectedCategories[item.payeeIdentifier] ||
                  item.suggestedCategoryId ||
                  (categories.length > 0 ? categories[0].id : '');

                const effectiveLabel =
                  friendlyLabels[item.payeeIdentifier] ??
                  (item.samplePayeeName || item.payeeIdentifier);

                return (
                  <div
                    key={item.payeeIdentifier}
                    className="bg-slate-900/70 border border-slate-800 hover:border-slate-700 rounded-xl p-5 transition-colors space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-slate-100 text-base">
                            {item.samplePayeeName || item.payeeIdentifier}
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 text-xs font-mono">
                            {item.transactionCount} txn{item.transactionCount > 1 ? 's' : ''}
                          </span>
                        </div>
                        {item.sampleVpa && (
                          <div className="text-xs font-mono text-emerald-400/80 mt-0.5">
                            {item.sampleVpa}
                          </div>
                        )}
                        {item.sampleNotes && (
                          <div className="text-xs text-slate-400 italic mt-0.5">
                            Note: "{item.sampleNotes}"
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-bold text-slate-100">
                          {formatINR(item.totalAmount)}
                        </div>
                        <div className="text-[11px] text-slate-500">Total Spend</div>
                      </div>
                    </div>

                    {/* Gemini AI Suggestion Banner (If available) */}
                    {item.suggestedCategoryName && (
                      <div className="flex items-center gap-2 p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-lg text-xs text-blue-300">
                        <Bot className="w-4 h-4 text-blue-400 shrink-0" />
                        <div>
                          <span>Gemini Suggestion: </span>
                          <strong className="text-blue-200">{item.suggestedCategoryName}</strong>
                          {item.aiReasoning && <span className="text-slate-400"> ({item.aiReasoning})</span>}
                        </div>
                      </div>
                    )}

                    {/* Quick Resolution Controls */}
                    <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-800/80">
                      <div className="flex-1 min-w-[200px]">
                        <label className="block text-[11px] text-slate-400 mb-1">Assign Category</label>
                        <select
                          value={effectiveCatId}
                          onChange={(e) =>
                            setSelectedCategories((prev) => ({
                              ...prev,
                              [item.payeeIdentifier]: e.target.value,
                            }))
                          }
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex-1 min-w-[200px]">
                        <label className="block text-[11px] text-slate-400 mb-1">Friendly Label (optional)</label>
                        <input
                          type="text"
                          value={effectiveLabel}
                          onChange={(e) =>
                            setFriendlyLabels((prev) => ({
                              ...prev,
                              [item.payeeIdentifier]: e.target.value,
                            }))
                          }
                          placeholder="e.g. Swiggy, Ramesh Grocery"
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div className="pt-4">
                        <button
                          disabled={resolveMutation.isPending}
                          onClick={() =>
                            resolveMutation.mutate({
                              pattern: item.sampleVpa || item.payeeIdentifier,
                              type: item.sampleVpa ? 'EXACT_VPA' : 'KEYWORD_CONTAINS',
                              categoryId: effectiveCatId,
                              label: effectiveLabel,
                            })
                          }
                          className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold rounded-lg text-xs cursor-pointer shadow-sm transition-colors"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Label &amp; Auto-Rule
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ACTIVE RULES */}
      {activeTab === 'rules' && (
        <div className="space-y-4">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="py-3 px-4">Priority</th>
                    <th className="py-3 px-4">Match Pattern</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Target Category</th>
                    <th className="py-3 px-4">Payee Label</th>
                    <th className="py-3 px-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {rules.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No categorization rules active. Create one or resolve items in the Needs Labeling Queue.
                      </td>
                    </tr>
                  ) : (
                    rules.map((rule) => (
                      <tr key={rule.id} className="hover:bg-slate-800/30">
                        <td className="py-3 px-4 font-mono font-medium text-slate-400">{rule.priority}</td>
                        <td className="py-3 px-4 font-mono text-emerald-400 font-semibold">{rule.matchPattern}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                            {rule.matchType}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className="px-2.5 py-0.5 rounded-full text-xs font-medium"
                            style={{ backgroundColor: `${rule.targetCategory?.color}20`, color: rule.targetCategory?.color }}
                          >
                            {rule.targetCategory?.name}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-300">{rule.payeeLabel || '-'}</td>
                        <td className="py-3 px-4 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 text-[10px] border border-emerald-500/20">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: CATEGORIES */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 flex items-center gap-3 hover:border-slate-700 transition-colors"
            >
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm shrink-0"
                style={{ backgroundColor: `${cat.color}20`, color: cat.color }}
              >
                {cat.name.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="font-semibold text-sm text-slate-200 truncate">{cat.name}</h4>
                <span className="text-[10px] text-slate-500 font-mono">{cat.color}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ADD RULE MODAL */}
      {showAddRuleModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-100">Create Categorization Rule</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Match Type</label>
                <select
                  value={newRuleType}
                  onChange={(e) => setNewRuleType(e.target.value as RuleMatchType)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200"
                >
                  <option value="EXACT_VPA">EXACT_VPA (Exact UPI ID match)</option>
                  <option value="VPA_CONTAINS">VPA_CONTAINS (Partial UPI ID match)</option>
                  <option value="KEYWORD_CONTAINS">KEYWORD_CONTAINS (Keyword in description/note)</option>
                  <option value="REGEX">REGEX (Regular expression)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Match Pattern *</label>
                <input
                  type="text"
                  placeholder="e.g. swiggy@icici or petrol"
                  value={newRulePattern}
                  onChange={(e) => setNewRulePattern(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Target Category *</label>
                <select
                  value={newRuleCategoryId}
                  onChange={(e) => setNewRuleCategoryId(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200"
                >
                  <option value="">Select Category...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Friendly Payee Label (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Swiggy Food"
                  value={newRuleLabel}
                  onChange={(e) => setNewRuleLabel(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Priority (1 = Highest, 100 = Standard)</label>
                <input
                  type="number"
                  value={newRulePriority}
                  onChange={(e) => setNewRulePriority(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setShowAddRuleModal(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs"
              >
                Cancel
              </button>
              <button
                disabled={!newRulePattern || !newRuleCategoryId || createRuleMutation.isPending}
                onClick={() => createRuleMutation.mutate()}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold rounded-lg text-xs"
              >
                Save &amp; Apply
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD CATEGORY MODAL */}
      {showAddCategoryModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-100">Create New Category</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 mb-1">Category Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Gym, Subscriptions"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200"
                />
              </div>

              <div>
                <label className="block text-slate-400 mb-1">Color (Hex) *</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newCatColor}
                    onChange={(e) => setNewCatColor(e.target.value)}
                    className="w-9 h-9 rounded cursor-pointer bg-transparent border-0"
                  />
                  <input
                    type="text"
                    value={newCatColor}
                    onChange={(e) => setNewCatColor(e.target.value)}
                    className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                onClick={() => setShowAddCategoryModal(false)}
                className="px-4 py-2 bg-slate-800 text-slate-300 rounded-lg text-xs"
              >
                Cancel
              </button>
              <button
                disabled={!newCatName || createCategoryMutation.isPending}
                onClick={() => createCategoryMutation.mutate()}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold rounded-lg text-xs"
              >
                Save Category
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
