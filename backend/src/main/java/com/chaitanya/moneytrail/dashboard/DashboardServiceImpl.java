package com.chaitanya.moneytrail.dashboard;

import com.chaitanya.moneytrail.category.Category;
import com.chaitanya.moneytrail.category.CategoryRepository;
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
    private final CategoryRepository categoryRepository;

    public DashboardServiceImpl(TransactionRepository transactionRepository,
                                CategoryRepository categoryRepository) {
        this.transactionRepository = transactionRepository;
        this.categoryRepository = categoryRepository;
    }

    @Override
    public List<String> getAvailableMonths() {
        return transactionRepository.findDistinctMonthsDesc();
    }

    @Override
    public DashboardSummaryResponse getSummary(String monthStr, UUID accountId, boolean excludeTransfers, boolean excludeInvestments) {
        YearMonth ym = parseYearMonth(monthStr);
        List<Transaction> txns = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId, excludeTransfers, excludeInvestments);
        Map<UUID, BigDecimal> reimbursedMap = loadReimbursedMap(txns);

        BigDecimal totalSpent = BigDecimal.ZERO;
        BigDecimal grossSpent = BigDecimal.ZERO;
        BigDecimal actualReimbursed = BigDecimal.ZERO;
        BigDecimal pendingSplit = BigDecimal.ZERO;
        BigDecimal totalReceived = BigDecimal.ZERO;

        for (Transaction t : txns) {
            if (t.getDirection() == TransactionDirection.DEBIT) {
                grossSpent = grossSpent.add(t.getAmount());
                totalSpent = totalSpent.add(effectiveDebitAmount(t, reimbursedMap));
                actualReimbursed = actualReimbursed.add(linkedReimbursedAmount(t, reimbursedMap));
                pendingSplit = pendingSplit.add(pendingSplitAmount(t, reimbursedMap));
            } else if (t.getDirection() == TransactionDirection.CREDIT && !t.isReimbursement()) {
                totalReceived = totalReceived.add(t.getAmount());
            }
        }

        BigDecimal netSavings = totalReceived.subtract(totalSpent);
        double savingsRate = totalReceived.compareTo(BigDecimal.ZERO) > 0
                ? Math.round(netSavings.divide(totalReceived, 4, RoundingMode.HALF_UP).doubleValue() * 1000.0) / 10.0
                : 0.0;

        return DashboardSummaryResponse.builder()
                .month(ym.toString())
                .totalSpent(totalSpent)
                .grossSpent(grossSpent)
                .reimbursedTotal(actualReimbursed)
                .pendingSplitTotal(pendingSplit)
                .totalReceived(totalReceived)
                .netSavings(netSavings)
                .savingsRate(savingsRate)
                .totalTransactions(txns.size())
                .build();
    }

    @Override
    public List<MonthlyTrendResponse> getMonthlyTrend(int months, UUID accountId, boolean excludeTransfers, boolean excludeInvestments) {
        int count = Math.max(1, Math.min(months, 24));
        YearMonth anchor = transactionRepository.findLatestTransactionDate()
                .map(YearMonth::from)
                .orElseGet(YearMonth::now);
        YearMonth startYm = anchor.minusMonths(count - 1);

        List<Transaction> allTxns = getTransactionsInRange(startYm.atDay(1), anchor.atEndOfMonth(), accountId, excludeTransfers, excludeInvestments);
        Map<UUID, BigDecimal> reimbursedMap = loadReimbursedMap(allTxns);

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
                    spent = spent.add(effectiveDebitAmount(t, reimbursedMap));
                } else if (t.getDirection() == TransactionDirection.CREDIT && !t.isReimbursement()) {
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
    public PersonalInsightsResponse getPersonalInsights(String monthStr, UUID accountId, boolean excludeTransfers, boolean excludeInvestments) {
        YearMonth ym = parseYearMonth(monthStr);
        YearMonth prevYm = ym.minusMonths(1);

        List<Transaction> monthAll = getTransactionsInRange(ym.atDay(1), ym.atEndOfMonth(), accountId, excludeTransfers, false);
        BigDecimal investedOut = BigDecimal.ZERO;
        BigDecimal investmentWithdrawn = BigDecimal.ZERO;
        for (Transaction t : monthAll) {
            if ("Investments".equalsIgnoreCase(resolveParentName(t.getCategory()))) {
                if (t.getDirection() == TransactionDirection.DEBIT) {
                    investedOut = investedOut.add(t.getAmount());
                } else if (t.getDirection() == TransactionDirection.CREDIT) {
                    investmentWithdrawn = investmentWithdrawn.add(t.getAmount());
                }
            }
        }
        BigDecimal netInvested = investedOut.subtract(investmentWithdrawn);
        UUID investmentsCatId = categoryRepository.findByNameIgnoreCase("Investments")
                .map(Category::getId)
                .orElse(null);

        List<Transaction> debits = monthAll.stream()
                .filter(t -> !excludeInvestments || !"Investments".equalsIgnoreCase(resolveParentName(t.getCategory())))
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        List<Transaction> prevDebits = getTransactionsInRange(prevYm.atDay(1), prevYm.atEndOfMonth(), accountId, excludeTransfers, excludeInvestments).stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT)
                .toList();

        List<Transaction> combinedDebits = new ArrayList<>(debits.size() + prevDebits.size());
        combinedDebits.addAll(debits);
        combinedDebits.addAll(prevDebits);
        Map<UUID, BigDecimal> reimbursedMap = loadReimbursedMap(combinedDebits);

        BigDecimal grossSpent = debits.stream().map(Transaction::getAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalSpent = sumEffectiveDebits(debits, reimbursedMap);
        BigDecimal actualReimbursed = debits.stream()
                .map(t -> linkedReimbursedAmount(t, reimbursedMap))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal pendingSplit = debits.stream()
                .map(t -> pendingSplitAmount(t, reimbursedMap))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal prevTotalSpent = sumEffectiveDebits(prevDebits, reimbursedMap);
        BigDecimal deltaVsLastMonth = prevDebits.isEmpty() ? null : totalSpent.subtract(prevTotalSpent);
        int uncategorizedCount = (int) monthAll.stream().filter(t -> !t.isCategorized()).count();

        int daysInMonth = ym.lengthOfMonth();
        LocalDate today = LocalDate.now();
        YearMonth currentYm = YearMonth.from(today);
        Optional<LocalDate> latestOverall = transactionRepository.findLatestTransactionDate();
        int effectiveDays = computeEffectiveDays(ym, currentYm, today, latestOverall.orElse(null), daysInMonth);

        Map<LocalDate, List<Transaction>> byDate = debits.stream()
                .collect(Collectors.groupingBy(Transaction::getTransactionDate));

        List<PersonalInsightsResponse.CalendarDayItem> calendarDays = new ArrayList<>();
        int zeroSpendDays = 0;
        int currentStreak = 0;
        int bestStreak = 0;

        for (int d = 1; d <= daysInMonth; d++) {
            LocalDate date = ym.atDay(d);
            boolean hasCoverage = d <= effectiveDays;
            List<Transaction> dayTxns = byDate.getOrDefault(date, Collections.emptyList());
            BigDecimal dayAmt = sumEffectiveDebits(dayTxns, reimbursedMap);
            calendarDays.add(PersonalInsightsResponse.CalendarDayItem.builder()
                    .day(d)
                    .date(date)
                    .amount(dayAmt)
                    .transactionCount(dayTxns.size())
                    .hasCoverage(hasCoverage)
                    .build());

            if (hasCoverage) {
                if (dayAmt.compareTo(BigDecimal.ZERO) == 0) {
                    zeroSpendDays++;
                    currentStreak++;
                    bestStreak = Math.max(bestStreak, currentStreak);
                } else {
                    currentStreak = 0;
                }
            }
        }

        List<PersonalInsightsResponse.CumulativeDayItem> cumulativeSeries =
                buildCumulativeSeries(ym, prevYm, effectiveDays, calendarDays, prevDebits, reimbursedMap);

        BigDecimal dailyAverage = effectiveDays > 0
                ? totalSpent.divide(BigDecimal.valueOf(effectiveDays), 0, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        BigDecimal t200 = new BigDecimal("200");
        List<Transaction> microTxns = debits.stream()
                .filter(t -> {
                    BigDecimal eff = effectiveDebitAmount(t, reimbursedMap);
                    return eff.compareTo(BigDecimal.ZERO) > 0 && eff.compareTo(t200) < 0;
                })
                .toList();
        BigDecimal microSpendTotal = sumEffectiveDebits(microTxns, reimbursedMap);

        List<PersonalInsightsResponse.WeekdayStatItem> weekdayStats = buildWeekdayStats(ym, effectiveDays, byDate, reimbursedMap);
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

        List<PersonalInsightsResponse.CategoryBreakdownItem> categoryBreakdown =
                buildCategoryBreakdown(debits, prevDebits, totalSpent, reimbursedMap);

        List<PersonalInsightsResponse.TicketTierItem> ticketTiers = buildTicketTiers(debits, totalSpent, reimbursedMap);
        List<PersonalInsightsResponse.RepeatHabitItem> repeatHabits = buildRepeatHabits(debits, reimbursedMap);

        return PersonalInsightsResponse.builder()
                .month(ym.toString())
                .totalSpent(totalSpent)
                .grossSpent(grossSpent)
                .reimbursedTotal(actualReimbursed)
                .pendingSplitTotal(pendingSplit)
                .dailyAverage(dailyAverage)
                .deltaVsLastMonth(deltaVsLastMonth)
                .activeDaysCount(effectiveDays)
                .zeroSpendDaysCount(zeroSpendDays)
                .bestZeroSpendStreak(bestStreak)
                .microSpendCount(microTxns.size())
                .microSpendTotal(microSpendTotal)
                .weekendAvgDaily(weekendAvgDaily)
                .weekdayAvgDaily(weekdayAvgDaily)
                .uncategorizedCount(uncategorizedCount)
                .investmentsCategoryId(investmentsCatId)
                .investedOut(investedOut)
                .investmentWithdrawn(investmentWithdrawn)
                .netInvested(netInvested)
                .categoryBreakdown(categoryBreakdown)
                .cumulativeSeries(cumulativeSeries)
                .calendarDays(calendarDays)
                .weekdayStats(weekdayStats)
                .ticketTiers(ticketTiers)
                .repeatHabits(repeatHabits)
                .modeBreakdown(buildModeBreakdown(debits, reimbursedMap))
                .accountBreakdown(buildAccountBreakdown(debits, reimbursedMap))
                .topPayees(buildTopPayees(debits, reimbursedMap, 6))
                .build();
    }

    private List<PersonalInsightsResponse.CumulativeDayItem> buildCumulativeSeries(
            YearMonth ym,
            YearMonth prevYm,
            int effectiveDays,
            List<PersonalInsightsResponse.CalendarDayItem> calendarDays,
            List<Transaction> prevDebits,
            Map<UUID, BigDecimal> reimbursedMap) {

        Map<Integer, BigDecimal> prevByDay = new HashMap<>();
        for (Transaction t : prevDebits) {
            int day = t.getTransactionDate().getDayOfMonth();
            prevByDay.merge(day, effectiveDebitAmount(t, reimbursedMap), BigDecimal::add);
        }

        int totalDays = ym.lengthOfMonth();
        int prevDaysInMonth = prevYm.lengthOfMonth();
        BigDecimal runningCur = BigDecimal.ZERO;
        BigDecimal runningPrev = BigDecimal.ZERO;

        List<PersonalInsightsResponse.CumulativeDayItem> series = new ArrayList<>();
        for (int d = 1; d <= totalDays; d++) {
            if (d <= prevDaysInMonth) {
                runningPrev = runningPrev.add(prevByDay.getOrDefault(d, BigDecimal.ZERO));
            }
            BigDecimal curVal = null;
            if (d <= effectiveDays) {
                BigDecimal dayAmt = calendarDays.get(d - 1).getAmount();
                runningCur = runningCur.add(dayAmt);
                curVal = runningCur;
            }
            series.add(PersonalInsightsResponse.CumulativeDayItem.builder()
                    .day(d)
                    .currentCumulative(curVal)
                    .previousCumulative(prevDebits.isEmpty() ? null : runningPrev)
                    .build());
        }
        return series;
    }

    private List<ModeSpendResponse> buildModeBreakdown(List<Transaction> debits, Map<UUID, BigDecimal> reimbursedMap) {
        if (debits.isEmpty()) return Collections.emptyList();
        BigDecimal totalOutflow = sumEffectiveDebits(debits, reimbursedMap);
        Map<PaymentMode, List<Transaction>> grouped = debits.stream()
                .collect(Collectors.groupingBy(Transaction::getPaymentMode));

        List<ModeSpendResponse> result = new ArrayList<>();
        for (Map.Entry<PaymentMode, List<Transaction>> entry : grouped.entrySet()) {
            BigDecimal modeTotal = sumEffectiveDebits(entry.getValue(), reimbursedMap);
            if (modeTotal.compareTo(BigDecimal.ZERO) <= 0) continue;
            double percentage = totalOutflow.compareTo(BigDecimal.ZERO) > 0
                    ? modeTotal.divide(totalOutflow, 4, RoundingMode.HALF_UP).doubleValue() * 100
                    : 0.0;
            result.add(ModeSpendResponse.builder()
                    .paymentMode(entry.getKey())
                    .totalAmount(modeTotal)
                    .transactionCount(entry.getValue().size())
                    .percentage(Math.round(percentage * 10.0) / 10.0)
                    .build());
        }
        result.sort((a, b) -> b.getTotalAmount().compareTo(a.getTotalAmount()));
        return result;
    }

    private List<AccountSpendResponse> buildAccountBreakdown(List<Transaction> debits, Map<UUID, BigDecimal> reimbursedMap) {
        if (debits.isEmpty()) return Collections.emptyList();
        Map<UUID, List<Transaction>> grouped = debits.stream()
                .collect(Collectors.groupingBy(t -> t.getAccount().getId()));

        List<AccountSpendResponse> result = new ArrayList<>();
        for (List<Transaction> groupTxns : grouped.values()) {
            Transaction sample = groupTxns.get(0);
            BigDecimal total = sumEffectiveDebits(groupTxns, reimbursedMap);
            if (total.compareTo(BigDecimal.ZERO) <= 0) continue;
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

    private List<TopPayeeResponse> buildTopPayees(List<Transaction> debits, Map<UUID, BigDecimal> reimbursedMap, int limit) {
        if (debits.isEmpty()) return Collections.emptyList();
        Map<String, List<Transaction>> grouped = debits.stream().collect(
                Collectors.groupingBy(t -> {
                    if (t.getPayeeName() != null && !t.getPayeeName().isBlank()) return t.getPayeeName().trim();
                    if (t.getPayeeVpa() != null && !t.getPayeeVpa().isBlank()) return t.getPayeeVpa().trim();
                    return t.getRawDescription().trim();
                })
        );

        List<TopPayeeResponse> result = new ArrayList<>();
        for (Map.Entry<String, List<Transaction>> entry : grouped.entrySet()) {
            BigDecimal total = sumEffectiveDebits(entry.getValue(), reimbursedMap);
            if (total.compareTo(BigDecimal.ZERO) <= 0) continue;
            result.add(TopPayeeResponse.builder()
                    .payeeName(entry.getKey())
                    .totalAmount(total)
                    .transactionCount(entry.getValue().size())
                    .build());
        }
        result.sort((a, b) -> b.getTotalAmount().compareTo(a.getTotalAmount()));
        return result.stream().limit(Math.max(1, limit)).toList();
    }

    private List<PersonalInsightsResponse.WeekdayStatItem> buildWeekdayStats(
            YearMonth ym, int effectiveDays, Map<LocalDate, List<Transaction>> byDate, Map<UUID, BigDecimal> reimbursedMap) {
        String[] labels = {"Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"};
        BigDecimal[] totals = new BigDecimal[7];
        int[] txnCounts = new int[7];
        int[] dayOccurrences = new int[7];
        Arrays.fill(totals, BigDecimal.ZERO);

        for (int d = 1; d <= effectiveDays; d++) {
            LocalDate date = ym.atDay(d);
            int idx = date.getDayOfWeek().getValue() - 1;
            dayOccurrences[idx]++;
            List<Transaction> dayTxns = byDate.getOrDefault(date, Collections.emptyList());
            txnCounts[idx] += dayTxns.size();
            totals[idx] = totals[idx].add(sumEffectiveDebits(dayTxns, reimbursedMap));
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
            List<Transaction> debits, List<Transaction> prevDebits, BigDecimal totalSpent, Map<UUID, BigDecimal> reimbursedMap) {

        Map<String, List<Transaction>> byParent = debits.stream()
                .collect(Collectors.groupingBy(t -> resolveParentName(t.getCategory())));

        Map<String, BigDecimal> prevByParent = new HashMap<>();
        for (Transaction t : prevDebits) {
            prevByParent.merge(resolveParentName(t.getCategory()), effectiveDebitAmount(t, reimbursedMap), BigDecimal::add);
        }

        List<PersonalInsightsResponse.CategoryBreakdownItem> result = new ArrayList<>();
        for (Map.Entry<String, List<Transaction>> entry : byParent.entrySet()) {
            String parentName = entry.getKey();
            List<Transaction> groupTxns = entry.getValue();
            BigDecimal parentTotal = sumEffectiveDebits(groupTxns, reimbursedMap);
            if (parentTotal.compareTo(BigDecimal.ZERO) <= 0) continue;

            Category sampleCat = groupTxns.get(0).getCategory();
            Category parentEntity = sampleCat != null
                    ? (sampleCat.getParent() != null ? sampleCat.getParent() : sampleCat)
                    : null;

            Map<String, List<Transaction>> bySub = groupTxns.stream()
                    .filter(t -> t.getCategory() != null && t.getCategory().getParent() != null)
                    .collect(Collectors.groupingBy(t -> t.getCategory().getName()));

            List<PersonalInsightsResponse.SubcategoryItem> subItems = new ArrayList<>();
            for (Map.Entry<String, List<Transaction>> subEntry : bySub.entrySet()) {
                List<Transaction> subTxns = subEntry.getValue();
                BigDecimal subTotal = sumEffectiveDebits(subTxns, reimbursedMap);
                if (subTotal.compareTo(BigDecimal.ZERO) <= 0) continue;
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

    private List<PersonalInsightsResponse.TicketTierItem> buildTicketTiers(
            List<Transaction> debits, BigDecimal totalSpent, Map<UUID, BigDecimal> reimbursedMap) {
        List<Transaction> micro = new ArrayList<>();
        List<Transaction> everyday = new ArrayList<>();
        List<Transaction> medium = new ArrayList<>();
        List<Transaction> major = new ArrayList<>();

        BigDecimal t200 = new BigDecimal("200");
        BigDecimal t1000 = new BigDecimal("1000");
        BigDecimal t5000 = new BigDecimal("5000");

        for (Transaction t : debits) {
            BigDecimal a = effectiveDebitAmount(t, reimbursedMap);
            if (a.compareTo(BigDecimal.ZERO) <= 0) continue;
            if (a.compareTo(t200) < 0) micro.add(t);
            else if (a.compareTo(t1000) < 0) everyday.add(t);
            else if (a.compareTo(t5000) < 0) medium.add(t);
            else major.add(t);
        }

        return List.of(
                makeTier("Micro (< ₹200)", "Chai, snacks, quick UPI", micro, totalSpent, reimbursedMap),
                makeTier("Everyday (₹200 – ₹999)", "Food delivery, fuel, groceries", everyday, totalSpent, reimbursedMap),
                makeTier("Medium (₹1k – ₹4.9k)", "Shopping, outings", medium, totalSpent, reimbursedMap),
                makeTier("Major (₹5,000+)", "Rent, large bills, trips", major, totalSpent, reimbursedMap)
        );
    }

    private PersonalInsightsResponse.TicketTierItem makeTier(
            String label, String hint, List<Transaction> list, BigDecimal totalSpent, Map<UUID, BigDecimal> reimbursedMap) {
        BigDecimal sum = sumEffectiveDebits(list, reimbursedMap);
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

    private List<PersonalInsightsResponse.RepeatHabitItem> buildRepeatHabits(
            List<Transaction> debits, Map<UUID, BigDecimal> reimbursedMap) {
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
                    BigDecimal sum = sumEffectiveDebits(txns, reimbursedMap);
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

    private Map<UUID, BigDecimal> loadReimbursedMap(List<Transaction> txns) {
        List<UUID> debitIds = txns.stream()
                .filter(t -> t.getDirection() == TransactionDirection.DEBIT && t.getId() != null)
                .map(Transaction::getId)
                .distinct()
                .toList();
        if (debitIds.isEmpty()) {
            return Collections.emptyMap();
        }
        Map<UUID, BigDecimal> map = new HashMap<>();
        for (Object[] row : transactionRepository.sumReimbursementsByDebitIds(debitIds)) {
            if (row[0] instanceof UUID id && row[1] instanceof BigDecimal sum) {
                map.put(id, sum);
            }
        }
        return map;
    }

    private BigDecimal effectiveDebitAmount(Transaction t, Map<UUID, BigDecimal> reimbursedMap) {
        if (t.getPersonalShareAmount() != null) {
            return t.getPersonalShareAmount().max(BigDecimal.ZERO);
        }
        BigDecimal reimbursed = t.getId() != null ? reimbursedMap.getOrDefault(t.getId(), BigDecimal.ZERO) : BigDecimal.ZERO;
        return t.getAmount().subtract(reimbursed).max(BigDecimal.ZERO);
    }

    private BigDecimal linkedReimbursedAmount(Transaction t, Map<UUID, BigDecimal> reimbursedMap) {
        BigDecimal reimbursed = t.getId() != null ? reimbursedMap.getOrDefault(t.getId(), BigDecimal.ZERO) : BigDecimal.ZERO;
        return reimbursed.min(t.getAmount()).max(BigDecimal.ZERO);
    }

    private BigDecimal pendingSplitAmount(Transaction t, Map<UUID, BigDecimal> reimbursedMap) {
        if (t.getPersonalShareAmount() == null) {
            return BigDecimal.ZERO;
        }
        BigDecimal expectedFromFriends = t.getAmount().subtract(t.getPersonalShareAmount()).max(BigDecimal.ZERO);
        BigDecimal received = t.getId() != null ? reimbursedMap.getOrDefault(t.getId(), BigDecimal.ZERO) : BigDecimal.ZERO;
        return expectedFromFriends.subtract(received).max(BigDecimal.ZERO);
    }

    static int computeEffectiveDays(YearMonth selected, YearMonth currentYm, LocalDate today, LocalDate latestOverall, int daysInMonth) {
        if (selected.isAfter(currentYm)) {
            return 0;
        }
        if (selected.equals(currentYm)) {
            if (latestOverall != null && YearMonth.from(latestOverall).equals(selected)) {
                return Math.max(1, Math.min(today.getDayOfMonth(), latestOverall.getDayOfMonth()));
            }
            return Math.max(1, today.getDayOfMonth());
        }
        // Past month: if the latest uploaded transaction in the entire ledger lands inside this month,
        // cap coverage there so un-imported tail days aren't counted as fake "No-Spend Days".
        if (latestOverall != null && YearMonth.from(latestOverall).equals(selected)) {
            return Math.max(1, latestOverall.getDayOfMonth());
        }
        return daysInMonth;
    }

    private BigDecimal sumEffectiveDebits(List<Transaction> txns, Map<UUID, BigDecimal> reimbursedMap) {
        BigDecimal sum = BigDecimal.ZERO;
        for (Transaction t : txns) {
            sum = sum.add(effectiveDebitAmount(t, reimbursedMap));
        }
        return sum;
    }

    private List<Transaction> getTransactionsInRange(LocalDate start, LocalDate end, UUID accountId,
                                                     boolean excludeTransfers, boolean excludeInvestments) {
        TransactionFilter filter = TransactionFilter.builder()
                .startDate(start)
                .endDate(end)
                .accountId(accountId)
                .build();
        List<Transaction> txns = transactionRepository.findAll(TransactionSpecification.withFilter(filter));
        return txns.stream()
                .filter(t -> !excludeTransfers || t.getCategory() == null || !"Transfers".equalsIgnoreCase(resolveParentName(t.getCategory())))
                .filter(t -> !excludeInvestments || t.getCategory() == null || !"Investments".equalsIgnoreCase(resolveParentName(t.getCategory())))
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
