package com.chaitanya.moneytrail.transaction;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.category.CategoryRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

@Service
@Transactional
public class TransactionServiceImpl implements TransactionService {

    private final TransactionRepository transactionRepository;
    private final CategoryRepository categoryRepository;

    public TransactionServiceImpl(TransactionRepository transactionRepository,
                                  CategoryRepository categoryRepository) {
        this.transactionRepository = transactionRepository;
        this.categoryRepository = categoryRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public Page<TransactionResponse> searchTransactions(TransactionFilter filter, Pageable pageable) {
        return transactionRepository.findAll(TransactionSpecification.withFilter(filter), pageable)
                .map(TransactionResponse::fromEntity);
    }

    @Override
    @Transactional(readOnly = true)
    public TransactionResponse getTransactionById(UUID id) {
        return transactionRepository.findById(id)
                .map(TransactionResponse::fromEntity)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found: " + id));
    }

    @Override
    public TransactionResponse updateTransaction(UUID id, TransactionUpdateRequest request) {
        Transaction txn = transactionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found: " + id));

        if (request.getCategoryId() != null) {
            Category category = categoryRepository.findById(request.getCategoryId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + request.getCategoryId()));
            txn.setCategory(category);
            txn.setCategorized(true);
        }

        if (request.getPayeeName() != null) {
            txn.setPayeeName(request.getPayeeName().trim());
        }

        if (request.getUserNotes() != null) {
            txn.setUserNotes(request.getUserNotes().trim());
        }

        Transaction saved = transactionRepository.save(txn);
        return TransactionResponse.fromEntity(saved);
    }

    @Override
    public int bulkCategorize(BulkCategorizeRequest request) {
        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Category not found: " + request.getCategoryId()));

        List<Transaction> txns = transactionRepository.findAllById(request.getTransactionIds());
        for (Transaction t : txns) {
            t.setCategory(category);
            t.setCategorized(true);
        }

        transactionRepository.saveAll(txns);
        return txns.size();
    }
}
