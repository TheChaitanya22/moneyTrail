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
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                line = line.trim();
                // Find a row that looks like a header (contains 'date' or 'amount' or 'remarks' or 'narration')
                String lower = line.toLowerCase();
                if ((lower.contains("date") && (lower.contains("remarks") || lower.contains("description") || lower.contains("amount")))) {
                    CSVParser parser = CSVParser.parse(line, CSVFormat.DEFAULT);
                    List<String> headers = new ArrayList<>();
                    for (CSVRecord record : parser) {
                        for (String val : record) {
                            if (val != null && !val.isBlank()) {
                                headers.add(val.trim());
                            }
                        }
                    }
                    if (!headers.isEmpty()) {
                        return headers;
                    }
                }
            }
        }
        return Collections.emptyList();
    }

    private List<RawParsedRow> parseCsv(MultipartFile file, AccountMappingRequest mapping) throws Exception {
        List<RawParsedRow> rows = new ArrayList<>();
        DateTimeFormatter formatter = resolveDateFormatter(mapping.getDateFormat());

        try (BufferedReader reader = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            boolean headerFound = false;
            Map<String, Integer> headerIndexMap = new HashMap<>();
            int lineNumber = 0;

            while ((line = reader.readLine()) != null) {
                lineNumber++;
                line = line.trim();

                if (line.isEmpty() || line.startsWith(",,,,") || line.contains("Legends Used in Account Statement")) {
                    if (headerFound) {
                        // Reached the footer or empty trailer
                        break;
                    }
                    continue;
                }

                CSVParser parser = CSVParser.parse(line, CSVFormat.DEFAULT);
                List<CSVRecord> records = parser.getRecords();
                if (records.isEmpty()) continue;
                CSVRecord record = records.get(0);

                if (!headerFound) {
                    // Check if this record is the header row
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

                // We are inside data rows!
                RawParsedRow parsedRow = extractRow(record, headerIndexMap, mapping, formatter, lineNumber);
                if (parsedRow != null) {
                    rows.add(parsedRow);
                }
            }
        }
        return rows;
    }

    // =========================================================================
    // Excel (XLSX) Parsing
    // =========================================================================

    private List<String> inspectExcelHeaders(MultipartFile file) throws Exception {
        try (Workbook workbook = WorkbookFactory.create(file.getInputStream())) {
            Sheet sheet = workbook.getSheetAt(0);
            for (Row row : sheet) {
                List<String> rowValues = new ArrayList<>();
                boolean looksLikeHeader = false;
                for (Cell cell : row) {
                    String val = getCellValueAsString(cell).trim();
                    if (!val.isEmpty()) {
                        rowValues.add(val);
                        String lower = val.toLowerCase();
                        if (lower.contains("date") || lower.contains("remarks") || lower.contains("description")) {
                            looksLikeHeader = true;
                        }
                    }
                }
                if (looksLikeHeader && rowValues.size() >= 3) {
                    return rowValues;
                }
            }
        }
        return Collections.emptyList();
    }

    private List<RawParsedRow> parseExcel(MultipartFile file, AccountMappingRequest mapping) throws Exception {
        List<RawParsedRow> rows = new ArrayList<>();
        DateTimeFormatter formatter = resolveDateFormatter(mapping.getDateFormat());

        try (Workbook workbook = WorkbookFactory.create(file.getInputStream())) {
            Sheet sheet = workbook.getSheetAt(0);
            boolean headerFound = false;
            Map<String, Integer> headerIndexMap = new HashMap<>();

            for (Row row : sheet) {
                if (!headerFound) {
                    for (Cell cell : row) {
                        String val = getCellValueAsString(cell).trim();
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

                // Check footer cutoff
                String firstCellVal = getCellValueAsString(row.getCell(0)).trim();
                if (firstCellVal.contains("Legends Used") || firstCellVal.contains("Total")) {
                    break;
                }

                // Extract fields
                String dateStr = getCellByIndex(row, headerIndexMap.get(mapping.getDateColumn()));
                String desc = getCellByIndex(row, headerIndexMap.get(mapping.getDescriptionColumn()));
                if (dateStr == null || dateStr.isBlank() || desc == null || desc.isBlank()) {
                    continue;
                }

                LocalDate date = parseDate(dateStr, formatter);
                if (date == null) continue;

                ParsedAmount parsedAmount = resolveAmountAndDirection(
                        getCellByIndex(row, headerIndexMap.get(mapping.getDebitColumn())),
                        getCellByIndex(row, headerIndexMap.get(mapping.getCreditColumn())),
                        getCellByIndex(row, headerIndexMap.get(mapping.getAmountColumn())),
                        getCellByIndex(row, headerIndexMap.get(mapping.getTypeColumn()))
                );

                if (parsedAmount == null) continue;

                BigDecimal balance = parseBigDecimal(getCellByIndex(row, headerIndexMap.get(mapping.getBalanceColumn())));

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
        if (singleAmount != null && singleAmount.compareTo(BigDecimal.ZERO) > 0) {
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

    private String getCellByIndex(Row row, Integer idx) {
        if (idx == null || idx < 0) return null;
        Cell cell = row.getCell(idx);
        return getCellValueAsString(cell);
    }

    private String getCellValueAsString(Cell cell) {
        if (cell == null) return "";
        return switch (cell.getCellType()) {
            case STRING -> cell.getStringCellValue();
            case NUMERIC -> {
                if (DateUtil.isCellDateFormatted(cell)) {
                    yield cell.getLocalDateTimeCellValue().toLocalDate().toString();
                } else {
                    yield BigDecimal.valueOf(cell.getNumericCellValue()).toPlainString();
                }
            }
            case BOOLEAN -> String.valueOf(cell.getBooleanCellValue());
            default -> "";
        };
    }
}
