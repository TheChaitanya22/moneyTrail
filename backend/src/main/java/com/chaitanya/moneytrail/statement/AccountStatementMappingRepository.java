package com.chaitanya.moneytrail.statement;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface AccountStatementMappingRepository extends JpaRepository<AccountStatementMapping, UUID> {
    Optional<AccountStatementMapping> findByAccountId(UUID accountId);
}

