package com.chaitanya.moneytrail.dashboard;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PersonalInsightsResponse {

    private String month;
    private BigDecimal totalSpent;
    private BigDecimal grossSpent;
    private BigDecimal reimbursedTotal;
    private BigDecimal pendingSplitTotal;
    private BigDecimal dailyAverage;
    private BigDecimal deltaVsLastMonth;
    private int activeDaysCount;
    private int zeroSpendDaysCount;
    private int bestZeroSpendStreak;
    private int microSpendCount;
    private BigDecimal microSpendTotal;
    private BigDecimal weekendAvgDaily;
    private BigDecimal weekdayAvgDaily;
    private int uncategorizedCount;

    // Investments & Trading Cashflow (kept separate from Living Expenses & Salary)
    private UUID investmentsCategoryId;
    private BigDecimal investedOut;
    private BigDecimal investmentWithdrawn;
    private BigDecimal netInvested;

    private List<CategoryBreakdownItem> categoryBreakdown;
    private List<CumulativeDayItem> cumulativeSeries;
    private List<CalendarDayItem> calendarDays;
    private List<WeekdayStatItem> weekdayStats;
    private List<TicketTierItem> ticketTiers;
    private List<RepeatHabitItem> repeatHabits;
    private List<ModeSpendResponse> modeBreakdown;
    private List<AccountSpendResponse> accountBreakdown;
    private List<TopPayeeResponse> topPayees;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CumulativeDayItem {
        private int day;
        private BigDecimal currentCumulative;
        private BigDecimal previousCumulative;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class SubcategoryItem {
        private UUID categoryId;
        private String categoryName;
        private BigDecimal totalAmount;
        private int transactionCount;
        private BigDecimal averageAmount;
        private double percentageOfParent;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CategoryBreakdownItem {
        private UUID categoryId;
        private String categoryName;
        private String color;
        private BigDecimal totalAmount;
        private int transactionCount;
        private double percentage;
        private BigDecimal deltaVsLastMonth;
        private List<SubcategoryItem> subcategories;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CalendarDayItem {
        private int day;
        private LocalDate date;
        private BigDecimal amount;
        private int transactionCount;
        private boolean hasCoverage;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class WeekdayStatItem {
        private String dayLabel;
        private BigDecimal totalAmount;
        private BigDecimal averageAmount;
        private int transactionCount;
        private boolean isWeekend;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TicketTierItem {
        private String label;
        private String hint;
        private int count;
        private BigDecimal totalAmount;
        private double percentage;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RepeatHabitItem {
        private String payeeName;
        private int count;
        private BigDecimal averageAmount;
        private BigDecimal totalAmount;
    }
}
