package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.transaction.TransactionDirection;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.UUID;

/**
 * Service responsible for deterministic cryptographic hashing (SHA-256)
 * of transaction fingerprints to guarantee 100% idempotent statement imports.
 */
@Service
public class DeduplicationService {

    /**
     * Computes a SHA-256 hash representing a unique transaction fingerprint.
     *
     * @param accountId       bank account UUID
     * @param transactionDate date of transaction
     * @param amount          transaction amount (normalized to 2 decimal places)
     * @param direction       DEBIT or CREDIT
     * @param refOrDesc       12-digit UPI RRN, or normalized description if RRN is unavailable
     * @return 64-character lowercase hexadecimal SHA-256 hash
     */
    public String computeDedupeHash(UUID accountId,
                                    LocalDate transactionDate,
                                    BigDecimal amount,
                                    TransactionDirection direction,
                                    String refOrDesc) {
        return computeDedupeHash(accountId, transactionDate, amount, direction, refOrDesc, 1);
    }

    /**
     * Computes a SHA-256 hash with an intra-day occurrence index for non-RRN rows
     * so legitimate identical same-day charges/swipes do not collide.
     */
    public String computeDedupeHash(UUID accountId,
                                    LocalDate transactionDate,
                                    BigDecimal amount,
                                    TransactionDirection direction,
                                    String refOrDesc,
                                    int occurrenceIndex) {
        if (accountId == null || transactionDate == null || amount == null || direction == null) {
            throw new IllegalArgumentException("Cannot compute dedupe hash with null mandatory components");
        }

        // Normalize amount to scale 2 (e.g. 120 -> 120.00) so formatting differences don't break hashing
        String normalizedAmount = amount.setScale(2, RoundingMode.HALF_UP).toPlainString();

        // Normalize reference/description: trim, lower-case, collapse multiple spaces
        String normalizedRef = (refOrDesc == null || refOrDesc.isBlank())
                ? "NO_REF"
                : refOrDesc.trim().toLowerCase().replaceAll("\\s+", " ");

        String rawFingerprint = String.join("|",
                accountId.toString(),
                transactionDate.toString(),
                normalizedAmount,
                direction.name(),
                normalizedRef
        );

        if (occurrenceIndex > 1) {
            rawFingerprint = rawFingerprint + "|occ:" + occurrenceIndex;
        }

        return sha256(rawFingerprint);
    }

    private String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] encodedhash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(encodedhash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm not available in JVM", e);
        }
    }
}
