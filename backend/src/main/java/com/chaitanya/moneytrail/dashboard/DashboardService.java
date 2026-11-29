package com.chaitanya.moneytrail.dashboard;

import java.util.List;
import java.util.UUID;

public interface DashboardService {

    List<String> getAvailableMonths();

    DashboardSummaryResponse getSummary(String monthStr, UUID accountId, boolean excludeTransfers);

    List<CategorySpendResponse> getSpendByCategory(String monthStr, UUID accountId, boolean excludeTransfers);

    List<ModeSpendResponse> getSpendByMode(String monthStr, UUID accountId, boolean excludeTransfers);

    List<TopPayeeResponse> getTopPayees(String monthStr, UUID accountId, int limit, boolean excludeTransfers);

    List<MonthlyTrendResponse> getMonthlyTrend(int months, UUID accountId, boolean excludeTransfers);

    List<AccountSpendResponse> getSpendByAccount(String monthStr, boolean excludeTransfers);

    PersonalInsightsResponse getPersonalInsights(String monthStr, UUID accountId, boolean excludeTransfers);
}
