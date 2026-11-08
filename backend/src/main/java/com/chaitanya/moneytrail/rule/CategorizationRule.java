package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.Category;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

/**
 * Prioritized categorization rule for mapping raw payees/VPAs/keywords to categories.
 *
 * TODO (Mentorship Task 1.5):
 * 1. Notice 'priority' field: We sort rules in ascending order (priority 1 matches before priority 100).
 * 2. Notice 'targetCategory': ManyToOne association to Category.
 * 3. Notice 'payeeLabel': When matched, updates the transaction's friendly payee_name (e.g. "Swiggy").
 */
@Entity
@Table(name = "categorization_rules")
public class CategorizationRule {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Column(name = "priority", nullable = false)
    private int priority = 100;

    @NotNull(message = "Match type is required")
    @Enumerated(EnumType.STRING)
    @Column(name = "match_type", nullable = false, length = 30)
    private RuleMatchType matchType;

    @NotBlank(message = "Match pattern is required")
    @Column(name = "match_pattern", nullable = false, length = 255)
    private String matchPattern;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "target_category_id", nullable = false)
    private Category targetCategory;

    @Column(name = "payee_label", length = 150)
    private String payeeLabel;

    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public CategorizationRule() {}

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
        this.updatedAt = Instant.now();
    }

    @PreUpdate
    protected void onUpdate() {
        this.updatedAt = Instant.now();
    }

    // Getters and Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public int getPriority() { return priority; }
    public void setPriority(int priority) { this.priority = priority; }

    public RuleMatchType getMatchType() { return matchType; }
    public void setMatchType(RuleMatchType matchType) { this.matchType = matchType; }

    public String getMatchPattern() { return matchPattern; }
    public void setMatchPattern(String matchPattern) { this.matchPattern = matchPattern; }

    public Category getTargetCategory() { return targetCategory; }
    public void setTargetCategory(Category targetCategory) { this.targetCategory = targetCategory; }

    public String getPayeeLabel() { return payeeLabel; }
    public void setPayeeLabel(String payeeLabel) { this.payeeLabel = payeeLabel; }

    public boolean isActive() { return isActive; }
    public void setActive(boolean active) { isActive = active; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
