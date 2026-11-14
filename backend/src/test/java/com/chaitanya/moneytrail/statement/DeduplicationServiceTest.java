package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.transaction.TransactionDirection;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class DeduplicationServiceTest {

    private DeduplicationService deduplicationService;

    @BeforeEach
    void setUp() {
        deduplicationService = new DeduplicationService();
    }

    @Test
    @DisplayName("Identical inputs produce identical SHA-256 hash (Idempotency)")
    void testIdempotency() {
        UUID accountId = UUID.randomUUID();
        LocalDate date = LocalDate.of(2026, 11, 2);
        BigDecimal amount = new BigDecimal("120.00");
        String rrn = "667272819475";

        String hash1 = deduplicationService.computeDedupeHash(accountId, date, amount, TransactionDirection.DEBIT, rrn);
        String hash2 = deduplicationService.computeDedupeHash(accountId, date, amount, TransactionDirection.DEBIT, rrn);

        assertThat(hash1).isNotNull().hasSize(64);
        assertThat(hash1).isEqualTo(hash2);
    }

    @Test
    @DisplayName("Amount scale normalization (120 vs 120.00 vs 120.000) generates identical hash")
    void testAmountNormalization() {
        UUID accountId = UUID.randomUUID();
        LocalDate date = LocalDate.of(2026, 11, 2);
        String rrn = "667272819475";

        String hash1 = deduplicationService.computeDedupeHash(accountId, date, new BigDecimal("120"), TransactionDirection.DEBIT, rrn);
        String hash2 = deduplicationService.computeDedupeHash(accountId, date, new BigDecimal("120.00"), TransactionDirection.DEBIT, rrn);
        String hash3 = deduplicationService.computeDedupeHash(accountId, date, new BigDecimal("120.000"), TransactionDirection.DEBIT, rrn);

        assertThat(hash1).isEqualTo(hash2).isEqualTo(hash3);
    }

    @Test
    @DisplayName("Self-transfers between two accounts with identical RRN produce different hashes")
    void testDifferentAccountsDifferentHash() {
        UUID iciciAccount = UUID.randomUUID();
        UUID boiAccount = UUID.randomUUID();
        LocalDate date = LocalDate.of(2026, 11, 2);
        BigDecimal amount = new BigDecimal("5000.00");
        String rrn = "667272819475";

        String iciciDebitHash = deduplicationService.computeDedupeHash(iciciAccount, date, amount, TransactionDirection.DEBIT, rrn);
        String boiCreditHash = deduplicationService.computeDedupeHash(boiAccount, date, amount, TransactionDirection.CREDIT, rrn);

        assertThat(iciciDebitHash).isNotEqualTo(boiCreditHash);
    }

    @Test
    @DisplayName("Two purchases on same day with same amount generate distinct hashes if RRN differs")
    void testTwoLegitimatePurchasesOnSameDay() {
        UUID accountId = UUID.randomUUID();
        LocalDate date = LocalDate.of(2026, 11, 3);
        BigDecimal chaiAmount = new BigDecimal("20.00");

        String chai1Hash = deduplicationService.computeDedupeHash(accountId, date, chaiAmount, TransactionDirection.DEBIT, "667367985284");
        String chai2Hash = deduplicationService.computeDedupeHash(accountId, date, chaiAmount, TransactionDirection.DEBIT, "667367985285");

        assertThat(chai1Hash).isNotEqualTo(chai2Hash);
    }

    @Test
    @DisplayName("Null mandatory fields throw IllegalArgumentException")
    void testNullValidation() {
        UUID accountId = UUID.randomUUID();
        LocalDate date = LocalDate.of(2026, 11, 2);
        BigDecimal amount = new BigDecimal("100.00");

        assertThatThrownBy(() -> deduplicationService.computeDedupeHash(null, date, amount, TransactionDirection.DEBIT, "ref"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
