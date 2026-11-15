package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.category.CategoryRepository;
import com.chaitanya.moneytrail.transaction.Transaction;
import com.chaitanya.moneytrail.transaction.TransactionRepository;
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

    public RuleEngineServiceImpl(CategorizationRuleRepository ruleRepository,
                                  CategoryRepository categoryRepository,
                                  TransactionRepository transactionRepository) {
        this.ruleRepository = ruleRepository;
        this.categoryRepository = categoryRepository;
        this.transactionRepository = transactionRepository;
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

        CategorizationRule rule = CategorizationRule.builder()
                .priority(request.getPriority())
                .matchType(request.getMatchType())
                .matchPattern(request.getMatchPattern().trim())
                .targetCategory(targetCategory)
                .payeeLabel(request.getPayeeLabel() != null ? request.getPayeeLabel().trim() : null)
                .isActive(request.isActive())
                .build();

        CategorizationRule saved = ruleRepository.save(rule);

        // Immediately auto-apply this newly created rule to past uncategorized transactions!
        applyRuleRetroactively(saved.getId());

        return CategorizationRuleResponse.fromEntity(saved);
    }

    @Override
    public CategorizationRuleResponse updateRule(UUID id, CategorizationRuleRequest request) {
        CategorizationRule rule = ruleRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found: " + id));

        Category targetCategory = categoryRepository.findById(request.getTargetCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + request.getTargetCategoryId()));

        rule.setPriority(request.getPriority());
        rule.setMatchType(request.getMatchType());
        rule.setMatchPattern(request.getMatchPattern().trim());
        rule.setTargetCategory(targetCategory);
        rule.setPayeeLabel(request.getPayeeLabel() != null ? request.getPayeeLabel().trim() : null);
        rule.setActive(request.isActive());

        CategorizationRule saved = ruleRepository.save(rule);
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
    public Optional<CategorizationResult> evaluateTransaction(Transaction txn, List<CategorizationRule> activeRules) {
        if (txn == null || activeRules == null || activeRules.isEmpty()) {
            return Optional.empty();
        }

        for (CategorizationRule rule : activeRules) {
            if (!rule.isActive()) continue;

            if (matches(txn, rule)) {
                return Optional.of(new CategorizationResult(
                        rule.getTargetCategory(),
                        rule.getPayeeLabel(),
                        rule.getId()
                ));
            }
        }

        return Optional.empty();
    }

    @Override
    public int applyRuleRetroactively(UUID ruleId) {
        CategorizationRule rule = ruleRepository.findById(ruleId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Rule not found: " + ruleId));

        if (!rule.isActive()) {
            return 0;
        }

        List<Transaction> uncategorized = transactionRepository.findByIsCategorizedFalse();
        List<Transaction> updated = new ArrayList<>();

        for (Transaction txn : uncategorized) {
            if (matches(txn, rule)) {
                txn.setCategory(rule.getTargetCategory());
                if (rule.getPayeeLabel() != null && !rule.getPayeeLabel().isBlank()) {
                    txn.setPayeeName(rule.getPayeeLabel());
                }
                txn.setCategorized(true);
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
        List<CategorizationRule> activeRules = ruleRepository.findByIsActiveTrueOrderByPriorityAsc();
        if (activeRules.isEmpty()) {
            return 0;
        }

        List<Transaction> uncategorized = transactionRepository.findByIsCategorizedFalse();
        List<Transaction> updated = new ArrayList<>();

        for (Transaction txn : uncategorized) {
            Optional<CategorizationResult> match = evaluateTransaction(txn, activeRules);
            if (match.isPresent()) {
                CategorizationResult result = match.get();
                txn.setCategory(result.category());
                if (result.friendlyPayeeLabel() != null && !result.friendlyPayeeLabel().isBlank()) {
                    txn.setPayeeName(result.friendlyPayeeLabel());
                }
                txn.setCategorized(true);
                updated.add(txn);
            }
        }

        if (!updated.isEmpty()) {
            transactionRepository.saveAll(updated);
        }

        return updated.size();
    }

    private boolean matches(Transaction txn, CategorizationRule rule) {
        String pattern = rule.getMatchPattern();
        if (pattern == null || pattern.isBlank()) return false;

        String patternLower = pattern.trim().toLowerCase();

        return switch (rule.getMatchType()) {
            case EXACT_VPA -> txn.getPayeeVpa() != null && txn.getPayeeVpa().trim().equalsIgnoreCase(pattern.trim());
            case VPA_CONTAINS -> txn.getPayeeVpa() != null && txn.getPayeeVpa().toLowerCase().contains(patternLower);
            case KEYWORD_CONTAINS -> containsKeyword(txn, patternLower);
            case REGEX -> matchesRegex(txn, pattern);
        };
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
        return false;
    }

    private boolean matchesRegex(Transaction txn, String regexPattern) {
        try {
            Pattern p = Pattern.compile(regexPattern, Pattern.CASE_INSENSITIVE);
            if (txn.getRawDescription() != null && p.matcher(txn.getRawDescription()).find()) return true;
            if (txn.getPayeeName() != null && p.matcher(txn.getPayeeName()).find()) return true;
            if (txn.getUserNotes() != null && p.matcher(txn.getUserNotes()).find()) return true;
        } catch (Exception ignored) {}
        return false;
    }
}
