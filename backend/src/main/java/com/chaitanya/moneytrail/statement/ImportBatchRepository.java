package com.chaitanya.moneytrail.statement;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ImportBatchRepository extends JpaRepository<ImportBatch, UUID> {

    @EntityGraph(attributePaths = {"account"})
    List<ImportBatch> findAllByOrderByImportedAtDesc();

    @EntityGraph(attributePaths = {"account"})
    List<ImportBatch> findByAccountIdOrderByImportedAtDesc(UUID accountId);
}
