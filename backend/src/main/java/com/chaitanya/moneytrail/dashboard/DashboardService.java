package com.chaitanya.moneytrail.dashboard;

import java.util.List;
import java.util.UUID;

public interface DashboardService {

    DashboardSummaryResponse getSummary(String monthStr, UUID accountId);

    List<CategorySpendResponse> getSpendByCategory(String monthStr, UUID accountId);

    List<ModeSpendResponse> getSpendByMode(String monthStr, UUID accountId);

    List<TopPayeeResponse> getTopPayees(String monthStr, UUID accountId, int limit);

    List<MonthlyTrendResponse> getMonthlyTrend(int months);

    List<AccountSpendResponse> getSpendByAccount(String monthStr);
}
