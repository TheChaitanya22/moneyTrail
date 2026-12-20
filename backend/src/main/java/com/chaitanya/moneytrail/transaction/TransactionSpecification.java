package com.chaitanya.moneytrail.transaction;

import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

public class TransactionSpecification {

    public static Specification<Transaction> withFilter(TransactionFilter filter) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (filter.getStartDate() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("transactionDate"), filter.getStartDate()));
            }

            if (filter.getEndDate() != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("transactionDate"), filter.getEndDate()));
            }

            if (filter.getAccountId() != null) {
                predicates.add(cb.equal(root.get("account").get("id"), filter.getAccountId()));
            }

            if (filter.getImportBatchId() != null) {
                predicates.add(cb.equal(root.get("importBatch").get("id"), filter.getImportBatchId()));
            }

            if (filter.getCategoryId() != null) {
                var catJoin = root.join("category", JoinType.LEFT);
                predicates.add(cb.or(
                        cb.equal(catJoin.get("id"), filter.getCategoryId()),
                        cb.equal(catJoin.get("parent").get("id"), filter.getCategoryId())
                ));
            }

            if (filter.getDirection() != null) {
                predicates.add(cb.equal(root.get("direction"), filter.getDirection()));
            }

            if (filter.getPaymentMode() != null) {
                predicates.add(cb.equal(root.get("paymentMode"), filter.getPaymentMode()));
            }

            if (Boolean.TRUE.equals(filter.getNeedsLabeling())) {
                predicates.add(cb.isFalse(root.get("isCategorized")));
            }

            if (filter.getSearchQuery() != null && !filter.getSearchQuery().isBlank()) {
                String searchPattern = "%" + filter.getSearchQuery().trim().toLowerCase() + "%";
                Predicate rawDescMatch = cb.like(cb.lower(root.get("rawDescription")), searchPattern);
                Predicate payeeMatch = cb.like(cb.lower(root.get("payeeName")), searchPattern);
                Predicate vpaMatch = cb.like(cb.lower(root.get("payeeVpa")), searchPattern);
                Predicate notesMatch = cb.like(cb.lower(root.get("userNotes")), searchPattern);

                predicates.add(cb.or(rawDescMatch, payeeMatch, vpaMatch, notesMatch));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }
}
