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
    public List<String> getAvailableMonths() {
        return transactionRepository.findDistinctMonthsDesc();
    }

    @Override
    public DashboardSummaryResponse getSummary(String monthStr, UUID accountId, boolean excludeTransfers) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> txns = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId, excludeTransfers);

        BigDecimal totalSpent = BigDecimal.ZERO;
        BigDecimal totalReceived = BigDecimal.ZERO;

        for (Transaction t : txns) {
            if (t.getDirection() == TransactionDirection.DEBIT) {
                totalSpent = totalSpent.add(t.getAmount());
            } else if (t.getDirection() == TransactionDirection.CREDIT) {
                totalReceived = totalReceived.add(t.getAmount());
            }
        }

        return DashboardSummaryResponse.builder()
                .month(ym.toString())
                .totalSpent(totalSpent)
                .totalReceived(totalReceived)
                .netSavings(totalReceived.subtract(totalSpent))
                .totalTransactions(txns.size())
                .build();
    }

    @Override
    public List<CategorySpendResponse> getSpendByCategory(String monthStr, UUID accountId, boolean excludeTransfers) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId, excludeTransfers).stream()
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
    public List<ModeSpendResponse> getSpendByMode(String monthStr, UUID accountId, boolean excludeTransfers) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId, excludeTransfers).stream()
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
    public List<TopPayeeResponse> getTopPayees(String monthStr, UUID accountId, int limit, boolean excludeTransfers) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId, excludeTransfers).stream()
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
    public List<MonthlyTrendResponse> getMonthlyTrend(int months, UUID accountId, boolean excludeTransfers) {
        int count = Math.max(1, Math.min(months, 24));
        YearMonth anchor = transactionRepository.findLatestTransactionDate()
                .map(YearMonth::from)
                .orElseGet(YearMonth::now);
        YearMonth startYm = anchor.minusMonths(count - 1);

        List<Transaction> allTxns = getTransactionsInRange(startYm.atDay(1), anchor.atEndOfMonth(), accountId, excludeTransfers);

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
    public List<AccountSpendResponse> getSpendByAccount(String monthStr, boolean excludeTransfers) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), null, excludeTransfers).stream()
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

    @Override
    public PersonalInsightsResponse getPersonalInsights(String monthStr, UUID accountId, boolean excludeTransfers) {
        YearMonth ym = parseYearMonth(monthStr);
        YearMonth prevYm = ym.minusMonths(1);

        List<Transaction> debits = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId, excludeTransfers).stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        List<Transaction> prevDebits = getTransactionsInRange(prevYm.atDay(1), prevYm.atEndOfMonth(), accountId, excludeTransfers).stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        BigDecimal totalSpent = debits.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal prevTotalSpent = prevDebits.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal deltaVsLastMonth = prevDebits.isEmpty() ? null : totalSpent.subtract(prevTotalSpent);

        // Calendar days 1..daysInMonth (capped at latest date if current month)
        int daysInMonth = ym.lengthOfMonth();
        LocalDate today = LocalDate.now();
        int effectiveDays = ym.equals(YearMonth.from(today)) ? Math.max(1, today.getDayOfMonth()) : daysInMonth;

        Map<LocalDate, List<Transaction>> byDate = debits.stream()
                .collect(Collectors.groupingBy(Transaction::getTransactionDate));

        List<PersonalInsightsResponse.CalendarDayItem> calendarDays = new ArrayList<>();
        int zeroSpendDays = 0;
        int currentStreak = 0;
        int bestStreak = 0;

        for (int d = 1; d <= daysInMonth; d++) {
            LocalDate date = ym.atDay(d);
            List<Transaction> dayTxns = byDate.getOrDefault(date, Collections.emptyList());
            BigDecimal dayAmt = dayTxns.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            calendarDays.add(PersonalInsightsResponse.CalendarDayItem.builder()
                    .day(d)
                    .date(date)
                    .amount(dayAmt)
                    .transactionCount(dayTxns.size())
                    .build());

            if (d <= effectiveDays) {
                if (dayAmt.compareTo(BigDecimal.ZERO) == 0) {
                    zeroSpendDays++;
                    currentStreak++;
                    bestStreak = Math.max(bestStreak, currentStreak);
                } else {
                    currentStreak = 0;
                }
            }
        }

        BigDecimal dailyAverage = totalSpent.divide(BigDecimal.valueOf(effectiveDays), 0, RoundingMode.HALF_UP);

        // Micro-spend (< ₹200)
        List<Transaction> microTxns = debits.stream()
                .filter(t -> t.getAmount().compareTo(new BigDecimal("200")) < 0)
                .toList();
        BigDecimal microSpendTotal = microTxns.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

        // Weekday Habits (Mon..Sun averages across occurrences in month up to effectiveDays)
        List<PersonalInsightsResponse.WeekdayStatItem> weekdayStats = buildWeekdayStats(ym, effectiveDays, byDate);
        BigDecimal weekdaySum = BigDecimal.ZERO;
        int weekdayCount = 0;
        BigDecimal weekendSum = BigDecimal.ZERO;
        int weekendCount = 0;
        for (PersonalInsightsResponse.WeekdayStatItem ws : weekdayStats) {
            if (ws.isWeekend()) {
                weekendSum = weekendSum.add(ws.getAverageAmount());
                weekendCount++;
            } else {
                weekdaySum = weekdaySum.add(ws.getAverageAmount());
                weekdayCount++;
            }
        }
        BigDecimal weekdayAvgDaily = weekdayCount > 0 ? weekdaySum.divide(BigDecimal.valueOf(weekdayCount), 0, RoundingMode.HALF_UP) : BigDecimal.ZERO;
        BigDecimal weekendAvgDaily = weekendCount > 0 ? weekendSum.divide(BigDecimal.valueOf(weekendCount), 0, RoundingMode.HALF_UP) : BigDecimal.ZERO;

        // Category Rollup (Parent -> Subcategories) + MoM Delta
        List<PersonalInsightsResponse.CategoryBreakdownItem> categoryBreakdown =
                buildCategoryBreakdown(debits, prevDebits, totalSpent);

        // Ticket Size Tiers
        List<PersonalInsightsResponse.TicketTierItem> ticketTiers = buildTicketTiers(debits, totalSpent);

        // Repeat Habits (3+ debits in month)
        List<PersonalInsightsResponse.RepeatHabitItem> repeatHabits = buildRepeatHabits(debits);

        return PersonalInsightsResponse.builder()
                .month(ym.toString())
                .totalSpent(totalSpent)
                .dailyAverage(dailyAverage)
                .deltaVsLastMonth(deltaVsLastMonth)
                .activeDaysCount(effectiveDays)
                .zeroSpendDaysCount(zeroSpendDays)
                .bestZeroSpendStreak(bestStreak)
                .microSpendCount(microTxns.size())
                .microSpendTotal(microSpendTotal)
                .weekendAvgDaily(weekendAvgDaily)
                .weekdayAvgDaily(weekdayAvgDaily)
                .categoryBreakdown(categoryBreakdown)
                .calendarDays(calendarDays)
                .weekdayStats(weekdayStats)
                .ticketTiers(ticketTiers)
                .repeatHabits(repeatHabits)
                .build();
    }

    private List<PersonalInsightsResponse.WeekdayStatItem> buildWeekdayStats(
            YearMonth ym, int effectiveDays, Map<LocalDate, List<Transaction>> byDate) {
        String[] labels = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};
        BigDecimal[] totals = new BigDecimal[7];
        int[] txnCounts = new int[7];
        int[] dayOccurrences = new int[7];
        Arrays.fill(totals, BigDecimal.ZERO);

        for (int d = 1; d <= effectiveDays; d++) {
            LocalDate date = ym.atDay(d);
            int idx = date.getDayOfWeek().getValue() - 1; // 0=Mon..6=Sun
            dayOccurrences[idx]++;
            List<Transaction> dayTxns = byDate.getOrDefault(date, Collections.emptyList());
            txnCounts[idx] += dayTxns.size();
            for (Transaction t : dayTxns) {
                totals[idx] = totals[idx].add(t.getAmount());
            }
        }

        List<PersonalInsightsResponse.WeekdayStatItem> items = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            BigDecimal avg = dayOccurrences[i] > 0
                    ? totals[i].divide(BigDecimal.valueOf(dayOccurrences[i]), 0, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
            items.add(PersonalInsightsResponse.WeekdayStatItem.builder()
                    .dayLabel(labels[i])
                    .totalAmount(totals[i])
                    .averageAmount(avg)
                    .transactionCount(txnCounts[i])
                    .isWeekend(i >= 5)
                    .build());
        }
        return items;
    }

    private List<PersonalInsightsResponse.CategoryBreakdownItem> buildCategoryBreakdown(
            List<Transaction> debits, List<Transaction> prevDebits, BigDecimal totalSpent) {

        Map<String, List<Transaction>> byParent = debits.stream()
                .collect(Collectors.groupingBy(t -> resolveParentName(t.getCategory())));

        Map<String, BigDecimal> prevByParent = prevDebits.stream()
                .collect(Collectors.groupingBy(
                        t -> resolveParentName(t.getCategory()),
                        Collectors.reducing(BigDecimal.ZERO, Transaction::getAmount, BigDecimal::add)
                ));

        List<PersonalInsightsResponse.CategoryBreakdownItem> result = new ArrayList<>();
        for (Map.Entry<String, List<Transaction>> entry : byParent.entrySet()) {
            String parentName = entry.getKey();
            List<Transaction> groupTxns = entry.getValue();
            BigDecimal parentTotal = groupTxns.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);

            Category sampleCat = groupTxns.get(0).getCategory();
            Category parentEntity = sampleCat != null
                    ? (sampleCat.getParent() != null ? sampleCat.getParent() : sampleCat)
                    : null;

            // Group subcategories within parent (only if transaction's category is a child of parent)
            Map<String, List<Transaction>> bySub = groupTxns.stream()
                    .filter(t -> t.getCategory() != null && t.getCategory().getParent() != null)
                    .collect(Collectors.groupingBy(t -> t.getCategory().getName()));

            List<PersonalInsightsResponse.SubcategoryItem> subItems = new ArrayList<>();
            for (Map.Entry<String, List<Transaction>> subEntry : bySub.entrySet()) {
                List<Transaction> subTxns = subEntry.getValue();
                BigDecimal subTotal = subTxns.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
                BigDecimal subAvg = subTotal.divide(BigDecimal.valueOf(subTxns.size()), 0, RoundingMode.HALF_UP);
                double pctOfParent = parentTotal.compareTo(BigDecimal.ZERO) > 0
                        ? subTotal.divide(parentTotal, 4, RoundingMode.HALF_UP).doubleValue() * 100
                        : 0.0;
                subItems.add(PersonalInsightsResponse.SubcategoryItem.builder()
                        .categoryId(subTxns.get(0).getCategory().getId())
                        .categoryName(subEntry.getKey())
                        .totalAmount(subTotal)
                        .transactionCount(subTxns.size())
                        .averageAmount(subAvg)
                        .percentageOfParent(Math.round(pctOfParent * 10.0) / 10.0)
                        .build());
            }
            subItems.sort((a, b) -> b.getTotalAmount().compareTo(a.getTotalAmount()));

            double pct = totalSpent.compareTo(BigDecimal.ZERO) > 0
                    ? parentTotal.divide(totalSpent, 4, RoundingMode.HALF_UP).doubleValue() * 100
                    : 0.0;

            BigDecimal prevAmt = prevByParent.get(parentName);
            BigDecimal delta = prevDebits.isEmpty() ? null : parentTotal.subtract(prevAmt != null ? prevAmt : BigDecimal.ZERO);

            result.add(PersonalInsightsResponse.CategoryBreakdownItem.builder()
                    .categoryId(parentEntity != null ? parentEntity.getId() : null)
                    .categoryName(parentName)
                    .color(parentEntity != null ? parentEntity.getColor() : "#94A3B8")
                    .totalAmount(parentTotal)
                    .transactionCount(groupTxns.size())
                    .percentage(Math.round(pct * 10.0) / 10.0)
                    .deltaVsLastMonth(delta)
                    .subcategories(subItems)
                    .build());
        }

        result.sort((a, b) -> b.getTotalAmount().compareTo(a.getTotalAmount()));
        return result;
    }

    private String resolveParentName(Category cat) {
        if (cat == null) return "Uncategorized";
        return cat.getParent() != null ? cat.getParent().getName() : cat.getName();
    }

    private List<PersonalInsightsResponse.TicketTierItem> buildTicketTiers(List<Transaction> debits, BigDecimal totalSpent) {
        List<Transaction> micro = new ArrayList<>();
        List<Transaction> everyday = new ArrayList<>();
        List<Transaction> medium = new ArrayList<>();
        List<Transaction> major = new ArrayList<>();

        BigDecimal t200 = new BigDecimal("200");
        BigDecimal t1000 = new BigDecimal("1000");
        BigDecimal t5000 = new BigDecimal("5000");

        for (Transaction t : debits) {
            BigDecimal a = t.getAmount();
            if (a.compareTo(t200) < 0) micro.add(t);
            else if (a.compareTo(t1000) < 0) everyday.add(t);
            else if (a.compareTo(t5000) < 0) medium.add(t);
            else major.add(t);
        }

        return List.of(
                makeTier("Micro (< ₹200)", "Chai, snacks, quick UPI", micro, totalSpent),
                makeTier("Everyday (₹200 – ₹999)", "Food delivery, fuel, groceries", everyday, totalSpent),
                makeTier("Medium (₹1k – ₹4.9k)", "Shopping, outings", medium, totalSpent),
                makeTier("Major (₹5,000+)", "Rent, large bills, trips", major, totalSpent)
        );
    }

    private PersonalInsightsResponse.TicketTierItem makeTier(String label, String hint, List<Transaction> list, BigDecimal totalSpent) {
        BigDecimal sum = list.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        double pct = totalSpent.compareTo(BigDecimal.ZERO) > 0
                ? sum.divide(totalSpent, 4, RoundingMode.HALF_UP).doubleValue() * 100
                : 0.0;
        return PersonalInsightsResponse.TicketTierItem.builder()
                .label(label)
                .hint(hint)
                .count(list.size())
                .totalAmount(sum)
                .percentage(Math.round(pct * 10.0) / 10.0)
                .build();
    }

    private List<PersonalInsightsResponse.RepeatHabitItem> buildRepeatHabits(List<Transaction> debits) {
        Map<String, List<Transaction>> byPayee = debits.stream().collect(
                Collectors.groupingBy(t -> {
                    if (t.getPayeeName() != null && !t.getPayeeName().isBlank()) return t.getPayeeName().trim();
                    if (t.getPayeeVpa() != null && !t.getPayeeVpa().isBlank()) return t.getPayeeVpa().trim();
                    return t.getRawDescription().trim();
                })
        );

        return byPayee.entrySet().stream()
                .filter(e -> e.getValue().size() >= 3)
                .map(e -> {
                    List<Transaction> txns = e.getValue();
                    BigDecimal sum = txns.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
                    BigDecimal avg = sum.divide(BigDecimal.valueOf(txns.size()), 0, RoundingMode.HALF_UP);
                    return PersonalInsightsResponse.RepeatHabitItem.builder()
                            .payeeName(e.getKey())
                            .count(txns.size())
                            .averageAmount(avg)
                            .totalAmount(sum)
                            .build();
                })
                .sorted((a, b) -> Integer.compare(b.getCount(), a.getCount()))
                .limit(6)
                .toList();
    }

    private List<Transaction> getTransactionsInRange(LocalDate start, LocalDate end, UUID accountId, boolean excludeTransfers) {
        TransactionFilter filter = TransactionFilter.builder()
                .startDate(start)
                .endDate(end)
                .accountId(accountId)
                .build();
        List<Transaction> txns = transactionRepository.findAll(TransactionSpecification.withFilter(filter));
        if (!excludeTransfers) {
            return txns;
        }
        return txns.stream()
                .filter(t -> t.getCategory() == null || !"Transfers".equalsIgnoreCase(resolveParentName(t.getCategory())))
                .toList();
    }

    private YearMonth parseYearMonth(String monthStr) {
        if (monthStr == null || monthStr.isBlank()) {
            return transactionRepository.findLatestTransactionDate()
                    .map(YearMonth::from)
                    .orElseGet(YearMonth::now);
        }
        try {
            return YearMonth.parse(monthStr.trim());
        } catch (Exception e) {
            return YearMonth.now();
        }
    }
}
