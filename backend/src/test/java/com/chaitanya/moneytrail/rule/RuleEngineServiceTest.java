package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.transaction.Transaction;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class RuleEngineServiceTest {

    private RuleEngineServiceImpl ruleEngineService;
    private Category foodCategory;
    private Category travelCategory;

    @BeforeEach
    void setUp() {
        // Pure unit test with zero agent overhead - fast and immune to JDK 25 dynamic agent restrictions
        ruleEngineService = new RuleEngineServiceImpl(null, null, null);

        foodCategory = Category.builder()
                .id(UUID.randomUUID())
                .name("Food")
                .color("#F97316")
                .icon("Utensils")
                .build();

        travelCategory = Category.builder()
                .id(UUID.randomUUID())
                .name("Travel")
                .color("#06B6D4")
                .icon("Plane")
                .build();
    }

    @Test
    @DisplayName("EXACT_VPA matches payee VPA accurately")
    void testExactVpaMatch() {
        CategorizationRule rule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(1)
                .matchType(RuleMatchType.EXACT_VPA)
                .matchPattern("swiggy@icici")
                .targetCategory(foodCategory)
                .payeeLabel("Swiggy")
                .isActive(true)
                .build();

        Transaction txn = Transaction.builder()
                .payeeVpa("swiggy@icici")
                .rawDescription("UPI/SWIGGY/swiggy@icici/...")
                .build();

        Optional<RuleEngineService.CategorizationResult> result = ruleEngineService.evaluateTransaction(txn, List.of(rule));

        assertThat(result).isPresent();
        assertThat(result.get().category().getName()).isEqualTo("Food");
        assertThat(result.get().friendlyPayeeLabel()).isEqualTo("Swiggy");
    }

    @Test
    @DisplayName("KEYWORD_CONTAINS matches word in user notes (e.g. 'momo' or 'petrol')")
    void testKeywordInNotes() {
        CategorizationRule rule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(10)
                .matchType(RuleMatchType.KEYWORD_CONTAINS)
                .matchPattern("petrol")
                .targetCategory(travelCategory)
                .payeeLabel("Fuel Pump")
                .isActive(true)
                .build();

        Transaction txn = Transaction.builder()
                .payeeName("SHREE GODA")
                .userNotes("petrol")
                .rawDescription("UPI/SHREE GODA/XX8217@pty/petrol/...")
                .build();

        Optional<RuleEngineService.CategorizationResult> result = ruleEngineService.evaluateTransaction(txn, List.of(rule));

        assertThat(result).isPresent();
        assertThat(result.get().category().getName()).isEqualTo("Travel");
        assertThat(result.get().friendlyPayeeLabel()).isEqualTo("Fuel Pump");
    }

    @Test
    @DisplayName("Rules evaluate in priority order (lower number wins)")
    void testPriorityOrdering() {
        CategorizationRule lowPriorityRule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(100)
                .matchType(RuleMatchType.KEYWORD_CONTAINS)
                .matchPattern("amul")
                .targetCategory(travelCategory)
                .isActive(true)
                .build();

        CategorizationRule highPriorityRule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(1)
                .matchType(RuleMatchType.KEYWORD_CONTAINS)
                .matchPattern("amul")
                .targetCategory(foodCategory)
                .isActive(true)
                .build();

        Transaction txn = Transaction.builder()
                .rawDescription("UPI/Amul/XX.rzp@icici/...")
                .build();

        Optional<RuleEngineService.CategorizationResult> result = ruleEngineService.evaluateTransaction(
                txn, List.of(highPriorityRule, lowPriorityRule)
        );

        assertThat(result).isPresent();
        assertThat(result.get().category().getName()).isEqualTo("Food");
    }
}
