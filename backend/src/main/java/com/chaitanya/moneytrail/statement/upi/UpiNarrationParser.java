package com.chaitanya.moneytrail.statement.upi;

import java.util.Optional;

/**
 * Strategy interface for parsing bank-specific UPI narration formats.
 * Different banks (ICICI, Bank of India, HDFC, SBI) use wildly different delimiter
 * conventions and ordering in their statement export narrations.
 */
public interface UpiNarrationParser {

    /**
     * Determines whether this parser supports the given bank name.
     *
     * @param bankName bank name (e.g. "ICICI Bank", "Bank of India")
     * @return true if this parser can handle the bank's format
     */
    boolean supports(String bankName);

    /**
     * Attempts to parse a raw bank statement narration into structured UPI fields.
     *
     * @param rawDescription raw description text from statement
     * @return Optional containing ParsedUpiInfo if parsed successfully, or Optional.empty()
     */
    Optional<ParsedUpiInfo> parse(String rawDescription);
}
