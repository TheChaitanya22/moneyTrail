package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.transaction.TransactionDirection;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.apache.poi.ss.usermodel.*;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.*;

/**
 * Parses bank statement files (CSV and Excel XLSX) in-memory.
 * Dynamically skips bank preamble metadata and stops at footer legend rows.
 */
@Service
public class StatementParserService {

    public record RawParsedRow(
            int rowNumber,
            LocalDate date,
            String description,
            BigDecimal amount,
            TransactionDirection direction,
            BigDecimal balanceAfter
    ) {}

    /**
     * Inspects the top rows of an uploaded file to extract detected column headers.
     */
    public List<String> inspectHeaders(MultipartFile file) throws Exception {
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
        if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
            return inspectExcelHeaders(file);
        } else {
            return inspectCsvHeaders(file);
        }
    }

    /**
     * Parses all transaction rows from an uploaded file using the supplied mapping.
     */
    public List<RawParsedRow> parseStatement(MultipartFile file, AccountMappingRequest mapping) throws Exception {
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
        if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
            return parseExcel(file, mapping);
        } else {
            return parseCsv(file, mapping);
        }
    }

    // =========================================================================
    // CSV Parsing
    // =========================================================================

    private List<String> inspectCsvHeaders(MultipartFile file) throws Exception {
        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setIgnoreEmptyLines(true)
                .setAllowMissingColumnNames(true)
                .build();

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8));
             CSVParser parser = format.parse(reader)) {
            for (CSVRecord record : parser) {
                List<String> headers = new ArrayList<>();
                boolean hasDateCol = false;
                boolean hasDescOrAmountCol = false;
                for (String val : record) {
                    String trimmed = val != null ? val.trim() : "";
                    if (!trimmed.isEmpty()) {
                        headers.add(trimmed);
                        String lower = trimmed.toLowerCase();
                        if (lower.contains("date")) {
                            hasDateCol = true;
                        }
                        if (lower.contains("remarks") || lower.contains("description")
                                || lower.contains("withdrawal") || lower.contains("deposit")
                                || lower.contains("amount")) {
                            hasDescOrAmountCol = true;
                        }
                    }
                }
                if (hasDateCol && hasDescOrAmountCol && headers.size() >= 3) {
                    return headers;
                }
            }
        }
        return Collections.emptyList();
    }

    private List<RawParsedRow> parseCsv(MultipartFile file, AccountMappingRequest mapping) throws Exception {
        List<RawParsedRow> rows = new ArrayList<>();
        DateTimeFormatter formatter = resolveDateFormatter(mapping.getDateFormat());
        CSVFormat format = CSVFormat.DEFAULT.builder()
                .setIgnoreEmptyLines(true)
                .setAllowMissingColumnNames(true)
                .build();

        // Stream directly into Commons CSV so quoted multiline remarks stay intact as a single row
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8));
             CSVParser parser = format.parse(reader)) {
            boolean headerFound = false;
            Map<String, Integer> headerIndexMap = new HashMap<>();

            for (CSVRecord record : parser) {
                if (isFooterCsvRecord(record)) {
                    if (headerFound) {
                        break;
                    }
                    continue;
                }

                if (!headerFound) {
                    if (isHeaderRecord(record, mapping)) {
                        headerFound = true;
                        for (int i = 0; i < record.size(); i++) {
                            String headerName = record.get(i).trim();
                            if (!headerName.isEmpty()) {
                                headerIndexMap.put(headerName, i);
                            }
                        }
                    }
                    continue;
                }

                RawParsedRow parsedRow = extractRow(record, headerIndexMap, mapping, formatter, (int) record.getRecordNumber());
                if (parsedRow != null) {
                    rows.add(parsedRow);
                }
            }
        }
        return rows;
    }

    private boolean isFooterCsvRecord(CSVRecord record) {
        for (String cell : record) {
            if (cell != null) {
                String trimmed = cell.trim();
                if (trimmed.contains("Legends Used in Account Statement") || trimmed.startsWith("Legends Used")) {
                    return true;
                }
            }
        }
        return false;
    }

    // =========================================================================
    // Excel (XLSX) Parsing
    // =========================================================================

    private List<String> inspectExcelHeaders(MultipartFile file) throws Exception {
        DataFormatter dataFormatter = new DataFormatter();
        try (Workbook workbook = WorkbookFactory.create(file.getInputStream())) {
            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();
            Sheet sheet = workbook.getSheetAt(0);
            for (Row row : sheet) {
                List<String> rowValues = new ArrayList<>();
                boolean hasDateCol = false;
                boolean hasDescOrAmountCol = false;
                for (Cell cell : row) {
                    String val = getCellValueAsString(cell, dataFormatter, evaluator).trim();
                    if (!val.isEmpty()) {
                        rowValues.add(val);
                        String lower = val.toLowerCase();
                        if (lower.contains("date")) {
                            hasDateCol = true;
                        }
                        if (lower.contains("remarks") || lower.contains("description")
                                || lower.contains("withdrawal") || lower.contains("deposit")
                                || lower.contains("amount")) {
                            hasDescOrAmountCol = true;
                        }
                    }
                }
                if (hasDateCol && hasDescOrAmountCol && rowValues.size() >= 3) {
                    return rowValues;
                }
            }
        }
        return Collections.emptyList();
    }

    private List<RawParsedRow> parseExcel(MultipartFile file, AccountMappingRequest mapping) throws Exception {
        List<RawParsedRow> rows = new ArrayList<>();
        DateTimeFormatter formatter = resolveDateFormatter(mapping.getDateFormat());
        DataFormatter dataFormatter = new DataFormatter();

        try (Workbook workbook = WorkbookFactory.create(file.getInputStream())) {
            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();
            Sheet sheet = workbook.getSheetAt(0);
            boolean headerFound = false;
            Map<String, Integer> headerIndexMap = new HashMap<>();

            for (Row row : sheet) {
                if (!headerFound) {
                    for (Cell cell : row) {
                        String val = getCellValueAsString(cell, dataFormatter, evaluator).trim();
                        if (!val.isEmpty()) {
                            headerIndexMap.put(val, cell.getColumnIndex());
                        }
                    }
                    if (headerIndexMap.containsKey(mapping.getDateColumn()) &&
                            headerIndexMap.containsKey(mapping.getDescriptionColumn())) {
                        headerFound = true;
                    } else {
                        headerIndexMap.clear();
                    }
                    continue;
                }

                // Check footer cutoff across any cell in the row (ICICI places legends in Column B)
                if (isFooterRow(row, dataFormatter, evaluator)) {
                    break;
                }

                // Extract fields
                String dateStr = getCellByIndex(row, headerIndexMap.get(mapping.getDateColumn()), dataFormatter, evaluator);
                String desc = getCellByIndex(row, headerIndexMap.get(mapping.getDescriptionColumn()), dataFormatter, evaluator);
                if (dateStr == null || dateStr.isBlank() || desc == null || desc.isBlank()) {
                    continue;
                }

                LocalDate date = parseDate(dateStr, formatter);
                if (date == null) continue;

                ParsedAmount parsedAmount = resolveAmountAndDirection(
                        getCellByIndex(row, headerIndexMap.get(mapping.getDebitColumn()), dataFormatter, evaluator),
                        getCellByIndex(row, headerIndexMap.get(mapping.getCreditColumn()), dataFormatter, evaluator),
                        getCellByIndex(row, headerIndexMap.get(mapping.getAmountColumn()), dataFormatter, evaluator),
                        getCellByIndex(row, headerIndexMap.get(mapping.getTypeColumn()), dataFormatter, evaluator)
                );

                if (parsedAmount == null) continue;

                BigDecimal balance = parseBigDecimal(getCellByIndex(row, headerIndexMap.get(mapping.getBalanceColumn()), dataFormatter, evaluator));

                rows.add(new RawParsedRow(
                        row.getRowNum() + 1,
                        date,
                        desc,
                        parsedAmount.amount(),
                        parsedAmount.direction(),
                        balance
                ));
            }
        }
        return rows;
    }

    private boolean isFooterRow(Row row, DataFormatter dataFormatter, FormulaEvaluator evaluator) {
        for (Cell cell : row) {
            String val = getCellValueAsString(cell, dataFormatter, evaluator).trim();
            if (val.contains("Legends Used in Account Statement") || val.startsWith("Legends Used")) {
                return true;
            }
        }
        return false;
    }

    // =========================================================================
    // Helpers
    // =========================================================================

    private boolean isHeaderRecord(CSVRecord record, AccountMappingRequest mapping) {
        boolean hasDate = false;
        boolean hasDesc = false;
        for (String cell : record) {
            String trimmed = cell.trim();
            if (trimmed.equalsIgnoreCase(mapping.getDateColumn())) hasDate = true;
            if (trimmed.equalsIgnoreCase(mapping.getDescriptionColumn())) hasDesc = true;
        }
        return hasDate && hasDesc;
    }

    private RawParsedRow extractRow(CSVRecord record, Map<String, Integer> headerMap,
                                    AccountMappingRequest mapping, DateTimeFormatter formatter, int lineNumber) {
        String dateStr = getValueByHeader(record, headerMap, mapping.getDateColumn());
        String descStr = getValueByHeader(record, headerMap, mapping.getDescriptionColumn());

        if (dateStr == null || dateStr.isBlank() || descStr == null || descStr.isBlank()) {
            return null;
        }

        LocalDate date = parseDate(dateStr, formatter);
        if (date == null) {
            return null;
        }

        String debitStr = getValueByHeader(record, headerMap, mapping.getDebitColumn());
        String creditStr = getValueByHeader(record, headerMap, mapping.getCreditColumn());
        String amountStr = getValueByHeader(record, headerMap, mapping.getAmountColumn());
        String typeStr = getValueByHeader(record, headerMap, mapping.getTypeColumn());

        ParsedAmount parsedAmount = resolveAmountAndDirection(debitStr, creditStr, amountStr, typeStr);
        if (parsedAmount == null) {
            return null;
        }

        String balanceStr = getValueByHeader(record, headerMap, mapping.getBalanceColumn());
        BigDecimal balance = parseBigDecimal(balanceStr);

        return new RawParsedRow(lineNumber, date, descStr, parsedAmount.amount(), parsedAmount.direction(), balance);
    }

    private record ParsedAmount(BigDecimal amount, TransactionDirection direction) {}

    private ParsedAmount resolveAmountAndDirection(String debitStr, String creditStr, String amountStr, String typeStr) {
        BigDecimal debit = parseBigDecimal(debitStr);
        BigDecimal credit = parseBigDecimal(creditStr);

        if (debit != null && debit.compareTo(BigDecimal.ZERO) > 0) {
            return new ParsedAmount(debit, TransactionDirection.DEBIT);
        }
        if (credit != null && credit.compareTo(BigDecimal.ZERO) > 0) {
            return new ParsedAmount(credit, TransactionDirection.CREDIT);
        }

        BigDecimal singleAmount = parseBigDecimal(amountStr);
        if (singleAmount != null && singleAmount.compareTo(BigDecimal.ZERO) != 0) {
            if (singleAmount.compareTo(BigDecimal.ZERO) < 0) {
                return new ParsedAmount(singleAmount.abs(), TransactionDirection.DEBIT);
            }
            TransactionDirection dir = TransactionDirection.DEBIT;
            if (typeStr != null && (typeStr.toUpperCase().contains("CR") || typeStr.toUpperCase().contains("CREDIT"))) {
                dir = TransactionDirection.CREDIT;
            }
            return new ParsedAmount(singleAmount, dir);
        }

        return null;
    }

    private LocalDate parseDate(String dateStr, DateTimeFormatter formatter) {
        if (dateStr == null || dateStr.isBlank()) return null;
        String clean = dateStr.trim().replace("\"", "");
        try {
            return LocalDate.parse(clean, formatter);
        } catch (DateTimeParseException e) {
            // Try common Indian bank fallback formats if specified format failed
            for (String fallbackPattern : List.of("dd,MM,yyyy", "dd/MM/yyyy", "dd-MM-yyyy", "yyyy-MM-dd")) {
                try {
                    return LocalDate.parse(clean, DateTimeFormatter.ofPattern(fallbackPattern));
                } catch (Exception ignored) {}
            }
            return null;
        }
    }

    private DateTimeFormatter resolveDateFormatter(String pattern) {
        if (pattern == null || pattern.isBlank()) {
            return DateTimeFormatter.ofPattern("dd/MM/yyyy");
        }
        return DateTimeFormatter.ofPattern(pattern);
    }

    private BigDecimal parseBigDecimal(String val) {
        if (val == null || val.isBlank()) return null;
        try {
            String cleaned = val.replace(",", "").replace("INR", "").trim();
            return new BigDecimal(cleaned);
        } catch (Exception e) {
            return null;
        }
    }

    private String getValueByHeader(CSVRecord record, Map<String, Integer> headerMap, String headerName) {
        if (headerName == null || !headerMap.containsKey(headerName)) return null;
        int idx = headerMap.get(headerName);
        return idx < record.size() ? record.get(idx).trim() : null;
    }

    private String getCellByIndex(Row row, Integer idx, DataFormatter dataFormatter, FormulaEvaluator evaluator) {
        if (idx == null || idx < 0) return null;
        Cell cell = row.getCell(idx);
        return getCellValueAsString(cell, dataFormatter, evaluator);
    }

    private String getCellValueAsString(Cell cell, DataFormatter dataFormatter, FormulaEvaluator evaluator) {
        if (cell == null) return "";
        if (cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)) {
            return cell.getLocalDateTimeCellValue().toLocalDate().toString();
        }
        return dataFormatter.formatCellValue(cell, evaluator);
    }
}
