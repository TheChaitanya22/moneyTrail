package com.chaitanya.moneytrail.statement.upi;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Normalized result of parsing a UPI narration string from a bank statement.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ParsedUpiInfo {

    /**
     * Cleaned or raw payee name extracted from the narration (e.g. "Shyam ras", "SWIGGY", "Blinkit").
     */
    private String payeeName;

    /**
     * Virtual Payment Address / UPI ID (e.g. "XX8382@ybl", "XX.rzp@hdfcban", "XXiggy@icici").
     */
    private String payeeVpa;

    /**
     * User's attached note or transaction remark (e.g. "momo", "dahi", "petrol", "Pani puri").
     */
    private String userRemark;

    /**
     * 12-digit UPI Retrieval Reference Number (RRN) issued by NPCI.
     */
    private String upiRefNumber;

    /**
     * Beneficiary or remitter bank name mentioned in narration (e.g. "YES BANK L", "HDFC BANK").
     */
    private String beneficiaryBank;

    /**
     * Internal bank order or transaction reference.
     */
    private String internalOrderRef;
}
