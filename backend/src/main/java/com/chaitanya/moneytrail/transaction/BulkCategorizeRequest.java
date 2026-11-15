package com.chaitanya.moneytrail.transaction;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class BulkCategorizeRequest {

    @NotEmpty(message = "Transaction IDs cannot be empty")
    private List<UUID> transactionIds;

    @NotNull(message = "Category ID is required")
    private UUID categoryId;
}
