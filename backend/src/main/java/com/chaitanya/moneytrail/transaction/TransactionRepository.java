package com.chaitanya.moneytrail.transaction;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface TransactionRepository extends JpaRepository<Transaction, UUID>, JpaSpecificationExecutor<Transaction> {

    Optional<Transaction> findByDedupeHash(String dedupeHash);

    boolean existsByDedupeHash(String dedupeHash);

    List<Transaction> findByIsCategorizedFalse();

    @Query("SELECT t FROM Transaction t WHERE t.isCategorized = false AND (t.payeeVpa IS NOT NULL OR t.cleanDescription IS NOT NULL)")
    List<Transaction> findNeedsLabelingQueue();
}

