package com.chaitanya.moneytrail.transaction;

import org.springframework.stereotype.Component;

/**
 * Classifies the payment mode of a transaction based on standard Indian bank
 * narration prefixes and keywords (e.g. UPI, POS debit card swipes, ATM cash, CMS salary, NEFT/IMPS).
 */
@Component
public class PaymentModeClassifier {

    public PaymentMode classify(String rawDescription) {
        if (rawDescription == null || rawDescription.isBlank()) {
            return PaymentMode.OTHER;
        }

        String normalized = rawDescription.toUpperCase().trim();

        // 1. UPI Transactions
        if (normalized.startsWith("UPI/") || normalized.startsWith("UPI-") || normalized.contains("/UPI/")) {
            return PaymentMode.UPI;
        }

        // 2. Card / POS Transactions (VPS, IPS, POS, DEBIT CARD)
        if (normalized.startsWith("VPS/") || normalized.startsWith("IPS/") || normalized.startsWith("POS/")
                || normalized.contains("DEBIT CARD") || normalized.contains("POS SWIPE")) {
            return PaymentMode.CARD;
        }

        // 3. ATM Cash Withdrawals (NFS, VAT, MAT, CCWD, ATM)
        if (normalized.startsWith("NFS/") || normalized.startsWith("VAT/") || normalized.startsWith("MAT/")
                || normalized.startsWith("CCWD/") || normalized.contains("ATM WDL") || normalized.contains("CASH WDL")) {
            return PaymentMode.ATM;
        }

        // 4. Bank Transfers (CMS Corporate/Salary, NEFT, IMPS, RTGS, INFT, INF, MMT)
        if (normalized.startsWith("CMS/") || normalized.startsWith("NEFT/") || normalized.startsWith("IMPS/")
                || normalized.startsWith("INFT/") || normalized.startsWith("INF/") || normalized.startsWith("MMT/")
                || normalized.startsWith("RTGS/") || normalized.contains("SALARY")) {
            return PaymentMode.TRANSFER;
        }

        return PaymentMode.OTHER;
    }
}
