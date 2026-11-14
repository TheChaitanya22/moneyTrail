package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.Category;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Prioritized categorization rule for mapping raw payees/VPAs/keywords to categories.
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

    @Builder.Default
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
