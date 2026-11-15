package com.chaitanya.moneytrail.dashboard;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.transaction.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class DashboardServiceImpl implements DashboardService {

    private final TransactionRepository transactionRepository;

    public DashboardServiceImpl(TransactionRepository transactionRepository) {
        this.transactionRepository = transactionRepository;
    }

    @Override
    public DashboardSummaryResponse getSummary(String monthStr, UUID accountId) {
        YearMonth ym = parseYearMonth(monthStr);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();

        List<Transaction> txns = getTransactionsInRange(start, end, accountId);

        BigDecimal totalSpent = BigDecimal.ZERO;
        BigDecimal totalReceived = BigDecimal.ZERO;

        for (Transaction t : txns) {
            if (t.getDirection() == TransactionDirection.DEBIT) {
                totalSpent = totalSpent.add(t.getAmount());
            } else if (t.getDirection() == TransactionDirection.CREDIT) {
                totalReceived = totalReceived.add(t.getAmount());
            }
        }

        BigDecimal netSavings = totalReceived.subtract(totalSpent);

        return DashboardSummaryResponse.builder()
                .month(ym.toString())
                .totalSpent(totalSpent)
                .totalReceived(totalReceived)
                .netSavings(netSavings)
                .totalTransactions(txns.size())
                .build();
    }

    @Override
    public List<CategorySpendResponse> getSpendByCategory(String monthStr, UUID accountId) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId).stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        if (debits.isEmpty()) {
            return Collections.emptyList();
        }

        BigDecimal totalOutflow = debits.stream()
                .map(Transaction::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, List<Transaction>> grouped = debits.stream()
                .collect(Collectors.groupingBy(t -> t.getCategory() != null ? t.getCategory().getName() : "Uncategorized"));

        List<CategorySpendResponse> result = new ArrayList<>();

        for (Map.Entry<String, List<Transaction>> entry : grouped.entrySet()) {
            String catName = entry.getKey();
            List<Transaction> groupTxns = entry.getValue();

            BigDecimal catTotal = groupTxns.stream()
                    .map(Transaction::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            double percentage = totalOutflow.compareTo(BigDecimal.ZERO) > 0
                    ? catTotal.divide(totalOutflow, 4, RoundingMode.HALF_UP).doubleValue() * 100
                    : 0.0;

            Category sampleCat = groupTxns.get(0).getCategory();

            result.add(CategorySpendResponse.builder()
                    .categoryId(sampleCat != null ? sampleCat.getId() : null)
                    .categoryName(catName)
                    .color(sampleCat != null ? sampleCat.getColor() : "#94A3B8")
                    .icon(sampleCat != null ? sampleCat.getIcon() : "HelpCircle")
                    .totalAmount(catTotal)
                    .percentage(Math.round(percentage * 10.0) / 10.0)
                    .build());
        }

        result.sort((a, b) -> b.getTotalAmount().compareTo(a.getTotalAmount()));
        return result;
    }

    @Override
    public List<ModeSpendResponse> getSpendByMode(String monthStr, UUID accountId) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId).stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        if (debits.isEmpty()) {
            return Collections.emptyList();
        }

        BigDecimal totalOutflow = debits.stream()
                .map(Transaction::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<PaymentMode, List<Transaction>> grouped = debits.stream()
                .collect(Collectors.groupingBy(Transaction::getPaymentMode));

        List<ModeSpendResponse> result = new ArrayList<>();

        for (Map.Entry<PaymentMode, List<Transaction>> entry : grouped.entrySet()) {
            PaymentMode mode = entry.getKey();
            List<Transaction> groupTxns = entry.getValue();

            BigDecimal modeTotal = groupTxns.stream()
                    .map(Transaction::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            double percentage = totalOutflow.compareTo(BigDecimal.ZERO) > 0
                    ? modeTotal.divide(totalOutflow, 4, RoundingMode.HALF_UP).doubleValue() * 100
                    : 0.0;

            result.add(ModeSpendResponse.builder()
                    .paymentMode(mode)
                    .totalAmount(modeTotal)
                    .transactionCount(groupTxns.size())
                    .percentage(Math.round(percentage * 10.0) / 10.0)
                    .build());
        }

        result.sort((a, b) -> b.getTotalAmount().compareTo(a.getTotalAmount()));
        return result;
    }

    @Override
    public List<TopPayeeResponse> getTopPayees(String monthStr, UUID accountId, int limit) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId).stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        Map<String, List<Transaction>> grouped = debits.stream().collect(
                Collectors.groupingBy(t -> {
                    if (t.getPayeeName() != null && !t.getPayeeName().isBlank()) return t.getPayeeName().trim();
                    if (t.getPayeeVpa() != null && !t.getPayeeVpa().isBlank()) return t.getPayeeVpa().trim();
                    return t.getRawDescription().trim();
                })
        );

        List<TopPayeeResponse> result = new ArrayList<>();

        for (Map.Entry<String, List<Transaction>> entry : grouped.entrySet()) {
            List<Transaction> groupTxns = entry.getValue();
            BigDecimal total = groupTxns.stream()
                    .map(Transaction::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            result.add(TopPayeeResponse.builder()
                    .payeeName(entry.getKey())
                    .totalAmount(total)
                    .transactionCount(groupTxns.size())
                    .build());
        }

        result.sort((a, b) -> b.getTotalAmount().compareTo(a.getTotalAmount()));
        return result.stream().limit(Math.max(1, limit)).toList();
    }

    @Override
    public List<MonthlyTrendResponse> getMonthlyTrend(int months) {
        int count = Math.max(1, Math.min(months, 24));
        YearMonth current = YearMonth.now();
        YearMonth startYm = current.minusMonths(count - 1);

        LocalDate start = startYm.atDay(1);
        LocalDate end = current.atEndOfMonth();

        List<Transaction> allTxns = transactionRepository.findAll(
                TransactionSpecification.withFilter(TransactionFilter.builder().startDate(start).endDate(end).build())
        );

        Map<YearMonth, List<Transaction>> grouped = allTxns.stream()
                .collect(Collectors.groupingBy(t -> YearMonth.from(t.getTransactionDate())));

        List<MonthlyTrendResponse> result = new ArrayList<>();

        for (int i = 0; i < count; i++) {
            YearMonth target = startYm.plusMonths(i);
            List<Transaction> monthTxns = grouped.getOrDefault(target, Collections.emptyList());

            BigDecimal spent = BigDecimal.ZERO;
            BigDecimal received = BigDecimal.ZERO;

            for (Transaction t : monthTxns) {
                if (t.getDirection() == TransactionDirection.DEBIT) {
                    spent = spent.add(t.getAmount());
                } else if (t.getDirection() == TransactionDirection.CREDIT) {
                    received = received.add(t.getAmount());
                }
            }

            result.add(MonthlyTrendResponse.builder()
                    .month(target.toString())
                    .spent(spent)
                    .received(received)
                    .netSavings(received.subtract(spent))
                    .build());
        }

        return result;
    }

    @Override
    public List<AccountSpendResponse> getSpendByAccount(String monthStr) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), null).stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        Map<UUID, List<Transaction>> grouped = debits.stream()
                .collect(Collectors.groupingBy(t -> t.getAccount().getId()));

        List<AccountSpendResponse> result = new ArrayList<>();

        for (Map.Entry<UUID, List<Transaction>> entry : grouped.entrySet()) {
            List<Transaction> groupTxns = entry.getValue();
            Transaction sample = groupTxns.get(0);

            BigDecimal total = groupTxns.stream()
                    .map(Transaction::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            result.add(AccountSpendResponse.builder()
                    .accountId(sample.getAccount().getId())
                    .accountName(sample.getAccount().getName())
                    .bankName(sample.getAccount().getBankName())
                    .totalSpent(total)
                    .transactionCount(groupTxns.size())
                    .build());
        }

        result.sort((a, b) -> b.getTotalSpent().compareTo(a.getTotalSpent()));
        return result;
    }

    private List<Transaction> getTransactionsInRange(LocalDate start, LocalDate end, UUID accountId) {
        TransactionFilter filter = TransactionFilter.builder()
                .startDate(start)
                .endDate(end)
                .accountId(accountId)
                .build();
        return transactionRepository.findAll(TransactionSpecification.withFilter(filter));
    }

    private YearMonth parseYearMonth(String monthStr) {
        if (monthStr == null || monthStr.isBlank()) {
            return YearMonth.now();
        }
        try {
            return YearMonth.parse(monthStr.trim());
        } catch (Exception e) {
            return YearMonth.now();
        }
    }
}
