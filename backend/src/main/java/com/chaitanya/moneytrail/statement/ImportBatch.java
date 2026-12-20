package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.account.Account;
import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Tracks a statement import session (CSV/XLSX file).
 */
@Entity
@Table(name = "import_batches")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ImportBatch {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "account_id", nullable = false)
    private Account account;

    @Column(name = "file_name", nullable = false)
    private String fileName;

    @Builder.Default
    @Column(name = "total_rows", nullable = false)
    private int totalRows = 0;

    @Builder.Default
    @Column(name = "imported_rows", nullable = false)
    private int importedRows = 0;

    @Builder.Default
    @Column(name = "duplicate_rows", nullable = false)
    private int duplicateRows = 0;

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "imported_at", nullable = false, updatable = false)
    private Instant importedAt;

    public ImportBatch(Account account, String fileName, int totalRows, int importedRows, int duplicateRows) {
        this.account = account;
        this.fileName = fileName;
        this.totalRows = totalRows;
        this.importedRows = importedRows;
        this.duplicateRows = duplicateRows;
    }

    @PrePersist
    protected void onCreate() {
        this.importedAt = Instant.now();
    }
}
