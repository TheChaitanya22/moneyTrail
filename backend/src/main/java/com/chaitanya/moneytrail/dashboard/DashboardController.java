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

    @GetMapping("/summary")
    public ResponseEntity<DashboardSummaryResponse> getSummary(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId) {
        return ResponseEntity.ok(dashboardService.getSummary(month, accountId));
    }

    @GetMapping("/spend-by-category")
    public ResponseEntity<List<CategorySpendResponse>> getSpendByCategory(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId) {
        return ResponseEntity.ok(dashboardService.getSpendByCategory(month, accountId));
    }

    @GetMapping("/spend-by-mode")
    public ResponseEntity<List<ModeSpendResponse>> getSpendByMode(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId) {
        return ResponseEntity.ok(dashboardService.getSpendByMode(month, accountId));
    }

    @GetMapping("/top-payees")
    public ResponseEntity<List<TopPayeeResponse>> getTopPayees(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(defaultValue = "5") int limit) {
        return ResponseEntity.ok(dashboardService.getTopPayees(month, accountId, limit));
    }

    @GetMapping("/monthly-trend")
    public ResponseEntity<List<MonthlyTrendResponse>> getMonthlyTrend(
            @RequestParam(defaultValue = "6") int months) {
        return ResponseEntity.ok(dashboardService.getMonthlyTrend(months));
    }

    @GetMapping("/spend-by-account")
    public ResponseEntity<List<AccountSpendResponse>> getSpendByAccount(
            @RequestParam(required = false) String month) {
        return ResponseEntity.ok(dashboardService.getSpendByAccount(month));
    }
}
