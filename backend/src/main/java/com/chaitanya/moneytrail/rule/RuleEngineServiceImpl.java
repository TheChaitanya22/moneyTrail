package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.account.Account;
import com.chaitanya.moneytrail.account.AccountRepository;
import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.category.CategoryRepository;
import com.chaitanya.moneytrail.transaction.Transaction;
import com.chaitanya.moneytrail.transaction.TransactionDirection;
import com.chaitanya.moneytrail.transaction.TransactionRepository;
import com.chaitanya.moneytrail.transaction.TransactionResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.*;
import java.util.regex.Pattern;

@Service
@Transactional
public class RuleEngineServiceImpl implements RuleEngineService {

    private final CategorizationRuleRepository ruleRepository;
    private final CategoryRepository categoryRepository;
    private final TransactionRepository transactionRepository;
    private final AccountRepository accountRepository;

    public RuleEngineServiceImpl(CategorizationRuleRepository ruleRepository,
                                 CategoryRepository categoryRepository,
                                 TransactionRepository transactionRepository) {
        this(ruleRepository, categoryRepository, transactionRepository, null);
    }

    @org.springframework.beans.factory.annotation.Autowired
    public RuleEngineServiceImpl(CategorizationRuleRepository ruleRepository,
                                 CategoryRepository categoryRepository,
                                 TransactionRepository transactionRepository,
                                 AccountRepository accountRepository) {
        this.ruleRepository = ruleRepository;
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
        this.accountRepository = accountRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CategorizationRuleResponse> getAllRules() {
        return ruleRepository.findAll().stream()
                .sorted(Comparator.comparingInt(CategorizationRule::getPriority))
                .map(CategorizationRuleResponse::fromEntity)
                .toList();
    }

    @Override
    public CategorizationRuleResponse createRule(CategorizationRuleRequest request) {
        Category targetCategory = categoryRepository.findById(request.getTargetCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + request.getTargetCategoryId()));

        CategorizationRule rule = buildRuleEntity(new CategorizationRule(), request, targetCategory);
        CategorizationRule saved = ruleRepository.save(rule);

        // Auto-apply newly created rule to past transactions
        applyRuleRetroactively(saved.getId(), request.isOverwriteExisting());

        return CategorizationRuleResponse.fromEntity(saved);
    }

    @Override
    public CategorizationRuleResponse updateRule(UUID id, CategorizationRuleRequest request) {
        CategorizationRule rule = ruleRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found: " + id));

        Category targetCategory = categoryRepository.findById(request.getTargetCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + request.getTargetCategoryId()));

        buildRuleEntity(rule, request, targetCategory);
        CategorizationRule saved = ruleRepository.save(rule);

        if (request.isOverwriteExisting()) {
            applyRuleRetroactively(saved.getId(), true);
        }

        return CategorizationRuleResponse.fromEntity(saved);
    }

    @Override
    public void deleteRule(UUID id) {
        if (!ruleRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found: " + id);
        }
        ruleRepository.deleteById(id);
    }

    @Override
    @Transactional(readOnly = true)
    public RulePreviewResponse previewRule(CategorizationRuleRequest request) {
        Category dummyCategory = Category.builder()
                .id(request.getTargetCategoryId() != null ? request.getTargetCategoryId() : UUID.randomUUID())
                .name("Preview")
                .color("#64748B")
                .icon("Tag")
                .build();

        CategorizationRule tempRule = buildRuleEntity(new CategorizationRule(), request, dummyCategory);
        List<RuleCondition> conditions = RuleConditionCodec.decode(tempRule.getConditionsJson());

        List<Transaction> all = transactionRepository.findAllWithRelations();
        all.sort(Comparator.comparing(Transaction::getTransactionDate).reversed());

        List<TransactionResponse> samples = new ArrayList<>();
        int totalMatches = 0;
        int uncategorizedMatches = 0;

        for (Transaction txn : all) {
            if (matches(txn, tempRule, conditions)) {
                totalMatches++;
                if (!txn.isCategorized()) {
                    uncategorizedMatches++;
                }
                if (samples.size() < 6) {
                    samples.add(TransactionResponse.fromEntity(txn));
                }
            }
        }

        return RulePreviewResponse.builder()
                .totalMatches(totalMatches)
                .uncategorizedMatches(uncategorizedMatches)
                .sampleTransactions(samples)
                .build();
    }

    @Override
    public Optional<CategorizationResult> evaluateTransaction(Transaction txn, List<CategorizationRule> activeRules) {
        if (txn == null || activeRules == null || activeRules.isEmpty()) {
            return Optional.empty();
        }

        for (CategorizationRule rule : activeRules) {
            if (!rule.isActive()) continue;

            List<RuleCondition> conditions = RuleConditionCodec.decode(rule.getConditionsJson());
            if (matches(txn, rule, conditions)) {
                return Optional.of(new CategorizationResult(
                        rule.getTargetCategory(),
                        rule.getPayeeLabel(),
                        rule.getId(),
                        rule.isMarkAsReimbursement()
                ));
            }
        }

        return Optional.empty();
    }

    @Override
    public int applyRuleRetroactively(UUID ruleId) {
        return applyRuleRetroactively(ruleId, false);
    }

    @Override
    public int applyRuleRetroactively(UUID ruleId, boolean includeCategorized) {
        CategorizationRule rule = ruleRepository.findById(ruleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found: " + ruleId));

        if (!rule.isActive()) {
            return 0;
        }

        List<Transaction> candidates = includeCategorized
                ? transactionRepository.findAllWithRelations()
                : transactionRepository.findByIsCategorizedFalse();

        List<RuleCondition> conditions = RuleConditionCodec.decode(rule.getConditionsJson());
        List<Transaction> updated = new ArrayList<>();

        for (Transaction txn : candidates) {
            if (matches(txn, rule, conditions)) {
                applyResultToTransaction(txn, rule.getTargetCategory(), rule.getPayeeLabel(), rule.isMarkAsReimbursement());
                updated.add(txn);
            }
        }

        if (!updated.isEmpty()) {
            transactionRepository.saveAll(updated);
        }

        return updated.size();
    }

    @Override
    public int applyAllRulesRetroactively() {
        return applyAllRulesRetroactively(false);
    }

    @Override
    public int applyAllRulesRetroactively(boolean includeCategorized) {
        List<CategorizationRule> activeRules = ruleRepository.findByIsActiveTrueOrderByPriorityAsc();
        if (activeRules.isEmpty()) {
            return 0;
        }

        List<Transaction> candidates = includeCategorized
                ? transactionRepository.findAllWithRelations()
                : transactionRepository.findByIsCategorizedFalse();

        Map<UUID, List<RuleCondition>> decodedCache = new HashMap<>();
        for (CategorizationRule rule : activeRules) {
            decodedCache.put(rule.getId(), RuleConditionCodec.decode(rule.getConditionsJson()));
        }

        List<Transaction> updated = new ArrayList<>();

        for (Transaction txn : candidates) {
            for (CategorizationRule rule : activeRules) {
                if (!rule.isActive()) continue;
                if (matches(txn, rule, decodedCache.get(rule.getId()))) {
                    applyResultToTransaction(txn, rule.getTargetCategory(), rule.getPayeeLabel(), rule.isMarkAsReimbursement());
                    updated.add(txn);
                    break;
                }
            }
        }

        if (!updated.isEmpty()) {
            transactionRepository.saveAll(updated);
        }

        return updated.size();
    }

    private void applyResultToTransaction(Transaction txn, Category category, String payeeLabel, boolean markAsReimbursement) {
        txn.setCategory(category);
        if (payeeLabel != null && !payeeLabel.isBlank()) {
            txn.setPayeeName(payeeLabel);
        }
        if (markAsReimbursement && txn.getDirection() == TransactionDirection.CREDIT) {
            txn.setReimbursement(true);
        }
        txn.setCategorized(true);
    }

    private CategorizationRule buildRuleEntity(CategorizationRule rule, CategorizationRuleRequest request, Category targetCategory) {
        List<RuleCondition> cleanConditions = request.getConditions() == null
                ? Collections.emptyList()
                : request.getConditions().stream()
                .filter(c -> c != null && c.getField() != null && c.getOperator() != null
                        && c.getValue() != null && !c.getValue().isBlank())
                .map(c -> new RuleCondition(c.getField(), c.getOperator(), c.getValue().trim()))
                .toList();

        boolean hasScopeFilter = request.getAccountId() != null
                || request.getDirection() != null
                || request.getPaymentMode() != null
                || request.getMinAmount() != null
                || request.getMaxAmount() != null;

        String rawPattern = request.getMatchPattern() != null ? request.getMatchPattern().trim() : "";

        if (cleanConditions.isEmpty() && rawPattern.isBlank() && !hasScopeFilter) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Add at least one matching condition, pattern, or scope filter (account, direction, mode, amount).");
        }

        if (request.getMinAmount() != null && request.getMaxAmount() != null
                && request.getMinAmount().compareTo(request.getMaxAmount()) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Minimum amount cannot exceed maximum amount");
        }

        // Validate regex patterns eagerly so typos return 400 instead of silently never matching
        for (RuleCondition cond : cleanConditions) {
            if (cond.getOperator() == RuleOperator.REGEX) {
                validateRegex(cond.getValue());
            }
        }
        RuleMatchType derivedType = request.getMatchType() != null ? request.getMatchType() : RuleMatchType.KEYWORD_CONTAINS;
        if (derivedType == RuleMatchType.REGEX && !rawPattern.isBlank()) {
            validateRegex(rawPattern);
        }

        Account scopedAccount = null;
        if (request.getAccountId() != null && accountRepository != null) {
            scopedAccount = accountRepository.findById(request.getAccountId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Account not found: " + request.getAccountId()));
        }

        // Store "" (not a synthetic summary string) when using structured conditions or pure scope filters
        String derivedPattern = rawPattern.length() > 255 ? rawPattern.substring(0, 255) : rawPattern;

        rule.setRuleName(request.getRuleName() != null && !request.getRuleName().isBlank() ? request.getRuleName().trim() : null);
        rule.setPriority(request.getPriority());
        rule.setMatchType(derivedType);
        rule.setMatchPattern(derivedPattern);
        rule.setAccount(scopedAccount);
        rule.setDirection(request.getDirection());
        rule.setPaymentMode(request.getPaymentMode());
        rule.setMinAmount(request.getMinAmount());
        rule.setMaxAmount(request.getMaxAmount());
        rule.setConditionLogic(request.getConditionLogic() != null ? request.getConditionLogic() : RuleConditionLogic.ALL);
        rule.setConditionsJson(RuleConditionCodec.encode(cleanConditions));
        rule.setTargetCategory(targetCategory);
        rule.setPayeeLabel(request.getPayeeLabel() != null && !request.getPayeeLabel().isBlank() ? request.getPayeeLabel().trim() : null);
        rule.setMarkAsReimbursement(request.isMarkAsReimbursement());
        rule.setActive(request.isActive());
        return rule;
    }

    private void validateRegex(String regexPattern) {
        if (regexPattern.length() > 160) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Regex pattern must be 160 characters or fewer.");
        }
        try {
            Pattern.compile(regexPattern, Pattern.CASE_INSENSITIVE);
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid regex pattern: " + e.getMessage());
        }
    }

    private boolean matches(Transaction txn, CategorizationRule rule, List<RuleCondition> conditions) {
        // 1. Scope filters must ALL pass when set
        if (rule.getAccount() != null) {
            if (txn.getAccount() == null || !rule.getAccount().getId().equals(txn.getAccount().getId())) {
                return false;
            }
        }
        if (rule.getDirection() != null && txn.getDirection() != rule.getDirection()) {
            return false;
        }
        if (rule.getPaymentMode() != null && txn.getPaymentMode() != rule.getPaymentMode()) {
            return false;
        }
        if (rule.getMinAmount() != null) {
            if (txn.getAmount() == null || txn.getAmount().compareTo(rule.getMinAmount()) < 0) {
                return false;
            }
        }
        if (rule.getMaxAmount() != null) {
            if (txn.getAmount() == null || txn.getAmount().compareTo(rule.getMaxAmount()) > 0) {
                return false;
            }
        }

        // 2. Structured flexible conditions
        if (conditions != null && !conditions.isEmpty()) {
            boolean matchAny = rule.getConditionLogic() == RuleConditionLogic.ANY;
            if (matchAny) {
                for (RuleCondition cond : conditions) {
                    if (matchesCondition(txn, cond)) return true;
                }
                return false;
            } else {
                for (RuleCondition cond : conditions) {
                    if (!matchesCondition(txn, cond)) return false;
                }
                return true;
            }
        }

        // 3. Legacy flat pattern fallback (empty pattern = pure scope-only rule)
        String pattern = rule.getMatchPattern();
        if (pattern == null || pattern.isBlank()) {
            return rule.getAccount() != null || rule.getDirection() != null || rule.getPaymentMode() != null
                    || rule.getMinAmount() != null || rule.getMaxAmount() != null;
        }

        String patternLower = pattern.trim().toLowerCase();

        return switch (rule.getMatchType()) {
            case EXACT_VPA -> txn.getPayeeVpa() != null && txn.getPayeeVpa().trim().equalsIgnoreCase(pattern.trim());
            case VPA_CONTAINS -> txn.getPayeeVpa() != null && txn.getPayeeVpa().toLowerCase().contains(patternLower);
            case KEYWORD_CONTAINS -> containsKeyword(txn, patternLower);
            case REGEX -> matchesRegex(txn, pattern);
        };
    }

    private boolean matchesCondition(Transaction txn, RuleCondition cond) {
        if (cond == null || cond.getField() == null || cond.getOperator() == null || cond.getValue() == null) {
            return false;
        }
        String needle = cond.getValue().trim();
        if (needle.isEmpty()) return false;

        if (cond.getField() == RuleField.ANY_TEXT) {
            List<String> fields = List.of(
                    safe(txn.getRawDescription()),
                    safe(txn.getPayeeName()),
                    safe(txn.getPayeeVpa()),
                    safe(txn.getUserNotes())
            );
            if (cond.getOperator() == RuleOperator.NOT_CONTAINS) {
                return fields.stream().noneMatch(f -> f.toLowerCase().contains(needle.toLowerCase()));
            }
            return fields.stream().anyMatch(f -> evaluateStringOperator(f, cond.getOperator(), needle));
        }

        String target = switch (cond.getField()) {
            case PAYEE_VPA -> safe(txn.getPayeeVpa());
            case PAYEE_NAME -> safe(txn.getPayeeName());
            case USER_NOTES -> safe(txn.getUserNotes());
            case RAW_DESCRIPTION -> safe(txn.getRawDescription());
            case ANY_TEXT -> "";
        };

        return evaluateStringOperator(target, cond.getOperator(), needle);
    }

    private boolean evaluateStringOperator(String target, RuleOperator op, String needle) {
        String hay = target == null ? "" : target.trim();
        String hayLower = hay.toLowerCase();
        String needleLower = needle.toLowerCase();

        return switch (op) {
            case CONTAINS -> hayLower.contains(needleLower);
            case EQUALS -> !hay.isEmpty() && hay.equalsIgnoreCase(needle);
            case STARTS_WITH -> hayLower.startsWith(needleLower);
            case NOT_CONTAINS -> !hayLower.contains(needleLower);
            case REGEX -> {
                if (hay.isEmpty()) yield false;
                try {
                    yield Pattern.compile(needle, Pattern.CASE_INSENSITIVE).matcher(hay).find();
                } catch (Exception ignored) {
                    yield false;
                }
            }
        };
    }

    private String safe(String s) {
        return s == null ? "" : s;
    }

    private boolean containsKeyword(Transaction txn, String keywordLower) {
        if (txn.getRawDescription() != null && txn.getRawDescription().toLowerCase().contains(keywordLower)) {
            return true;
        }
        if (txn.getPayeeName() != null && txn.getPayeeName().toLowerCase().contains(keywordLower)) {
            return true;
        }
        if (txn.getUserNotes() != null && txn.getUserNotes().toLowerCase().contains(keywordLower)) {
            return true;
        }
        if (txn.getPayeeVpa() != null && txn.getPayeeVpa().toLowerCase().contains(keywordLower)) {
            return true;
        }
        return false;
    }

    private boolean matchesRegex(Transaction txn, String regexPattern) {
        try {
            Pattern p = Pattern.compile(regexPattern, Pattern.CASE_INSENSITIVE);
            if (txn.getRawDescription() != null && p.matcher(txn.getRawDescription()).find()) return true;
            if (txn.getPayeeName() != null && p.matcher(txn.getPayeeName()).find()) return true;
            if (txn.getUserNotes() != null && p.matcher(txn.getUserNotes()).find()) return true;
            if (txn.getPayeeVpa() != null && p.matcher(txn.getPayeeVpa()).find()) return true;
        } catch (Exception ignored) {}
        return false;
    }
}
