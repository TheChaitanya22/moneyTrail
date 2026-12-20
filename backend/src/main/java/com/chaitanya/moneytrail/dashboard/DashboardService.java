package com.chaitanya.moneytrail.dashboard;

import java.util.List;
import java.util.UUID;

public interface DashboardService {

    List<String> getAvailableMonths();

    DashboardSummaryResponse getSummary(String monthStr, UUID accountId, boolean excludeTransfers, boolean excludeInvestments);

    List<MonthlyTrendResponse> getMonthlyTrend(int months, UUID accountId, boolean excludeTransfers, boolean excludeInvestments);

    PersonalInsightsResponse getPersonalInsights(String monthStr, UUID accountId, boolean excludeTransfers, boolean excludeInvestments);
}
