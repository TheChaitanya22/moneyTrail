package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.account.Account;
import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;

import java.time.Instant;
import java.util.UUID;

/**
 * Stores the saved statement column mapping for a specific bank account.
 *
 * TODO (Mentorship Task 1.3):
 * Review this entity:
 * 1. Note the @OneToOne relationship with Account (with UNIQUE constraint on account_id).
 * 2. Ensure date format options (e.g. "dd/MM/yyyy", "dd-MM-yyyy") can be captured.
 * 3. Notice debitColumn, creditColumn, amountColumn, typeColumn - why do some banks need
 *    debit/credit separately (like ICICI/BOI) while others use a single amount + CR/DR type?
 */
@Entity
@Table(name = "account_statement_mappings")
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

    @Column(name = "has_header", nullable = false)
    private boolean hasHeader = true;

    @Column(name = "skip_rows", nullable = false)
    private int skipRows = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public AccountStatementMapping() {}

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

    public Account getAccount() { return account; }
    public void setAccount(Account account) { this.account = account; }

    public String getDateColumn() { return dateColumn; }
    public void setDateColumn(String dateColumn) { this.dateColumn = dateColumn; }

    public String getDateFormat() { return dateFormat; }
    public void setDateFormat(String dateFormat) { this.dateFormat = dateFormat; }

    public String getDescriptionColumn() { return descriptionColumn; }
    public void setDescriptionColumn(String descriptionColumn) { this.descriptionColumn = descriptionColumn; }

    public String getDebitColumn() { return debitColumn; }
    public void setDebitColumn(String debitColumn) { this.debitColumn = debitColumn; }

    public String getCreditColumn() { return creditColumn; }
    public void setCreditColumn(String creditColumn) { this.creditColumn = creditColumn; }

    public String getAmountColumn() { return amountColumn; }
    public void setAmountColumn(String amountColumn) { this.amountColumn = amountColumn; }

    public String getTypeColumn() { return typeColumn; }
    public void setTypeColumn(String typeColumn) { this.typeColumn = typeColumn; }

    public String getBalanceColumn() { return balanceColumn; }
    public void setBalanceColumn(String balanceColumn) { this.balanceColumn = balanceColumn; }

    public boolean isHasHeader() { return hasHeader; }
    public void setHasHeader(boolean hasHeader) { this.hasHeader = hasHeader; }

    public int getSkipRows() { return skipRows; }
    public void setSkipRows(int skipRows) { this.skipRows = skipRows; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
