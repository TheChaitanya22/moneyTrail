package com.chaitanya.moneytrail.statement;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AccountMappingRequest {

    @NotBlank(message = "Date column is required")
    private String dateColumn;

    @NotBlank(message = "Date format is required")
    private String dateFormat; // e.g. "dd,MM,yyyy" or "dd/MM/yyyy"

    @NotBlank(message = "Description column is required")
    private String descriptionColumn;

    private String debitColumn;
    private String creditColumn;
    private String amountColumn;
    private String typeColumn;
    private String balanceColumn;

    @Builder.Default
    private boolean hasHeader = true;

    @Builder.Default
    private int skipRows = 0;
}
