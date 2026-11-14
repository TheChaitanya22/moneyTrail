package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.account.Account;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

/**
 * Stores the saved statement column mapping for a specific bank account.
 */
@Entity
@Table(name = "account_statement_mappings")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AccountStatementMapping {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false, unique = true)
    private Account account;

    @NotBlank(message = "Date column is required")
    @Column(name = "date_column", nullable = false, length = 100)
    private String dateColumn;

    @NotBlank(message = "Date format is required")
    @Column(name = "date_format", nullable = false, length = 50)
    private String dateFormat;

    @NotBlank(message = "Description column is required")
    @Column(name = "description_column", nullable = false, length = 100)
    private String descriptionColumn;

    @Column(name = "debit_column", length = 100)
    private String debitColumn;

    @Column(name = "credit_column", length = 100)
    private String creditColumn;

    @Column(name = "amount_column", length = 100)
    private String amountColumn;

    @Column(name = "type_column", length = 100)
    private String typeColumn;

    @Column(name = "balance_column", length = 100)
    private String balanceColumn;

    @Builder.Default
    @Column(name = "has_header", nullable = false)
    private boolean hasHeader = true;

    @Builder.Default
    @Column(name = "skip_rows", nullable = false)
    private int skipRows = 0;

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
