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
            @RequestParam(defaultValue = "true") boolean excludeTransfers) {
        return ResponseEntity.ok(dashboardService.getSummary(month, accountId, excludeTransfers));
    }

    @GetMapping("/spend-by-category")
    public ResponseEntity<List<CategorySpendResponse>> getSpendByCategory(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "true") boolean excludeTransfers) {
        return ResponseEntity.ok(dashboardService.getSpendByCategory(month, accountId, excludeTransfers));
    }

    @GetMapping("/spend-by-mode")
    public ResponseEntity<List<ModeSpendResponse>> getSpendByMode(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "true") boolean excludeTransfers) {
        return ResponseEntity.ok(dashboardService.getSpendByMode(month, accountId, excludeTransfers));
    }

    @GetMapping("/top-payees")
    public ResponseEntity<List<TopPayeeResponse>> getTopPayees(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "5") int limit,
            @RequestParam(defaultValue = "true") boolean excludeTransfers) {
        return ResponseEntity.ok(dashboardService.getTopPayees(month, accountId, limit, excludeTransfers));
    }

    @GetMapping("/monthly-trend")
    public ResponseEntity<List<MonthlyTrendResponse>> getMonthlyTrend(
            @RequestParam(defaultValue = "6") int months,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "true") boolean excludeTransfers) {
        return ResponseEntity.ok(dashboardService.getMonthlyTrend(months, accountId, excludeTransfers));
    }

    @GetMapping("/spend-by-account")
    public ResponseEntity<List<AccountSpendResponse>> getSpendByAccount(
            @RequestParam(required = false) String month,
            @RequestParam(defaultValue = "true") boolean excludeTransfers) {
        return ResponseEntity.ok(dashboardService.getSpendByAccount(month, excludeTransfers));
    }

    @GetMapping("/insights")
    public ResponseEntity<PersonalInsightsResponse> getPersonalInsights(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "true") boolean excludeTransfers) {
        return ResponseEntity.ok(dashboardService.getPersonalInsights(month, accountId, excludeTransfers));
    }
}
