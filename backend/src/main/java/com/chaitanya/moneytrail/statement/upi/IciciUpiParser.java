package com.chaitanya.moneytrail.statement.upi;

import org.springframework.stereotype.Component;

import java.util.Optional;

/**
 * Strategy implementation for ICICI Bank UPI statement narrations.
 *
 * Example ICICI statement narration format:
 * "UPI/Shyam ras/XX8382@ybl/momo/YES BANK L/667272819475/ICI410eff52784b4a669540c732b84dcf70"
 * "UPI/Blinkit/XX.rzp@hdfcban/Pay via Ra/HDFC BANK/210125828655/UPI33c4afd3b9035c32b6329ba282c2b9b7"
 *
 * Layout (slash-separated):
 * Part 0: "UPI"
 * Part 1: Payee Name (e.g. "Shyam ras", "Blinkit", "Pizza Hut")
 * Part 2: Payee VPA / UPI ID (e.g. "XX8382@ybl", "XX.rzp@hdfcban")
 * Part 3: User Note / Remark (e.g. "momo", "Pay via Ra", "petrol")
 * Part 4: Beneficiary/Remitter Bank (e.g. "YES BANK L", "HDFC BANK")
 * Part 5: 12-digit UPI RRN (e.g. "667272819475")
 * Part 6: Internal Bank Order/Txn Reference
 */
@Component
public class IciciUpiParser implements UpiNarrationParser {

    @Override
    public boolean supports(String bankName) {
        if (bankName == null) {
            return false;
        }
        String normalized = bankName.trim().toLowerCase();
        return normalized.contains("icici");
    }

    @Override
    public Optional<ParsedUpiInfo> parse(String rawDescription) {
        // TODO (Mentorship Task 2.2):
        // Implement the ICICI narration parsing logic here!
        //
        // Step 1: Check if rawDescription is null or doesn't start with "UPI/" (ignore whitespace/case).
        //         If invalid, return Optional.empty().
        //
        // Step 2: Split rawDescription by delimiter "/".
        //         Notice: in ICICI narrations there are typically at least 6 or 7 parts.
        //         Check if parts.length >= 6.
        //
        // Step 3: Extract and trim each component:
        //         - payeeName = parts[1].trim()
        //         - payeeVpa  = parts[2].trim()
        //         - userRemark = parts[3].trim() (if "NO REMARK" or equals "UPI", you can normalize to null or keep it)
        //         - beneficiaryBank = parts[4].trim()
        //         - upiRefNumber = parts[5].trim()
        //         - internalOrderRef = (parts.length > 6) ? parts[6].trim() : null
        //
        // Step 4: Build and return Optional.of(ParsedUpiInfo.builder()...build()).
        //
        // Tip: You can implement this using String.split("/") or a java.util.regex.Pattern.
        // Try implementing it below, and run the unit test: IciciUpiParserTest!

        if (rawDescription == null || !rawDescription.trim().toUpperCase().startsWith("UPI/")) {
            return Optional.empty();
        }

        String[] parts = rawDescription.trim().split("/");
        if (parts.length < 6) {
            return Optional.empty();
        }

        String payeeName = parts[1].trim();
        String payeeVpa = parts[2].trim();

        // Locate the 12-digit UPI RRN from the right so slashes inside user notes don't shift fields
        int rrnIndex = -1;
        for (int i = parts.length - 1; i >= 5; i--) {
            if (parts[i].trim().matches("\\d{12}")) {
                rrnIndex = i;
                break;
            }
        }

        String userRemark;
        String bank;
        String rrn;
        String internalRef;

        if (rrnIndex != -1) {
            rrn = parts[rrnIndex].trim();
            bank = parts[rrnIndex - 1].trim();
            internalRef = (rrnIndex + 1 < parts.length) ? parts[rrnIndex + 1].trim() : null;
            StringBuilder remarkBuilder = new StringBuilder();
            for (int i = 3; i <= rrnIndex - 2; i++) {
                if (!remarkBuilder.isEmpty()) remarkBuilder.append("/");
                remarkBuilder.append(parts[i].trim());
            }
            userRemark = remarkBuilder.toString().trim();
        } else {
            userRemark = parts[3].trim();
            bank = parts[4].trim();
            rrn = parts[5].trim();
            internalRef = parts.length > 6 ? parts[6].trim() : null;
        }

        // Clean up placeholder remarks
        if (userRemark.isEmpty() || "NO REMARK".equalsIgnoreCase(userRemark) || "UPI".equalsIgnoreCase(userRemark)) {
            userRemark = null;
        }

        return Optional.of(ParsedUpiInfo.builder()
                .payeeName(payeeName)
                .payeeVpa(payeeVpa)
                .userRemark(userRemark)
                .beneficiaryBank(bank)
                .upiRefNumber(rrn)
                .internalOrderRef(internalRef)
                .build());
    }
}
