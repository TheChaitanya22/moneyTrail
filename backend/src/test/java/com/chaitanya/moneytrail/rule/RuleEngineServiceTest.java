package com.chaitanya.moneytrail.rule;

import com.chaitanya.moneytrail.account.Account;
import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.transaction.PaymentMode;
import com.chaitanya.moneytrail.transaction.Transaction;
import com.chaitanya.moneytrail.transaction.TransactionDirection;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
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

    @Test
    @DisplayName("Flexible rule matches Account + Direction + User Notes + Amount Range")
    void testFlexibleMultiConditionAllMatch() {
        Account salaryAcc = Account.builder().id(UUID.randomUUID()).name("ICICI Salary").build();
        Account cardAcc = Account.builder().id(UUID.randomUUID()).name("ICICI Coral").build();

        String conditionsJson = RuleConditionCodec.encode(List.of(
                new RuleCondition(RuleField.PAYEE_VPA, RuleOperator.CONTAINS, "@icici"),
                new RuleCondition(RuleField.USER_NOTES, RuleOperator.CONTAINS, "momo"),
                new RuleCondition(RuleField.USER_NOTES, RuleOperator.NOT_CONTAINS, "refund")
        ));

        CategorizationRule rule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(5)
                .matchType(RuleMatchType.KEYWORD_CONTAINS)
                .matchPattern("momo")
                .account(salaryAcc)
                .direction(TransactionDirection.DEBIT)
                .paymentMode(PaymentMode.UPI)
                .minAmount(new BigDecimal("50"))
                .maxAmount(new BigDecimal("300"))
                .conditionLogic(RuleConditionLogic.ALL)
                .conditionsJson(conditionsJson)
                .targetCategory(foodCategory)
                .payeeLabel("Momo Stall")
                .isActive(true)
                .build();

        Transaction matching = Transaction.builder()
                .account(salaryAcc)
                .direction(TransactionDirection.DEBIT)
                .paymentMode(PaymentMode.UPI)
                .amount(new BigDecimal("120"))
                .payeeVpa("vendor@icici")
                .userNotes("evening momo")
                .rawDescription("UPI/VENDOR/vendor@icici/evening momo/...")
                .build();

        Transaction wrongAccount = Transaction.builder()
                .account(cardAcc)
                .direction(TransactionDirection.DEBIT)
                .paymentMode(PaymentMode.UPI)
                .amount(new BigDecimal("120"))
                .payeeVpa("vendor@icici")
                .userNotes("evening momo")
                .build();

        Transaction excludedKeyword = Transaction.builder()
                .account(salaryAcc)
                .direction(TransactionDirection.DEBIT)
                .paymentMode(PaymentMode.UPI)
                .amount(new BigDecimal("120"))
                .payeeVpa("vendor@icici")
                .userNotes("momo refund")
                .build();

        assertThat(ruleEngineService.evaluateTransaction(matching, List.of(rule))).isPresent();
        assertThat(ruleEngineService.evaluateTransaction(wrongAccount, List.of(rule))).isEmpty();
        assertThat(ruleEngineService.evaluateTransaction(excludedKeyword, List.of(rule))).isEmpty();
    }

    @Test
    @DisplayName("Flexible rule with ANY logic and markAsReimbursement flags matching CREDIT")
    void testFlexibleAnyConditionAndReimbursementFlag() {
        String conditionsJson = RuleConditionCodec.encode(List.of(
                new RuleCondition(RuleField.USER_NOTES, RuleOperator.CONTAINS, "split"),
                new RuleCondition(RuleField.PAYEE_VPA, RuleOperator.EQUALS, "rahul@okicici")
        ));

        CategorizationRule rule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(10)
                .matchType(RuleMatchType.KEYWORD_CONTAINS)
                .matchPattern("split")
                .direction(TransactionDirection.CREDIT)
                .conditionLogic(RuleConditionLogic.ANY)
                .conditionsJson(conditionsJson)
                .targetCategory(foodCategory)
                .markAsReimbursement(true)
                .isActive(true)
                .build();

        Transaction friendPayback = Transaction.builder()
                .direction(TransactionDirection.CREDIT)
                .amount(new BigDecimal("750"))
                .payeeVpa("rahul@okicici")
                .userNotes("dinner share")
                .build();

        Optional<RuleEngineService.CategorizationResult> result =
                ruleEngineService.evaluateTransaction(friendPayback, List.of(rule));

        assertThat(result).isPresent();
        assertThat(result.get().markAsReimbursement()).isTrue();
    }

    @Test
    @DisplayName("Legacy keyword containing ' + ' with account scope does not match unrelated transactions")
    void testKeywordWithPlusAndScopeIsNotTreatedAsScopeOnly() {
        Account salaryAcc = Account.builder().id(UUID.randomUUID()).name("ICICI Salary").build();

        CategorizationRule rule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(10)
                .matchType(RuleMatchType.KEYWORD_CONTAINS)
                .matchPattern("netflix + prime")
                .account(salaryAcc)
                .direction(TransactionDirection.DEBIT)
                .targetCategory(travelCategory)
                .isActive(true)
                .build();

        Transaction unrelated = Transaction.builder()
                .account(salaryAcc)
                .direction(TransactionDirection.DEBIT)
                .rawDescription("UPI/CHAI/vendor@ybl/tea/123456789012")
                .build();

        Transaction matching = Transaction.builder()
                .account(salaryAcc)
                .direction(TransactionDirection.DEBIT)
                .rawDescription("NETFLIX + PRIME BUNDLE")
                .build();

        assertThat(ruleEngineService.evaluateTransaction(unrelated, List.of(rule))).isEmpty();
        assertThat(ruleEngineService.evaluateTransaction(matching, List.of(rule))).isPresent();
    }

    @Test
    @DisplayName("Scope-only rule with empty matchPattern matches all transactions in that scope")
    void testScopeOnlyRuleWithEmptyPattern() {
        Account cardAcc = Account.builder().id(UUID.randomUUID()).name("ICICI Coral").build();

        CategorizationRule rule = CategorizationRule.builder()
                .id(UUID.randomUUID())
                .priority(20)
                .matchType(RuleMatchType.KEYWORD_CONTAINS)
                .matchPattern("")
                .account(cardAcc)
                .direction(TransactionDirection.CREDIT)
                .targetCategory(foodCategory)
                .isActive(true)
                .build();

        Transaction cardCredit = Transaction.builder()
                .account(cardAcc)
                .direction(TransactionDirection.CREDIT)
                .rawDescription("NEFT/REFUND/123")
                .build();

        Transaction cardDebit = Transaction.builder()
                .account(cardAcc)
                .direction(TransactionDirection.DEBIT)
                .rawDescription("VPS/SHOP/123")
                .build();

        assertThat(ruleEngineService.evaluateTransaction(cardCredit, List.of(rule))).isPresent();
        assertThat(ruleEngineService.evaluateTransaction(cardDebit, List.of(rule))).isEmpty();
    }
}
