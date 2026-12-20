package com.chaitanya.moneytrail.rule;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CategorizationRuleRepository extends JpaRepository<CategorizationRule, UUID> {

    @Override
    @EntityGraph(attributePaths = {"targetCategory", "targetCategory.parent", "account"})
    List<CategorizationRule> findAll();

    @EntityGraph(attributePaths = {"targetCategory", "targetCategory.parent", "account"})
    List<CategorizationRule> findByIsActiveTrueOrderByPriorityAsc();
}

