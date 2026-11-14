package com.chaitanya.moneytrail.statement.upi;

import org.springframework.stereotype.Component;

import java.util.List;

/**
 * Registry and factory for selecting the appropriate UpiNarrationParser based on bank name.
 */
@Component
public class UpiParserFactory {

    private final List<UpiNarrationParser> parsers;
    private final GenericUpiParser fallbackParser;

    public UpiParserFactory(List<UpiNarrationParser> parsers, GenericUpiParser fallbackParser) {
        this.parsers = parsers;
        this.fallbackParser = fallbackParser;
    }

    /**
     * Resolves the best parser for the specified bank name.
     * Searches bank-specific parsers first; falls back to GenericUpiParser if none match.
     */
    public UpiNarrationParser getParser(String bankName) {
        if (bankName == null) {
            return fallbackParser;
        }

        return parsers.stream()
                .filter(p -> !(p instanceof GenericUpiParser))
                .filter(p -> p.supports(bankName))
                .findFirst()
                .orElse(fallbackParser);
    }
}
