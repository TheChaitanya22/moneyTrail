import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Tags, Sparkles, Plus, ListFilter, CheckCircle, RefreshCw,
  ShieldCheck, Bot, Trash2, Edit2, Power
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
}

interface GeminiSuggestion {
  categoryName: string;
  confidence: number;
  reasoning: string;
}

export const RulesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'queue' | 'rules' | 'categories'>('queue');

  const [showAddRuleModal, setShowAddRuleModal] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);

  const [rulePattern, setRulePattern] = useState('');
  const [ruleType, setRuleType] = useState<RuleMatchType>('KEYWORD_CONTAINS');
  const [ruleCategoryId, setRuleCategoryId] = useState('');
  const [ruleLabel, setRuleLabel] = useState('');
  const [rulePriority, setRulePriority] = useState(100);
  const [ruleActive, setRuleActive] = useState(true);

  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#C2410C');
  const [newCatParentId, setNewCatParentId] = useState('');
  const newCatIcon = 'Tag';

  const [selectedCategories, setSelectedCategories] = useState<Record<string, string>>({});
  const [friendlyLabels, setFriendlyLabels] = useState<Record<string, string>>({});
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, GeminiSuggestion>>({});

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiFetch<Category[]>('/categories'),
  });

  const parentCategories = categories.filter((c) => !c.parentId);
  const childrenByParent = categories.reduce<Record<string, Category[]>>((acc, c) => {
    if (c.parentId) {
      acc[c.parentId] = acc[c.parentId] || [];
      acc[c.parentId].push(c);
    }
    return acc;
  }, {});

  const { data: queue = [], isLoading: queueLoading } = useQuery({
    queryKey: ['labeling-queue'],
    queryFn: () => apiFetch<NeedsLabelingItem[]>('/labeling-queue'),
  });

  const { data: rules = [] } = useQuery({
    queryKey: ['rules'],
    queryFn: () => apiFetch<CategorizationRule[]>('/rules'),
  });

  const aiSuggestMutation = useMutation({
    mutationFn: () =>
      apiFetch<Record<string, GeminiSuggestion>>('/labeling-queue/ai-suggest', { method: 'POST' }),
    onSuccess: (suggestions) => {
      if (suggestions) {
        setAiSuggestions((prev) => ({ ...prev, ...suggestions }));
      }
    },
  });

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

  const saveRuleMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        matchPattern: rulePattern,
        matchType: ruleType,
        targetCategoryId: ruleCategoryId,
        payeeLabel: ruleLabel || undefined,
        priority: rulePriority,
        isActive: ruleActive,
      };
      if (editingRuleId) {
        return apiFetch(`/rules/${editingRuleId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      }
      return apiFetch('/rules', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      setShowAddRuleModal(false);
      setEditingRuleId(null);
      setRulePattern('');
      setRuleLabel('');
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const toggleRuleMutation = useMutation({
    mutationFn: (rule: CategorizationRule) =>
      apiFetch(`/rules/${rule.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          priority: rule.priority,
          matchType: rule.matchType,
          matchPattern: rule.matchPattern,
          targetCategoryId: rule.targetCategory.id,
          payeeLabel: rule.payeeLabel || undefined,
          isActive: !rule.isActive,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/rules/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async () => {
      return apiFetch('/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: newCatName,
          color: newCatColor,
          icon: newCatIcon,
          parentId: newCatParentId || undefined,
        }),
      });
    },
    onSuccess: () => {
      setShowAddCategoryModal(false);
      setNewCatName('');
      setNewCatParentId('');
      queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });

  const applyRetroMutation = useMutation({
    mutationFn: () => apiFetch('/rules/apply-retroactive', { method: 'POST' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const openNewRuleModal = () => {
    setEditingRuleId(null);
    setRuleType('KEYWORD_CONTAINS');
    setRulePattern('');
    setRuleCategoryId('');
    setRuleLabel('');
    setRulePriority(100);
    setRuleActive(true);
    setShowAddRuleModal(true);
  };

  const openEditRuleModal = (rule: CategorizationRule) => {
    setEditingRuleId(rule.id);
    setRuleType(rule.matchType);
    setRulePattern(rule.matchPattern);
    setRuleCategoryId(rule.targetCategory?.id || '');
    setRuleLabel(rule.payeeLabel || '');
    setRulePriority(rule.priority);
    setRuleActive(rule.isActive);
    setShowAddRuleModal(true);
  };

  // Compact list of selectable chips (shows subcategories under parents)
  const chipCategories = parentCategories.flatMap((p) => {
    const subs = childrenByParent[p.id] || [];
    return subs.length > 0 ? subs : [p];
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-wider" style={{ color: 'var(--mt-muted)' }}>
            Automation &amp; Categories
          </div>
          <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
            Needs Review &amp; Rules
          </h1>
        </div>

        {activeTab === 'queue' && queue.length > 0 && (
          <button
            onClick={() => aiSuggestMutation.mutate()}
            disabled={aiSuggestMutation.isPending}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--mt-blue-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-blue)' }}
          >
            {aiSuggestMutation.isPending ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Bot className="w-3.5 h-3.5" />}
            {aiSuggestMutation.isPending ? 'Asking Gemini...' : 'Suggest with Gemini AI'}
          </button>
        )}

        {activeTab === 'rules' && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => applyRetroMutation.mutate()}
              disabled={applyRetroMutation.isPending}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${applyRetroMutation.isPending ? 'animate-spin' : ''}`} />
              Re-apply Rules
            </button>
            <button
              onClick={openNewRuleModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Add Rule
            </button>
          </div>
        )}

        {activeTab === 'categories' && (
          <button
            onClick={() => setShowAddCategoryModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
            style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
          >
            <Plus className="w-3.5 h-3.5" /> New Category / Subcategory
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b pb-2.5" style={{ borderColor: 'var(--mt-border)' }}>
        {[
          { id: 'queue' as const, label: 'Needs Review', icon: Sparkles, count: queue.length },
          { id: 'rules' as const, label: `Active Rules (${rules.length})`, icon: ListFilter },
          { id: 'categories' as const, label: `Categories (${categories.length})`, icon: Tags },
        ].map(({ id, label, icon: Icon, count }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--mt-surface)' : 'transparent',
                borderColor: active ? 'var(--mt-border)' : 'transparent',
                color: active ? 'var(--mt-text)' : 'var(--mt-muted)',
              }}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
              {count !== undefined && count > 0 && (
                <span
                  className="px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular"
                  style={{ backgroundColor: 'var(--mt-good-soft)', color: 'var(--mt-good)' }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: NEEDS REVIEW QUEUE (1-Click Subcategory Chips) */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          {queueLoading ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>
              Loading unmapped payees...
            </div>
          ) : queue.length === 0 ? (
            <div
              className="rounded-xl border p-12 text-center space-y-2"
              style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
            >
              <CheckCircle className="w-9 h-9 mx-auto" style={{ color: 'var(--mt-good)' }} />
              <div className="font-semibold text-sm">All Caught Up</div>
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--mt-muted)' }}>
                Every imported transaction is categorized. New unknown payees will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {queue.map((item) => {
                const aiSug = aiSuggestions[item.payeeIdentifier];
                const aiMatchedCat = aiSug
                  ? categories.find((c) => c.name.toLowerCase() === aiSug.categoryName.toLowerCase())
                  : undefined;

                const effectiveCatId = selectedCategories[item.payeeIdentifier] ?? aiMatchedCat?.id ?? '';
                const effectiveLabel = friendlyLabels[item.payeeIdentifier] ?? (item.samplePayeeName || item.payeeIdentifier);

                return (
                  <div
                    key={item.payeeIdentifier}
                    className="rounded-xl border p-5 space-y-4"
                    style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
                  >
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-sm">{item.samplePayeeName || item.payeeIdentifier}</h3>
                          <span
                            className="px-2 py-0.5 rounded-full text-[11px] font-mono-num border"
                            style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                          >
                            {item.transactionCount} txn{item.transactionCount > 1 ? 's' : ''}
                          </span>
                        </div>
                        {item.sampleVpa && (
                          <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--mt-muted)' }}>
                            {item.sampleVpa}
                          </div>
                        )}
                        {item.sampleNotes && (
                          <div className="text-xs italic mt-0.5" style={{ color: 'var(--mt-muted)' }}>
                            Note: &ldquo;{item.sampleNotes}&rdquo;
                          </div>
                        )}
                      </div>

                      <div className="text-right">
                        <div className="text-base font-semibold font-mono-num">{formatINR(item.totalAmount)}</div>
                        <div className="text-[11px]" style={{ color: 'var(--mt-muted)' }}>Total Spend</div>
                      </div>
                    </div>

                    {aiSug && (
                      <div
                        className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs"
                        style={{ backgroundColor: 'var(--mt-blue-soft)', color: 'var(--mt-blue)' }}
                      >
                        <Bot className="w-4 h-4 shrink-0" />
                        <span>
                          Gemini suggests <strong>{aiSug.categoryName}</strong>
                          {aiSug.reasoning ? ` (${aiSug.reasoning})` : ''}
                        </span>
                      </div>
                    )}

                    {/* 1-Click Category & Subcategory Chips */}
                    <div className="space-y-2">
                      <div className="text-[11px]" style={{ color: 'var(--mt-muted)' }}>
                        Pick category or subcategory:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {chipCategories.map((c) => {
                          const selected = effectiveCatId === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() =>
                                setSelectedCategories((prev) => ({ ...prev, [item.payeeIdentifier]: c.id }))
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer transition-colors"
                              style={{
                                backgroundColor: selected ? 'var(--mt-accent)' : 'var(--mt-bg)',
                                color: selected ? 'var(--mt-accent-fg)' : 'var(--mt-text)',
                                borderColor: selected ? 'var(--mt-accent)' : 'var(--mt-border)',
                              }}
                            >
                              <span
                                className="w-2 h-2 rounded-full shrink-0"
                                style={{ backgroundColor: selected ? 'var(--mt-accent-fg)' : c.color }}
                              />
                              <span>{c.parentName ? `${c.parentName} › ${c.name}` : c.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t"
                      style={{ borderColor: 'var(--mt-border)' }}
                    >
                      <input
                        type="text"
                        value={effectiveLabel}
                        onChange={(e) =>
                          setFriendlyLabels((prev) => ({ ...prev, [item.payeeIdentifier]: e.target.value }))
                        }
                        placeholder="Friendly label (optional)"
                        className="flex-1 min-w-[200px] rounded-lg border px-3 py-1.5 text-xs"
                        style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                      />

                      <button
                        disabled={!effectiveCatId || resolveMutation.isPending}
                        onClick={() =>
                          resolveMutation.mutate({
                            pattern: item.sampleVpa || item.payeeIdentifier,
                            type: item.sampleVpa ? 'EXACT_VPA' : 'KEYWORD_CONTAINS',
                            categoryId: effectiveCatId,
                            label: effectiveLabel,
                          })
                        }
                        className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer"
                        style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Save &amp; Auto-Rule
                      </button>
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
        <div
          className="rounded-xl border overflow-hidden"
          style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
        >
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="border-b" style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}>
                <tr>
                  <th className="py-3 px-4 font-medium">Priority</th>
                  <th className="py-3 px-4 font-medium">Pattern</th>
                  <th className="py-3 px-4 font-medium">Match Type</th>
                  <th className="py-3 px-4 font-medium">Target Category</th>
                  <th className="py-3 px-4 font-medium">Label</th>
                  <th className="py-3 px-4 font-medium text-center">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--mt-border)' }}>
                {rules.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center" style={{ color: 'var(--mt-muted)' }}>
                      No rules yet. Label items in Needs Review or create one manually.
                    </td>
                  </tr>
                ) : (
                  rules.map((rule) => (
                    <tr key={rule.id} style={{ borderColor: 'var(--mt-border)' }}>
                      <td className="py-3 px-4 font-mono-num" style={{ color: 'var(--mt-muted)' }}>{rule.priority}</td>
                      <td className="py-3 px-4 font-mono font-medium">{rule.matchPattern}</td>
                      <td className="py-3 px-4 font-mono text-[11px]" style={{ color: 'var(--mt-muted)' }}>{rule.matchType}</td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full" style={{ backgroundColor: rule.targetCategory?.color }} />
                          <span>
                            {rule.targetCategory?.parentName
                              ? `${rule.targetCategory.parentName} › ${rule.targetCategory.name}`
                              : rule.targetCategory?.name}
                          </span>
                        </span>
                      </td>
                      <td className="py-3 px-4" style={{ color: 'var(--mt-muted)' }}>{rule.payeeLabel || '—'}</td>
                      <td className="py-3 px-4 text-center">
                        <span
                          className="px-2 py-0.5 rounded text-[11px]"
                          style={{
                            backgroundColor: rule.isActive ? 'var(--mt-good-soft)' : 'var(--mt-surface-soft)',
                            color: rule.isActive ? 'var(--mt-good)' : 'var(--mt-muted)',
                          }}
                        >
                          {rule.isActive ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => toggleRuleMutation.mutate(rule)}
                            className="p-1 cursor-pointer"
                            style={{ color: 'var(--mt-muted)' }}
                            title={rule.isActive ? 'Pause' : 'Enable'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => openEditRuleModal(rule)}
                            className="p-1 cursor-pointer"
                            style={{ color: 'var(--mt-muted)' }}
                            title="Edit"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => deleteRuleMutation.mutate(rule.id)}
                            className="p-1 cursor-pointer"
                            style={{ color: 'var(--mt-warn)' }}
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: HIERARCHICAL CATEGORIES & SUBCATEGORIES */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {parentCategories.map((cat) => {
            const subs = childrenByParent[cat.id] || [];
            return (
              <div
                key={cat.id}
                className="rounded-xl border p-4 space-y-3"
                style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: cat.color }} />
                    <span className="font-semibold text-sm">{cat.name}</span>
                  </div>
                  <span className="text-[11px]" style={{ color: 'var(--mt-muted)' }}>
                    {subs.length > 0 ? `${subs.length} subcategories` : 'Top-level'}
                  </span>
                </div>

                {subs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t" style={{ borderColor: 'var(--mt-border)' }}>
                    {subs.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs"
                        style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                      >
                        <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: s.color }} />
                        {s.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ADD / EDIT RULE MODAL */}
      {showAddRuleModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div
            className="rounded-xl border max-w-md w-full p-6 space-y-4"
            style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
          >
            <h3 className="font-heading text-lg font-semibold">
              {editingRuleId ? 'Edit Rule' : 'Create Rule'}
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Match Type</label>
                <select
                  value={ruleType}
                  onChange={(e) => setRuleType(e.target.value as RuleMatchType)}
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                >
                  <option value="EXACT_VPA">EXACT_VPA</option>
                  <option value="VPA_CONTAINS">VPA_CONTAINS</option>
                  <option value="KEYWORD_CONTAINS">KEYWORD_CONTAINS</option>
                  <option value="REGEX">REGEX</option>
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Pattern *</label>
                <input
                  type="text"
                  value={rulePattern}
                  onChange={(e) => setRulePattern(e.target.value)}
                  placeholder="e.g. swiggy@icici or momo"
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Category / Subcategory *</label>
                <select
                  value={ruleCategoryId}
                  onChange={(e) => setRuleCategoryId(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                >
                  <option value="">Select Category...</option>
                  {parentCategories.map((p) => {
                    const subs = childrenByParent[p.id] || [];
                    if (subs.length === 0) return <option key={p.id} value={p.id}>{p.name}</option>;
                    return (
                      <optgroup key={p.id} label={p.name}>
                        <option value={p.id}>{p.name} (General)</option>
                        {subs.map((s) => <option key={s.id} value={s.id}>&nbsp;&nbsp;{s.name}</option>)}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Friendly Label (Optional)</label>
                <input
                  type="text"
                  value={ruleLabel}
                  onChange={(e) => setRuleLabel(e.target.value)}
                  placeholder="e.g. Swiggy"
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Priority (Lower = Checked First)</label>
                <input
                  type="number"
                  value={rulePriority}
                  onChange={(e) => setRulePriority(Number(e.target.value))}
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--mt-border)' }}>
              <button
                onClick={() => { setShowAddRuleModal(false); setEditingRuleId(null); }}
                className="px-4 py-2 rounded-lg border text-xs cursor-pointer"
                style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
              >
                Cancel
              </button>
              <button
                disabled={!rulePattern || !ruleCategoryId || saveRuleMutation.isPending}
                onClick={() => saveRuleMutation.mutate()}
                className="px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
              >
                {editingRuleId ? 'Update' : 'Save Rule'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD CATEGORY / SUBCATEGORY MODAL */}
      {showAddCategoryModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div
            className="rounded-xl border max-w-sm w-full p-6 space-y-4"
            style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
          >
            <h3 className="font-heading text-lg font-semibold">New Category</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Parent Category (Optional)</label>
                <select
                  value={newCatParentId}
                  onChange={(e) => setNewCatParentId(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                >
                  <option value="">None (Top-Level Category)</option>
                  {parentCategories.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Late Night Snacks, Gym"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2"
                  style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                />
              </div>

              <div>
                <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newCatColor}
                    onChange={(e) => setNewCatColor(e.target.value)}
                    className="w-9 h-9 rounded cursor-pointer border-0 bg-transparent"
                  />
                  <input
                    type="text"
                    value={newCatColor}
                    onChange={(e) => setNewCatColor(e.target.value)}
                    className="flex-1 rounded-lg border px-3 py-2 font-mono"
                    style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t" style={{ borderColor: 'var(--mt-border)' }}>
              <button
                onClick={() => setShowAddCategoryModal(false)}
                className="px-4 py-2 rounded-lg border text-xs cursor-pointer"
                style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
              >
                Cancel
              </button>
              <button
                disabled={!newCatName || createCategoryMutation.isPending}
                onClick={() => createCategoryMutation.mutate()}
                className="px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer"
                style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
