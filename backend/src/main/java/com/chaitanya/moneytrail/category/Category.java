package com.chaitanya.moneytrail.category;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Spending category (e.g. Food, Groceries, Rent).
 */
@Entity
@Table(name = "categories")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Category {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @NotBlank(message = "Category name cannot be blank")
    @Size(max = 50)
    @Column(name = "name", nullable = false, unique = true, length = 50)
    private String name;

    @NotBlank(message = "Category color is required")
    @Column(name = "color", nullable = false, length = 7)
    private String color;

    @NotBlank(message = "Category icon is required")
    @Column(name = "icon", nullable = false, length = 50)
    private String icon;

    @Builder.Default
    @Column(name = "is_system", nullable = false)
    private boolean isSystem = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private Category parent;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    public Category(String name, String color, String icon, boolean isSystem) {
        this.name = name;
        this.color = color;
        this.icon = icon;
        this.isSystem = isSystem;
    }

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
    }
}
