package com.chaitanya.moneytrail.transaction;

import com.chaitanya.moneytrail.account.Account;
import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.statement.ImportBatch;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Core transaction entity representing an ingested, deduplicated financial record.
 */
@Entity
@Table(name = "transactions")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Transaction {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "import_batch_id")
    private ImportBatch importBatch;

    @NotNull(message = "Transaction date is required")
    @Column(name = "transaction_date", nullable = false)
    private LocalDate transactionDate;

    @Column(name = "value_date")
    private LocalDate valueDate;

    @NotNull(message = "Raw description cannot be null")
    @Column(name = "raw_description", nullable = false, columnDefinition = "TEXT")
    private String rawDescription;

    @Column(name = "clean_description", columnDefinition = "TEXT")
    private String cleanDescription;

    @NotNull(message = "Amount is required")
    @Column(name = "amount", precision = 14, scale = 2, nullable = false)
    private BigDecimal amount;

    @NotNull(message = "Direction is required")
    @Enumerated(EnumType.STRING)
    @Column(name = "direction", nullable = false, length = 10)
    private TransactionDirection direction;

    @Column(name = "balance_after", precision = 14, scale = 2)
    private BigDecimal balanceAfter;

    @NotNull(message = "Payment mode is required")
    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", nullable = false, length = 20)
    private PaymentMode paymentMode;

    @Column(name = "upi_ref_number", length = 50)
    private String upiRefNumber;

    @Column(name = "payee_vpa", length = 120)
    private String payeeVpa;

    @Column(name = "payee_name", length = 150)
    private String payeeName;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "category_id")
    private Category category;

    @Column(name = "user_notes", columnDefinition = "TEXT")
    private String userNotes;

    @Builder.Default
    @Column(name = "is_categorized", nullable = false)
    private boolean isCategorized = false;

    @Column(name = "personal_share_amount", precision = 14, scale = 2)
    private BigDecimal personalShareAmount;

    @Builder.Default
    @Column(name = "is_reimbursement", nullable = false)
    private boolean isReimbursement = false;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reimburses_transaction_id")
    private Transaction reimbursesTransaction;

    @NotNull(message = "Deduplication hash is required")
    @Column(name = "dedupe_hash", nullable = false, unique = true, length = 64)
    private String dedupeHash;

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
