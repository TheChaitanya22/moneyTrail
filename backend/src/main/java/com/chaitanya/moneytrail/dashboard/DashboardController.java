package com.chaitanya.moneytrail.dashboard;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/dashboard")
public class DashboardController {

    private final DashboardService dashboardService;

    public DashboardController(DashboardService dashboardService) {
        this.dashboardService = dashboardService;
    }

    @GetMapping("/available-months")
    public ResponseEntity<List<String>> getAvailableMonths() {
        return ResponseEntity.ok(dashboardService.getAvailableMonths());
    }

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummaryResponse> getSummary(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "true") boolean excludeTransfers,
            @RequestParam(defaultValue = "true") boolean excludeInvestments) {
        return ResponseEntity.ok(dashboardService.getSummary(month, accountId, excludeTransfers, excludeInvestments));
    }

    @GetMapping("/monthly-trend")
    public ResponseEntity<List<MonthlyTrendResponse>> getMonthlyTrend(
            @RequestParam(defaultValue = "6") int months,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "true") boolean excludeTransfers,
            @RequestParam(defaultValue = "true") boolean excludeInvestments) {
        return ResponseEntity.ok(dashboardService.getMonthlyTrend(months, accountId, excludeTransfers, excludeInvestments));
    }

    @GetMapping("/insights")
    public ResponseEntity<PersonalInsightsResponse> getPersonalInsights(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "true") boolean excludeTransfers,
            @RequestParam(defaultValue = "true") boolean excludeInvestments) {
        return ResponseEntity.ok(dashboardService.getPersonalInsights(month, accountId, excludeTransfers, excludeInvestments));
    }
}
