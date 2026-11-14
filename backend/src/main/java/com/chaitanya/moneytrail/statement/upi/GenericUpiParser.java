package com.chaitanya.moneytrail.statement.upi;

import org.springframework.stereotype.Component;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Generic fallback parser for UPI transactions when no bank-specific parser matches.
 * Uses regex heuristics to extract standard 12-digit RRN and VPA patterns.
 */
@Component
public class GenericUpiParser implements UpiNarrationParser {

    private static final Pattern RRN_PATTERN = Pattern.compile("\\b(\\d{12})\\b");
    private static final Pattern VPA_PATTERN = Pattern.compile("([a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+)");

    @Override
    public boolean supports(String bankName) {
        // Generic parser is always supported as fallback
        return true;
    }

    @Override
    public Optional<ParsedUpiInfo> parse(String rawDescription) {
        if (rawDescription == null || !rawDescription.toUpperCase().contains("UPI")) {
            return Optional.empty();
        }

        String rrn = null;
        Matcher rrnMatcher = RRN_PATTERN.matcher(rawDescription);
        if (rrnMatcher.find()) {
            rrn = rrnMatcher.group(1);
        }

        String vpa = null;
        Matcher vpaMatcher = VPA_PATTERN.matcher(rawDescription);
        if (vpaMatcher.find()) {
            vpa = vpaMatcher.group(1);
        }

        if (rrn == null && vpa == null) {
            return Optional.empty();
        }

        return Optional.of(ParsedUpiInfo.builder()
                .upiRefNumber(rrn)
                .payeeVpa(vpa)
                .build());
    }
}
