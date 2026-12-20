package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.account.Account;
import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.transaction.PaymentMode;
import com.chaitanya.moneytrail.transaction.TransactionDirection;
import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Prioritized categorization rule for mapping raw payees/VPAs/notes/accounts/conditions to categories.
 */
@Entity
@Table(name = "categorization_rules")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CategorizationRule {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "rule_name", length = 120)
    private String ruleName;

    @Builder.Default
    @Column(name = "priority", nullable = false)
    private int priority = 100;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "match_type", nullable = false, length = 30)
    private RuleMatchType matchType = RuleMatchType.KEYWORD_CONTAINS;

    @Builder.Default
    @Column(name = "match_pattern", nullable = false, length = 255)
    private String matchPattern = "";

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "account_id")
    private Account account;

    @Enumerated(EnumType.STRING)
    @Column(name = "direction", length = 10)
    private TransactionDirection direction;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", length = 20)
    private PaymentMode paymentMode;

    @Column(name = "min_amount", precision = 14, scale = 2)
    private BigDecimal minAmount;

    @Column(name = "max_amount", precision = 14, scale = 2)
    private BigDecimal maxAmount;

    @Builder.Default
    @Enumerated(EnumType.STRING)
    @Column(name = "condition_logic", nullable = false, length = 10)
    private RuleConditionLogic conditionLogic = RuleConditionLogic.ALL;

    @Column(name = "conditions_json", columnDefinition = "TEXT")
    private String conditionsJson;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "target_category_id", nullable = false)
    private Category targetCategory;

    @Column(name = "payee_label", length = 150)
    private String payeeLabel;

    @Builder.Default
    @Column(name = "mark_as_reimbursement", nullable = false)
    private boolean markAsReimbursement = false;

    @Builder.Default
    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }
}
