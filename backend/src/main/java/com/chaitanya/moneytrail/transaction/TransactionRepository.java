package com.chaitanya.moneytrail.transaction;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, UUID>, JpaSpecificationExecutor<Transaction> {

    @Override
    @EntityGraph(attributePaths = {"account", "category", "category.parent", "reimbursesTransaction", "importBatch"})
    Page<Transaction> findAll(Specification<Transaction> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"account", "category", "category.parent", "reimbursesTransaction", "importBatch"})
    List<Transaction> findAll(Specification<Transaction> spec);

    @EntityGraph(attributePaths = {"account", "category", "category.parent"})
    List<Transaction> findByIsCategorizedFalse();

    @Query("SELECT t FROM Transaction t JOIN FETCH t.account " +
           "LEFT JOIN FETCH t.category c LEFT JOIN FETCH c.parent " +
           "LEFT JOIN FETCH t.importBatch LEFT JOIN FETCH t.reimbursesTransaction")
    List<Transaction> findAllWithRelations();

    Optional<Transaction> findByDedupeHash(String dedupeHash);

    boolean existsByDedupeHash(String dedupeHash);

    @Query("SELECT DISTINCT FUNCTION('to_char', t.transactionDate, 'YYYY-MM') FROM Transaction t ORDER BY 1 DESC")
    List<String> findDistinctMonthsDesc();

    @Query("SELECT MAX(t.transactionDate) FROM Transaction t")
    Optional<LocalDate> findLatestTransactionDate();

    @Query("SELECT t.reimbursesTransaction.id, COALESCE(SUM(t.amount), 0) " +
           "FROM Transaction t WHERE t.reimbursesTransaction.id IN :debitIds GROUP BY t.reimbursesTransaction.id")
    List<Object[]> sumReimbursementsByDebitIds(@Param("debitIds") Collection<UUID> debitIds);

    @Query("SELECT t.importBatch.id, COUNT(t) FROM Transaction t WHERE t.importBatch.id IN :batchIds GROUP BY t.importBatch.id")
    List<Object[]> countByImportBatchIds(@Param("batchIds") Collection<UUID> batchIds);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("UPDATE Transaction t SET t.reimbursesTransaction = null WHERE t.reimbursesTransaction.importBatch.id = :batchId")
    int clearReimbursesReferencesForBatch(@Param("batchId") UUID batchId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("DELETE FROM Transaction t WHERE t.importBatch.id = :batchId")
    int deleteByImportBatchId(@Param("batchId") UUID batchId);
}
