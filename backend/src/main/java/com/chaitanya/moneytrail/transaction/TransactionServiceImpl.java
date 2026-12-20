package com.chaitanya.moneytrail.transaction;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.category.CategoryRepository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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
        Page<Transaction> page = transactionRepository.findAll(TransactionSpecification.withFilter(filter), pageable);
        Map<UUID, BigDecimal> reimbursedMap = loadReimbursedMap(
                page.getContent().stream()
                        .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                        .map(Transaction::getId)
                        .toList()
        );
        return page.map(t -> TransactionResponse.fromEntity(t, reimbursedMap.getOrDefault(t.getId(), BigDecimal.ZERO)));
    }

    @Override
    @Transactional(readOnly = true)
    public TransactionResponse getTransactionById(UUID id) {
        Transaction t = transactionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Transaction not found: " + id));
        Map<UUID, BigDecimal> reimbursedMap = loadReimbursedMap(List.of(t.getId()));
        return TransactionResponse.fromEntity(t, reimbursedMap.getOrDefault(t.getId(), BigDecimal.ZERO));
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

        if (Boolean.TRUE.equals(request.getClearPersonalShare())) {
            txn.setPersonalShareAmount(null);
        } else if (request.getPersonalShareAmount() != null) {
            if (txn.getDirection() != TransactionDirection.DEBIT) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Personal share can only be set on outgoing (DEBIT) expenses.");
            }
            if (request.getPersonalShareAmount().compareTo(BigDecimal.ZERO) < 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Personal share cannot be negative.");
            }
            if (request.getPersonalShareAmount().compareTo(txn.getAmount()) > 0) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Personal share cannot exceed the total expense amount.");
            }
            txn.setPersonalShareAmount(request.getPersonalShareAmount());
        }

        if (Boolean.TRUE.equals(request.getClearReimbursesLink())) {
            txn.setReimbursesTransaction(null);
            if (request.getIsReimbursement() == null) {
                txn.setReimbursement(false);
            }
        } else if (request.getReimbursesTransactionId() != null) {
            if (txn.getDirection() != TransactionDirection.CREDIT) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only incoming (CREDIT) payments can be linked as reimbursements.");
            }
            if (request.getReimbursesTransactionId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Transaction cannot reimburse itself.");
            }
            Transaction targetDebit = transactionRepository.findById(request.getReimbursesTransactionId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Linked expense not found."));
            if (targetDebit.getDirection() != TransactionDirection.DEBIT) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Reimbursement must link to an outgoing (DEBIT) expense.");
            }
            if (targetDebit.getReimbursesTransaction() != null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot chain reimbursements.");
            }
            txn.setReimbursesTransaction(targetDebit);
            txn.setReimbursement(true);
        }

        if (request.getIsReimbursement() != null) {
            if (Boolean.TRUE.equals(request.getIsReimbursement()) && txn.getDirection() != TransactionDirection.CREDIT) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only incoming (CREDIT) payments can be marked as reimbursements.");
            }
            txn.setReimbursement(request.getIsReimbursement());
        }

        Transaction saved = transactionRepository.save(txn);
        Map<UUID, BigDecimal> reimbursedMap = loadReimbursedMap(List.of(saved.getId()));
        return TransactionResponse.fromEntity(saved, reimbursedMap.getOrDefault(saved.getId(), BigDecimal.ZERO));
    }

    private Map<UUID, BigDecimal> loadReimbursedMap(List<UUID> debitIds) {
        if (debitIds == null || debitIds.isEmpty()) {
            return Map.of();
        }
        Map<UUID, BigDecimal> map = new HashMap<>();
        for (Object[] row : transactionRepository.sumReimbursementsByDebitIds(debitIds)) {
            if (row[0] instanceof UUID debitId && row[1] instanceof BigDecimal sum) {
                map.put(debitId, sum);
            }
        }
        return map;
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
