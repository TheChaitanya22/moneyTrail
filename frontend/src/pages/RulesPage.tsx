import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'motion/react';
import {
  Tags, Sparkles, Plus, ListFilter, CheckCircle, RefreshCw,
  ShieldCheck, Bot, Trash2, Edit2, Power, Play, FlaskConical, X
} from 'lucide-react';
import { apiFetch } from '../api/client';
import {
  Account,
  Category,
  CategorizationRule,
  PaymentMode,
  RuleCondition,
  RuleConditionLogic,
  RuleField,
  RuleMatchType,
  RuleOperator,
  RulePreviewResponse,
  TransactionDirection,
} from '../types';
import { formatINR, formatDate } from '../utils/formatters';
import { PageTransition } from '../components/ui/PageTransition';
import { CategorySelectOptions } from '../components/CategorySelectOptions';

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

const FIELD_LABELS: Record<RuleField, string> = {
  USER_NOTES: 'Notes / Remark',
  PAYEE_VPA: 'UPI ID (VPA)',
  PAYEE_NAME: 'Payee Name',
  RAW_DESCRIPTION: 'Raw Narration',
  ANY_TEXT: 'Any Text Field',
};

const OPERATOR_LABELS: Record<RuleOperator, string> = {
  CONTAINS: 'contains',
  EQUALS: 'equals',
  STARTS_WITH: 'starts with',
  NOT_CONTAINS: 'does not contain',
  REGEX: 'matches regex',
};

export const RulesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<'queue' | 'rules' | 'categories'>(() => {
    const t = searchParams.get('tab');
    return t === 'rules' || t === 'categories' ? t : 'queue';
  });

  const [showAddRuleModal, setShowAddRuleModal] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState(false);
  const [ruleActionToast, setRuleActionToast] = useState<string | null>(null);
  const [ruleErrorBanner, setRuleErrorBanner] = useState<string | null>(null);
  const [ruleModalError, setRuleModalError] = useState<string | null>(null);

  // Flexible Rule Builder state
  const [ruleName, setRuleName] = useState('');
  const [rulePriority, setRulePriority] = useState(50);
  const [ruleAccountId, setRuleAccountId] = useState('');
  const [ruleDirection, setRuleDirection] = useState<TransactionDirection | ''>('');
  const [rulePaymentMode, setRulePaymentMode] = useState<PaymentMode | ''>('');
  const [ruleMinAmount, setRuleMinAmount] = useState('');
  const [ruleMaxAmount, setRuleMaxAmount] = useState('');
  const [conditionLogic, setConditionLogic] = useState<RuleConditionLogic>('ALL');
  const [conditions, setConditions] = useState<RuleCondition[]>([
    { field: 'USER_NOTES', operator: 'CONTAINS', value: '' },
  ]);
  const [ruleCategoryId, setRuleCategoryId] = useState('');
  const [ruleLabel, setRuleLabel] = useState('');
  const [markAsReimbursement, setMarkAsReimbursement] = useState(false);
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [ruleActive, setRuleActive] = useState(true);
  const [previewResult, setPreviewResult] = useState<RulePreviewResponse | null>(null);

  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#C2410C');
  const [newCatParentId, setNewCatParentId] = useState('');
  const newCatIcon = 'Tag';

  const [selectedCategories, setSelectedCategories] = useState<Record<string, string>>({});
  const [friendlyLabels, setFriendlyLabels] = useState<Record<string, string>>({});
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, GeminiSuggestion>>({});

  // Support deep-linking from Transaction Detail Drawer ("Create Auto-Rule from This Transaction")
  useEffect(() => {
    if (searchParams.get('create') === '1') {
      setActiveTab('rules');
      setEditingRuleId(null);
      const vpa = searchParams.get('vpa') || '';
      const payee = searchParams.get('payee') || '';
      const note = searchParams.get('note') || '';
      const accId = searchParams.get('accountId') || '';
      const dir = (searchParams.get('direction') as TransactionDirection) || '';
      const mode = (searchParams.get('paymentMode') as PaymentMode) || '';

      const preConditions: RuleCondition[] = [];
      if (vpa) preConditions.push({ field: 'PAYEE_VPA', operator: 'EQUALS', value: vpa });
      else if (payee) preConditions.push({ field: 'PAYEE_NAME', operator: 'CONTAINS', value: payee });
      if (note && note !== 'NO REMARK') {
        preConditions.push({ field: 'USER_NOTES', operator: 'CONTAINS', value: note });
      }
      if (preConditions.length === 0) {
        preConditions.push({ field: 'ANY_TEXT', operator: 'CONTAINS', value: '' });
      }

      setRuleName(payee || vpa || 'New Rule');
      setRulePriority(40);
      setRuleAccountId(accId);
      setRuleDirection(dir);
      setRulePaymentMode(mode);
      setRuleMinAmount('');
      setRuleMaxAmount('');
      setConditionLogic('ALL');
      setConditions(preConditions);
      setRuleCategoryId('');
      setRuleLabel(payee);
      setMarkAsReimbursement(dir === 'CREDIT' && /split|share|reimburse/i.test(note));
      setOverwriteExisting(false);
      setRuleActive(true);
      setPreviewResult(null);
      setShowAddRuleModal(true);

      // Clean one-time create params while staying on rules tab
      setSearchParams({ tab: 'rules' }, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const { data: accounts = [] } = useQuery({
    queryKey: ['accounts'],
    queryFn: () => apiFetch<Account[]>('/accounts'),
  });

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
      setRuleErrorBanner(null);
      if (suggestions && Object.keys(suggestions).length > 0) {
        setAiSuggestions((prev) => ({ ...prev, ...suggestions }));
      } else {
        setRuleErrorBanner('No AI suggestions returned. Make sure GEMINI_API_KEY is configured on the backend.');
      }
    },
    onError: (err: Error) => {
      setRuleErrorBanner(err.message || 'Failed to fetch AI suggestions from Gemini.');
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
      setRuleErrorBanner(null);
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => {
      setRuleErrorBanner(err.message || 'Failed to save category rule.');
    },
  });

  const buildRulePayload = () => {
    const cleanConds = conditions
      .filter((c) => c.value.trim() !== '')
      .map((c) => ({ ...c, value: c.value.trim() }));
    return {
      ruleName: ruleName.trim() || undefined,
      priority: rulePriority,
      accountId: ruleAccountId || undefined,
      direction: ruleDirection || undefined,
      paymentMode: rulePaymentMode || undefined,
      minAmount: ruleMinAmount !== '' ? Number(ruleMinAmount) : undefined,
      maxAmount: ruleMaxAmount !== '' ? Number(ruleMaxAmount) : undefined,
      conditionLogic,
      conditions: cleanConds,
      targetCategoryId: ruleCategoryId,
      payeeLabel: ruleLabel.trim() || undefined,
      markAsReimbursement,
      isActive: ruleActive,
      overwriteExisting,
    };
  };

  const previewRuleMutation = useMutation({
    mutationFn: () =>
      apiFetch<RulePreviewResponse>('/rules/preview', {
        method: 'POST',
        body: JSON.stringify(buildRulePayload()),
      }),
    onSuccess: (res) => {
      setRuleModalError(null);
      setPreviewResult(res);
    },
    onError: (err: Error) => {
      setRuleModalError(err.message || 'Failed to test rule.');
    },
  });

  const saveRuleMutation = useMutation({
    mutationFn: async () => {
      const payload = buildRulePayload();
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
      setRuleModalError(null);
      setShowAddRuleModal(false);
      setEditingRuleId(null);
      setPreviewResult(null);
      queryClient.invalidateQueries({ queryKey: ['rules'] });
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => {
      setRuleModalError(err.message || 'Failed to save rule.');
    },
  });

  const toggleRuleMutation = useMutation({
    mutationFn: (rule: CategorizationRule) =>
      apiFetch(`/rules/${rule.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          ruleName: rule.ruleName || undefined,
          priority: rule.priority,
          matchType: rule.matchType,
          matchPattern: rule.matchPattern,
          accountId: rule.accountId || undefined,
          direction: rule.direction || undefined,
          paymentMode: rule.paymentMode || undefined,
          minAmount: rule.minAmount ?? undefined,
          maxAmount: rule.maxAmount ?? undefined,
          conditionLogic: rule.conditionLogic || 'ALL',
          conditions: rule.conditions || [],
          targetCategoryId: rule.targetCategory.id,
          payeeLabel: rule.payeeLabel || undefined,
          markAsReimbursement: Boolean(rule.markAsReimbursement),
          isActive: !rule.isActive,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
    onError: (err: Error) => {
      setRuleErrorBanner(err.message || 'Failed to update rule status.');
    },
  });

  const runSingleRuleMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ updatedCount: number; message: string }>(`/rules/${id}/apply`, { method: 'POST' }),
    onSuccess: (res) => {
      setRuleErrorBanner(null);
      setRuleActionToast(res?.message || `Applied rule to ${res?.updatedCount ?? 0} transactions.`);
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (err: Error) => {
      setRuleErrorBanner(err.message || 'Failed to apply rule.');
    },
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/rules/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setRuleErrorBanner(null);
      queryClient.invalidateQueries({ queryKey: ['rules'] });
    },
    onError: (err: Error) => {
      setRuleErrorBanner(err.message || 'Failed to delete rule.');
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
    mutationFn: () =>
      apiFetch<{ updatedCount: number; message: string }>('/rules/apply-retroactive', { method: 'POST' }),
    onSuccess: (res) => {
      setRuleActionToast(res?.message || `Categorized ${res?.updatedCount ?? 0} transactions.`);
      queryClient.invalidateQueries({ queryKey: ['labeling-queue'] });
      queryClient.invalidateQueries({ queryKey: ['transactions'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  const openNewRuleModal = () => {
    setRuleModalError(null);
    setEditingRuleId(null);
    setRuleName('');
    setRulePriority(50);
    setRuleAccountId('');
    setRuleDirection('');
    setRulePaymentMode('');
    setRuleMinAmount('');
    setRuleMaxAmount('');
    setConditionLogic('ALL');
    setConditions([{ field: 'USER_NOTES', operator: 'CONTAINS', value: '' }]);
    setRuleCategoryId('');
    setRuleLabel('');
    setMarkAsReimbursement(false);
    setOverwriteExisting(false);
    setRuleActive(true);
    setPreviewResult(null);
    setShowAddRuleModal(true);
  };

  const openEditRuleModal = (rule: CategorizationRule) => {
    setRuleModalError(null);
    setEditingRuleId(rule.id);
    setRuleName(rule.ruleName || '');
    setRulePriority(rule.priority);
    setRuleAccountId(rule.accountId || '');
    setRuleDirection(rule.direction || '');
    setRulePaymentMode(rule.paymentMode || '');
    setRuleMinAmount(rule.minAmount !== undefined && rule.minAmount !== null ? String(rule.minAmount) : '');
    setRuleMaxAmount(rule.maxAmount !== undefined && rule.maxAmount !== null ? String(rule.maxAmount) : '');
    setConditionLogic(rule.conditionLogic || 'ALL');
    const hasScope = Boolean(rule.accountId || rule.direction || rule.paymentMode || rule.minAmount != null || rule.maxAmount != null);
    const pat = (rule.matchPattern || '').trim();
    const isLegacySyntheticScope =
      hasScope &&
      (pat.startsWith('Acc:') || pat === 'DEBIT' || pat === 'CREDIT' || pat === 'Amount');
    if (rule.conditions && rule.conditions.length > 0) {
      setConditions(rule.conditions);
    } else if (pat && !isLegacySyntheticScope) {
      const legacyField: RuleField =
        rule.matchType === 'EXACT_VPA' || rule.matchType === 'VPA_CONTAINS' ? 'PAYEE_VPA' : 'ANY_TEXT';
      const legacyOp: RuleOperator =
        rule.matchType === 'EXACT_VPA'
          ? 'EQUALS'
          : rule.matchType === 'REGEX'
            ? 'REGEX'
            : 'CONTAINS';
      setConditions([{ field: legacyField, operator: legacyOp, value: pat }]);
    } else {
      setConditions([]);
    }
    setRuleCategoryId(rule.targetCategory?.id || '');
    setRuleLabel(rule.payeeLabel || '');
    setMarkAsReimbursement(Boolean(rule.markAsReimbursement));
    setOverwriteExisting(false);
    setRuleActive(rule.isActive);
    setPreviewResult(null);
    setShowAddRuleModal(true);
  };

  const applyTemplate = (kind: 'vpa' | 'note' | 'account_credit' | 'split_credit') => {
    setPreviewResult(null);
    setRuleModalError(null);
    // Reset all scope filters so templates never inherit stale values
    setRuleAccountId('');
    setRuleMinAmount('');
    setRuleMaxAmount('');
    if (kind === 'vpa') {
      setRuleName('UPI Merchant Rule');
      setRuleDirection('DEBIT');
      setRulePaymentMode('UPI');
      setConditionLogic('ALL');
      setConditions([{ field: 'PAYEE_VPA', operator: 'EQUALS', value: '' }]);
      setMarkAsReimbursement(false);
    } else if (kind === 'note') {
      setRuleName('By Note Keyword');
      setRuleDirection('DEBIT');
      setRulePaymentMode('');
      setConditionLogic('ANY');
      setConditions([{ field: 'USER_NOTES', operator: 'CONTAINS', value: '' }]);
      setMarkAsReimbursement(false);
    } else if (kind === 'account_credit') {
      setRuleName('Account Credit / Salary');
      setRuleDirection('CREDIT');
      setRulePaymentMode('TRANSFER');
      setConditionLogic('ALL');
      setConditions([{ field: 'RAW_DESCRIPTION', operator: 'CONTAINS', value: 'CMS/' }]);
      setMarkAsReimbursement(false);
    } else if (kind === 'split_credit') {
      setRuleName('Friend Split Payback');
      setRuleDirection('CREDIT');
      setRulePaymentMode('UPI');
      setConditionLogic('ANY');
      setConditions([
        { field: 'USER_NOTES', operator: 'CONTAINS', value: 'split' },
        { field: 'USER_NOTES', operator: 'CONTAINS', value: 'share' },
      ]);
      setMarkAsReimbursement(true);
    }
  };

  const chipCategories = parentCategories.flatMap((p) => {
    const subs = childrenByParent[p.id] || [];
    return subs.length > 0 ? subs : [p];
  });

  const canSaveRule =
    Boolean(ruleCategoryId) &&
    (conditions.some((c) => c.value.trim() !== '') ||
      Boolean(ruleAccountId || ruleDirection || rulePaymentMode || ruleMinAmount || ruleMaxAmount));

  return (
    <PageTransition className="space-y-6">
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
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer mt-press"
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
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer mt-press"
              style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${applyRetroMutation.isPending ? 'animate-spin' : ''}`} />
              Re-apply Rules
            </button>
            <button
              onClick={openNewRuleModal}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer mt-press"
              style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
            >
              <Plus className="w-3.5 h-3.5" /> New Flexible Rule
            </button>
          </div>
        )}

        {activeTab === 'categories' && (
          <button
            onClick={() => setShowAddCategoryModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer mt-press"
            style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
          >
            <Plus className="w-3.5 h-3.5" /> New Category / Subcategory
          </button>
        )}
      </div>

      {/* Animated Sliding Tabs */}
      {ruleErrorBanner && (
        <div
          className="px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between"
          style={{ backgroundColor: 'var(--mt-warn-soft)', borderColor: 'var(--mt-warn)', color: 'var(--mt-warn)' }}
        >
          <span>{ruleErrorBanner}</span>
          <button onClick={() => setRuleErrorBanner(null)} className="underline cursor-pointer">Dismiss</button>
        </div>
      )}

      <div className="flex items-center gap-1.5 border-b pb-2.5" style={{ borderColor: 'var(--mt-border)' }}>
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
              className="relative flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer mt-press"
              style={{ color: active ? 'var(--mt-text)' : 'var(--mt-muted)' }}
            >
              {active && (
                <motion.span
                  layoutId="rules-tab-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--mt-surface)',
                    borderColor: 'var(--mt-border)',
                    boxShadow: 'var(--mt-shadow-card)',
                  }}
                />
              )}
              <Icon className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">{label}</span>
              {count !== undefined && count > 0 && (
                <span
                  className="relative z-10 px-1.5 py-0.5 rounded-full text-[11px] font-semibold tabular"
                  style={{ backgroundColor: 'var(--mt-good-soft)', color: 'var(--mt-good)' }}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: NEEDS REVIEW QUEUE */}
      {activeTab === 'queue' && (
        <div className="space-y-4">
          {queueLoading ? (
            <div className="py-12 text-center text-xs" style={{ color: 'var(--mt-muted)' }}>
              Loading unmapped payees...
            </div>
          ) : queue.length === 0 ? (
            <div className="mt-card rounded-2xl p-12 text-center space-y-2">
              <CheckCircle className="w-9 h-9 mx-auto" style={{ color: 'var(--mt-good)' }} />
              <div className="font-semibold text-sm">All Caught Up</div>
              <p className="text-xs max-w-sm mx-auto" style={{ color: 'var(--mt-muted)' }}>
                Every imported transaction is categorized. New unknown payees will appear here automatically.
              </p>
            </div>
          ) : (
            <AnimatePresence>
              <div className="space-y-4">
                {queue.map((item) => {
                  const aiSug = aiSuggestions[item.payeeIdentifier];
                  const aiMatchedCat = aiSug
                    ? categories.find((c) => c.name.toLowerCase() === aiSug.categoryName.toLowerCase())
                    : undefined;

                  const effectiveCatId = selectedCategories[item.payeeIdentifier] ?? aiMatchedCat?.id ?? '';
                  const effectiveLabel = friendlyLabels[item.payeeIdentifier] ?? (item.samplePayeeName || item.payeeIdentifier);

                  return (
                    <motion.div
                      key={item.payeeIdentifier}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      className="mt-card rounded-2xl p-5 space-y-4"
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

                      <div className="space-y-2">
                        <div className="text-[11px]" style={{ color: 'var(--mt-muted)' }}>
                          Pick category or subcategory:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {chipCategories.map((c) => {
                            const selected = effectiveCatId === c.id;
                            return (
                              <motion.button
                                key={c.id}
                                type="button"
                                whileTap={{ scale: 0.95 }}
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
                              </motion.button>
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
                          onClick={() => {
                            const fallbackKeyword = (item.samplePayeeName || item.payeeIdentifier)
                              .replace(/\d{6,}/g, '')
                              .replace(/\s+/g, ' ')
                              .trim();
                            resolveMutation.mutate({
                              pattern: item.sampleVpa || fallbackKeyword || item.payeeIdentifier,
                              type: item.sampleVpa ? 'EXACT_VPA' : 'KEYWORD_CONTAINS',
                              categoryId: effectiveCatId,
                              label: effectiveLabel,
                            });
                          }}
                          className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer mt-press"
                          style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Save &amp; Auto-Rule
                        </button>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </AnimatePresence>
          )}
        </div>
      )}

      {/* TAB 2: ACTIVE FLEXIBLE RULES */}
      {activeTab === 'rules' && (
        <div className="space-y-3">
          {ruleActionToast && (
            <div
              className="px-4 py-2.5 rounded-xl border text-xs flex items-center justify-between"
              style={{ backgroundColor: 'var(--mt-good-soft)', borderColor: 'var(--mt-border)', color: 'var(--mt-good)' }}
            >
              <span>{ruleActionToast}</span>
              <button onClick={() => setRuleActionToast(null)} className="underline cursor-pointer">Dismiss</button>
            </div>
          )}

          <div className="mt-card rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="border-b" style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}>
                  <tr>
                    <th className="py-3 px-4 font-medium">Priority</th>
                    <th className="py-3 px-4 font-medium">Rule &amp; Conditions</th>
                    <th className="py-3 px-4 font-medium">Target Action</th>
                    <th className="py-3 px-4 font-medium text-center">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--mt-border)' }}>
                  {rules.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center" style={{ color: 'var(--mt-muted)' }}>
                        No rules yet. Label items in Needs Review or create a flexible rule.
                      </td>
                    </tr>
                  ) : (
                    rules.map((rule) => {
                      const hasConds = rule.conditions && rule.conditions.length > 0;
                      return (
                        <tr key={rule.id} className="hover:bg-[var(--mt-surface-hover)] transition-colors" style={{ borderColor: 'var(--mt-border)' }}>
                          <td className="py-3.5 px-4 font-mono-num align-top" style={{ color: 'var(--mt-muted)' }}>
                            #{rule.priority}
                          </td>

                          <td className="py-3.5 px-4 space-y-1.5 max-w-md">
                            {rule.ruleName && <div className="font-semibold text-[13px]">{rule.ruleName}</div>}

                            {/* Scope Chips */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              {rule.accountName && (
                                <span className="px-1.5 py-0.5 rounded border text-[11px]" style={{ borderColor: 'var(--mt-border)', backgroundColor: 'var(--mt-surface-soft)' }}>
                                  Acc: {rule.accountName}
                                </span>
                              )}
                              {rule.direction && (
                                <span className="px-1.5 py-0.5 rounded border text-[11px] font-mono" style={{ borderColor: 'var(--mt-border)', backgroundColor: 'var(--mt-surface-soft)' }}>
                                  {rule.direction}
                                </span>
                              )}
                              {rule.paymentMode && (
                                <span className="px-1.5 py-0.5 rounded border text-[11px] font-mono" style={{ borderColor: 'var(--mt-border)', backgroundColor: 'var(--mt-surface-soft)' }}>
                                  {rule.paymentMode}
                                </span>
                              )}
                              {(rule.minAmount !== null && rule.minAmount !== undefined) || (rule.maxAmount !== null && rule.maxAmount !== undefined) ? (
                                <span className="px-1.5 py-0.5 rounded border text-[11px] font-mono-num" style={{ borderColor: 'var(--mt-border)', backgroundColor: 'var(--mt-surface-soft)' }}>
                                  {rule.minAmount ?? 0}–{rule.maxAmount ?? '∞'} ₹
                                </span>
                              ) : null}
                            </div>

                            {/* Conditions or legacy pattern */}
                            {hasConds ? (
                              <div className="flex flex-wrap items-center gap-1 text-[11px]">
                                {rule.conditions!.map((c, idx) => (
                                  <React.Fragment key={idx}>
                                    {idx > 0 && (
                                      <span className="px-1 font-semibold uppercase" style={{ color: 'var(--mt-muted)' }}>
                                        {rule.conditionLogic === 'ANY' ? 'OR' : 'AND'}
                                      </span>
                                    )}
                                    <span
                                      className="px-2 py-0.5 rounded border"
                                      style={{ borderColor: 'var(--mt-border)', backgroundColor: 'var(--mt-bg)' }}
                                    >
                                      <span style={{ color: 'var(--mt-muted)' }}>{FIELD_LABELS[c.field]}</span>{' '}
                                      <span>{OPERATOR_LABELS[c.operator]}</span>{' '}
                                      <strong className="font-mono">&ldquo;{c.value}&rdquo;</strong>
                                    </span>
                                  </React.Fragment>
                                ))}
                              </div>
                            ) : rule.matchPattern ? (
                              <div className="text-[11px]">
                                <span className="font-mono" style={{ color: 'var(--mt-muted)' }}>{rule.matchType}:</span>{' '}
                                <strong className="font-mono">{rule.matchPattern}</strong>
                              </div>
                            ) : (
                              <div className="text-[11px] italic" style={{ color: 'var(--mt-muted)' }}>
                                Matches all transactions in scope above
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 align-top space-y-1">
                            <span className="inline-flex items-center gap-1.5 font-medium">
                              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: rule.targetCategory?.color }} />
                              <span>
                                {rule.targetCategory?.parentName
                                  ? `${rule.targetCategory.parentName} › ${rule.targetCategory.name}`
                                  : rule.targetCategory?.name}
                              </span>
                            </span>
                            {rule.payeeLabel && (
                              <div className="text-[11px]" style={{ color: 'var(--mt-muted)' }}>
                                Label: {rule.payeeLabel}
                              </div>
                            )}
                            {rule.markAsReimbursement && (
                              <div className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium" style={{ backgroundColor: 'var(--mt-blue-soft)', color: 'var(--mt-blue)' }}>
                                Auto-mark Reimbursement
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-center align-top">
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

                          <td className="py-3.5 px-4 text-right whitespace-nowrap align-top">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                onClick={() => runSingleRuleMutation.mutate(rule.id)}
                                className="p-1 cursor-pointer mt-press"
                                style={{ color: 'var(--mt-good)' }}
                                title="Run rule on uncategorized transactions now"
                              >
                                <Play className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => toggleRuleMutation.mutate(rule)}
                                className="p-1 cursor-pointer mt-press"
                                style={{ color: 'var(--mt-muted)' }}
                                title={rule.isActive ? 'Pause' : 'Enable'}
                              >
                                <Power className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => openEditRuleModal(rule)}
                                className="p-1 cursor-pointer mt-press"
                                style={{ color: 'var(--mt-muted)' }}
                                title="Edit"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => deleteRuleMutation.mutate(rule.id)}
                                className="p-1 cursor-pointer mt-press"
                                style={{ color: 'var(--mt-warn)' }}
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: HIERARCHICAL CATEGORIES & SUBCATEGORIES */}
      {activeTab === 'categories' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {parentCategories.map((cat) => {
            const subs = childrenByParent[cat.id] || [];
            return (
              <div key={cat.id} className="mt-card rounded-2xl p-4 space-y-3">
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

      {/* FLEXIBLE RULE BUILDER MODAL */}
      <AnimatePresence>
        {showAddRuleModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              className="mt-card rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5"
              style={{ boxShadow: 'var(--mt-shadow-float)' }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-heading text-lg font-semibold">
                    {editingRuleId ? 'Edit Flexible Rule' : 'Build Flexible Rule'}
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--mt-muted)' }}>
                    Match by bank account, direction, UPI ID, note keywords, narration, or amount range.
                  </p>
                </div>
                <button
                  onClick={() => { setShowAddRuleModal(false); setEditingRuleId(null); }}
                  className="p-1 cursor-pointer"
                  style={{ color: 'var(--mt-muted)' }}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Quick Templates */}
              {!editingRuleId && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span style={{ color: 'var(--mt-muted)' }}>Templates:</span>
                  {[
                    { id: 'note' as const, label: 'Note keyword' },
                    { id: 'vpa' as const, label: 'UPI VPA' },
                    { id: 'account_credit' as const, label: 'Account + Salary Credit' },
                    { id: 'split_credit' as const, label: 'Friend Split Credit' },
                  ].map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyTemplate(tpl.id)}
                      className="px-2.5 py-1 rounded-md border cursor-pointer hover:bg-[var(--mt-surface-hover)]"
                      style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-4 text-xs">
                {/* Name & Priority */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Rule Name (Optional)</label>
                    <input
                      type="text"
                      value={ruleName}
                      onChange={(e) => setRuleName(e.target.value)}
                      placeholder="e.g. Street Food via UPI Notes"
                      className="w-full rounded-lg border px-3 py-2"
                      style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                    />
                  </div>
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Priority (Lower First)</label>
                    <input
                      type="number"
                      value={rulePriority}
                      onChange={(e) => setRulePriority(Number(e.target.value))}
                      className="w-full rounded-lg border px-3 py-2"
                      style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                    />
                  </div>
                </div>

                {/* Scope Filters */}
                <div
                  className="p-3.5 rounded-xl border space-y-3"
                  style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                >
                  <div className="font-semibold">1. Scope Filters (Optional)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Source Account</label>
                      <select
                        value={ruleAccountId}
                        onChange={(e) => setRuleAccountId(e.target.value)}
                        className="w-full rounded-lg border px-2.5 py-1.5"
                        style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                      >
                        <option value="">Any Account</option>
                        {accounts.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} (&bull;&bull;{a.accountNumberLast4})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Direction</label>
                      <select
                        value={ruleDirection}
                        onChange={(e) => setRuleDirection(e.target.value as TransactionDirection | '')}
                        className="w-full rounded-lg border px-2.5 py-1.5"
                        style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                      >
                        <option value="">Spent or Received</option>
                        <option value="DEBIT">Spent Only (DEBIT)</option>
                        <option value="CREDIT">Received Only (CREDIT)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Payment Mode</label>
                      <select
                        value={rulePaymentMode}
                        onChange={(e) => setRulePaymentMode(e.target.value as PaymentMode | '')}
                        className="w-full rounded-lg border px-2.5 py-1.5"
                        style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                      >
                        <option value="">Any Mode</option>
                        <option value="UPI">UPI</option>
                        <option value="CARD">Card</option>
                        <option value="TRANSFER">Transfer (NEFT/IMPS)</option>
                        <option value="ATM">ATM</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Min Amount ₹ (Optional)</label>
                      <input
                        type="number"
                        value={ruleMinAmount}
                        onChange={(e) => setRuleMinAmount(e.target.value)}
                        placeholder="e.g. 500"
                        className="w-full rounded-lg border px-2.5 py-1.5"
                        style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                      />
                    </div>
                    <div>
                      <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Max Amount ₹ (Optional)</label>
                      <input
                        type="number"
                        value={ruleMaxAmount}
                        onChange={(e) => setRuleMaxAmount(e.target.value)}
                        placeholder="e.g. 15000"
                        className="w-full rounded-lg border px-2.5 py-1.5"
                        style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                      />
                    </div>
                  </div>
                </div>

                {/* Compound Conditions */}
                <div
                  className="p-3.5 rounded-xl border space-y-3"
                  style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold">2. Text Conditions</span>
                      <select
                        value={conditionLogic}
                        onChange={(e) => setConditionLogic(e.target.value as RuleConditionLogic)}
                        className="rounded border px-2 py-0.5 text-[11px] font-medium"
                        style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                      >
                        <option value="ALL">Match ALL (AND)</option>
                        <option value="ANY">Match ANY (OR)</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setConditions((prev) => [...prev, { field: 'USER_NOTES', operator: 'CONTAINS', value: '' }])
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium cursor-pointer"
                      style={{ backgroundColor: 'var(--mt-surface)', borderColor: 'var(--mt-border)' }}
                    >
                      <Plus className="w-3 h-3" /> Add Condition
                    </button>
                  </div>

                  <div className="space-y-2">
                    {conditions.length === 0 ? (
                      <div className="text-[11px] italic" style={{ color: 'var(--mt-muted)' }}>
                        No text conditions &mdash; rule will match all transactions matching the Scope Filters above.
                      </div>
                    ) : (
                      conditions.map((cond, idx) => (
                        <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                          <select
                            value={cond.field}
                            onChange={(e) =>
                              setConditions((prev) =>
                                prev.map((c, i) => (i === idx ? { ...c, field: e.target.value as RuleField } : c))
                              )
                            }
                            className="sm:col-span-4 rounded-lg border px-2.5 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            {Object.entries(FIELD_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>{label}</option>
                            ))}
                          </select>

                          <select
                            value={cond.operator}
                            onChange={(e) =>
                              setConditions((prev) =>
                                prev.map((c, i) => (i === idx ? { ...c, operator: e.target.value as RuleOperator } : c))
                              )
                            }
                            className="sm:col-span-3 rounded-lg border px-2.5 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          >
                            {Object.entries(OPERATOR_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>{label}</option>
                            ))}
                          </select>

                          <input
                            type="text"
                            value={cond.value}
                            onChange={(e) =>
                              setConditions((prev) =>
                                prev.map((c, i) => (i === idx ? { ...c, value: e.target.value } : c))
                              )
                            }
                            placeholder="e.g. momo or @okicici"
                            className="sm:col-span-4 rounded-lg border px-2.5 py-1.5"
                            style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                          />

                          <button
                            type="button"
                            onClick={() => setConditions((prev) => prev.filter((_, i) => i !== idx))}
                            className="sm:col-span-1 p-1.5 flex justify-center cursor-pointer"
                            style={{ color: 'var(--mt-muted)' }}
                            title="Remove condition"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Action */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Assign Category *</label>
                    <select
                      value={ruleCategoryId}
                      onChange={(e) => setRuleCategoryId(e.target.value)}
                      className="w-full rounded-lg border px-3 py-2"
                      style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                    >
                      <CategorySelectOptions categories={categories} placeholder="Select Category..." />
                    </select>
                  </div>

                  <div>
                    <label className="block mb-1" style={{ color: 'var(--mt-muted)' }}>Friendly Label (Optional)</label>
                    <input
                      type="text"
                      value={ruleLabel}
                      onChange={(e) => setRuleLabel(e.target.value)}
                      placeholder="e.g. Swiggy, Fuel Station"
                      className="w-full rounded-lg border px-3 py-2"
                      style={{ backgroundColor: 'var(--mt-bg)', borderColor: 'var(--mt-border)', color: 'var(--mt-text)' }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-2">
                  {(ruleDirection === 'CREDIT' || ruleDirection === '') && (
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={markAsReimbursement}
                        onChange={(e) => setMarkAsReimbursement(e.target.checked)}
                        className="accent-current"
                      />
                      <span>Mark matching Credits as Friend Reimbursement (exclude from Salary/Income)</span>
                    </label>
                  )}

                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={overwriteExisting}
                      onChange={(e) => setOverwriteExisting(e.target.checked)}
                      className="accent-current"
                    />
                    <span>Apply immediately to already-categorized transactions (overwrite existing categories)</span>
                  </label>
                </div>

                {ruleModalError && (
                  <div
                    className="p-3 rounded-xl border text-xs"
                    style={{ backgroundColor: 'var(--mt-warn-soft)', borderColor: 'var(--mt-warn)', color: 'var(--mt-warn)' }}
                  >
                    {ruleModalError}
                  </div>
                )}

                {/* Live Test Preview Box */}
                {previewResult && (
                  <div
                    className="p-3.5 rounded-xl border space-y-2"
                    style={{ backgroundColor: 'var(--mt-blue-soft)', borderColor: 'var(--mt-border)' }}
                  >
                    <div className="font-semibold" style={{ color: 'var(--mt-blue)' }}>
                      Preview: Matches {previewResult.totalMatches} existing transaction{previewResult.totalMatches === 1 ? '' : 's'}
                      {previewResult.uncategorizedMatches > 0 ? ` (${previewResult.uncategorizedMatches} currently uncategorized)` : ''}
                    </div>
                    {previewResult.sampleTransactions.length > 0 && (
                      <div className="space-y-1 text-[11px]">
                        {previewResult.sampleTransactions.map((t) => (
                          <div key={t.id} className="flex justify-between gap-2">
                            <span className="truncate">
                              {formatDate(t.transactionDate)} &middot; {t.payeeName || t.rawDescription.slice(0, 30)}
                              {t.userNotes ? ` ("${t.userNotes}")` : ''}
                            </span>
                            <span className="font-mono-num shrink-0">
                              {t.direction === 'CREDIT' ? '+' : '-'}{formatINR(t.amount)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--mt-border)' }}>
                <button
                  type="button"
                  disabled={previewRuleMutation.isPending}
                  onClick={() => previewRuleMutation.mutate()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-medium cursor-pointer mt-press"
                  style={{ backgroundColor: 'var(--mt-surface-soft)', borderColor: 'var(--mt-border)' }}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  {previewRuleMutation.isPending ? 'Testing...' : 'Test Rule'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => { setShowAddRuleModal(false); setEditingRuleId(null); }}
                    className="px-4 py-2 rounded-lg border text-xs cursor-pointer mt-press"
                    style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                  >
                    Cancel
                  </button>
                  <button
                    disabled={!canSaveRule || saveRuleMutation.isPending}
                    onClick={() => saveRuleMutation.mutate()}
                    className="px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer mt-press"
                    style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                  >
                    {editingRuleId ? 'Update Rule' : 'Save & Apply'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ADD CATEGORY / SUBCATEGORY MODAL */}
      <AnimatePresence>
        {showAddCategoryModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2 }}
              className="mt-card rounded-2xl max-w-sm w-full p-6 space-y-4"
              style={{ boxShadow: 'var(--mt-shadow-float)' }}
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
                  className="px-4 py-2 rounded-lg border text-xs cursor-pointer mt-press"
                  style={{ borderColor: 'var(--mt-border)', color: 'var(--mt-muted)' }}
                >
                  Cancel
                </button>
                <button
                  disabled={!newCatName || createCategoryMutation.isPending}
                  onClick={() => createCategoryMutation.mutate()}
                  className="px-4 py-2 rounded-lg text-xs font-medium disabled:opacity-40 cursor-pointer mt-press"
                  style={{ backgroundColor: 'var(--mt-accent)', color: 'var(--mt-accent-fg)' }}
                >
                  Save
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
};
