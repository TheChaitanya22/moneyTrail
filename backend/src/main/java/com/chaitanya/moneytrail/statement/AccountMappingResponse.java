package com.chaitanya.moneytrail.statement;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AccountMappingResponse {
    private UUID id;
    private UUID accountId;
    private String dateColumn;
    private String dateFormat;
    private String descriptionColumn;
    private String debitColumn;
    private String creditColumn;
    private String amountColumn;
    private String typeColumn;
    private String balanceColumn;
    private boolean hasHeader;
    private int skipRows;

    public static AccountMappingResponse fromEntity(AccountStatementMapping entity) {
        return AccountMappingResponse.builder()
                .id(entity.getId())
                .accountId(entity.getAccount().getId())
                .dateColumn(entity.getDateColumn())
                .dateFormat(entity.getDateFormat())
                .descriptionColumn(entity.getDescriptionColumn())
                .debitColumn(entity.getDebitColumn())
                .creditColumn(entity.getCreditColumn())
                .amountColumn(entity.getAmountColumn())
                .typeColumn(entity.getTypeColumn())
                .balanceColumn(entity.getBalanceColumn())
                .hasHeader(entity.isHasHeader())
                .skipRows(entity.getSkipRows())
                .build();
    }
}
