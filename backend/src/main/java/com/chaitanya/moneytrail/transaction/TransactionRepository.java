package com.chaitanya.moneytrail.transaction;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, UUID>, JpaSpecificationExecutor<Transaction> {

    @Override
    @EntityGraph(attributePaths = {"account", "category", "category.parent"})
    Page<Transaction> findAll(Specification<Transaction> spec, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = {"account", "category", "category.parent"})
    List<Transaction> findAll(Specification<Transaction> spec);

    Optional<Transaction> findByDedupeHash(String dedupeHash);

    boolean existsByDedupeHash(String dedupeHash);

    List<Transaction> findByIsCategorizedFalse();

    @Query("SELECT DISTINCT FUNCTION('to_char', t.transactionDate, 'YYYY-MM') FROM Transaction t ORDER BY 1 DESC")
    List<String> findDistinctMonthsDesc();

    @Query("SELECT MAX(t.transactionDate) FROM Transaction t")
    Optional<LocalDate> findLatestTransactionDate();
}
