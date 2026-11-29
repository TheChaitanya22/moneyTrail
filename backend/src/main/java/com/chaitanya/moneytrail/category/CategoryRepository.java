package com.chaitanya.moneytrail.category;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CategoryRepository extends JpaRepository<Category, UUID> {

    @Override
    @EntityGraph(attributePaths = {"parent"})
    List<Category> findAll();

    Optional<Category> findByNameIgnoreCase(String name);
}
