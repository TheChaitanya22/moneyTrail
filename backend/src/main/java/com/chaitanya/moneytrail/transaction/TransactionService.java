package com.chaitanya.moneytrail.transaction;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

import java.util.UUID;

public interface TransactionService {

    Page<TransactionResponse> searchTransactions(TransactionFilter filter, Pageable pageable);

    TransactionResponse getTransactionById(UUID id);

    TransactionResponse updateTransaction(UUID id, TransactionUpdateRequest request);

    int bulkCategorize(BulkCategorizeRequest request);
}
