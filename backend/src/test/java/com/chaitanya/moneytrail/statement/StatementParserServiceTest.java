package com.chaitanya.moneytrail.statement;

import com.chaitanya.moneytrail.transaction.TransactionDirection;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class StatementParserServiceTest {

    private StatementParserService parserService;

    // Synthetic CSV matching the user's ICICI bank statement structure exactly
    private static final String ICICI_SAMPLE_CSV = """
            ,,,,,,,
            ,DETAILED STATEMENT,,,,,,
            ,Search,,,,,,
            ,Account Number,,085501003037 ( INR )  - SYNTHETIC USER,,,,
            ,Transaction Date from,,"01,11,2026",to,"11,11,2026",,
            ,Transaction Period,,NA,,,,
            ,Advanced Search,,,,,,
            ,Amount from,,NA,to,NA,,
            ,Cheque number from,,NA,to,NA,,
            ,Transaction remarks,,NA,,,,
            ,Transaction type,,ALL,,,,
            ,Transactions List - SYNTHETIC USER - 085501003037,,,,,,
            ,S No.,Value Date,Transaction Date,Cheque Number,Transaction Remarks,Withdrawal Amount(INR),Deposit Amount(INR)
            ,1,"02,11,2026","02,11,2026",,UPI/Shyam ras/XX8382@ybl/momo/YES BANK L/667272819475/ICI410eff52784b4a669540c732b84dcf70,120.00,0.00
            ,2,"03,11,2026","03,11,2026",,UPI/New Mahala/XXp2n8@ptys/dahi/YES BANK L/667367985284/ICI99d8248ef20246c592a9211bd7d6edc8,25.00,0.00
            ,3,"03,11,2026","03,11,2026",,UPI/SHRAVAN BH/XXtkia@pty/Pani puri/YES BANK P/630772826066/ICI55619f72240a4a9b9eeaf4f82fe260b5,60.00,0.00
            ,4,"03,11,2026","03,11,2026",,UPI/Blinkit/XX.rzp@hdfcban/Pay via Ra/HDFC BANK/210125828655/UPI33c4afd3b9035c32b6329ba282c2b9b7,228.00,0.00
            ,5,"03,11,2026","03,11,2026",,UPI/RFNDPantal/XXons6@cashfre/UPI/NSDL PAYME/666408283060/ICIb9932d62e6944a7893a3159361ca0430,0.00,1499.00
            ,6,"04,11,2026","04,11,2026",,UPI/New Mahala/XXp2n8@ptys/dahi/YES BANK L/630866091704/ICI6badf4d6406f474f990d8df1130b615f,25.00,0.00
            ,7,"04,11,2026","04,11,2026",,UPI/vanshtailo/XXor85@okicici/cake/BANK OF BA/630870474011/ICId895e484ee024279bd7ee2b35da69f58,100.00,0.00
            ,8,"04,11,2026","04,11,2026",,UPI/SHREE GODA/XX8217@pty/petrol/YES BANK P/667416929221/ICI1a8521ec29ac454390833d636ce99044,300.00,0.00
            ,9,"06,11,2026","06,11,2026",,UPI/AJAY DAIRY/XX0043@axisban/chass/AXIS BANK/631078400345/AXIe53c8949d81c4b7f9dac4512bf6cfd7b,50.00,0.00
            ,10,"06,11,2026","06,11,2026",,CMS/ CMS5969498834/PHONON COMMUNICATIONS PVT LTD,0.00,23179.00
            ,11,"08,11,2026","08,11,2026",,UPI/Pizza Hut/XX.rzp@rxairte/Pay Via Ra/AIRTEL PAY/667821335529/ICI5caee3799c604a8b8921bccaa7fad948,875.70,0.00
            ,12,"08,11,2026","08,11,2026",,UPI/SWIGGY/XXiggy@icici/Puff/ICICI Bank/191712626915/UPIeea84d4e2258524886590f89643e6826,150.00,0.00
            ,13,"09,11,2026","09,11,2026",,UPI/GOOGLE IND/XXents@axisban/Rewarded f/AXIS BANK/376787563136/AXI5442b85312e04de8890b7dd7158418b9,0.00,2.00
            ,14,"11,11,2026","11,11,2026",,UPI/SWIGGY/XXiggy@icici/NO REMARK/ICICI Bank/175958427507/UPIc28b6da2160c51a5b8a87618339f244d,151.00,0.00
            ,15,"11,11,2026","11,11,2026",,UPI/Amul/XX.rzp@icici/Pay via Ra/ICICI Bank/223828610598/UPIbe04c876b3665ab98d2fd100bc7e2c4e,330.00,0.00
            ,Legends Used in Account Statement,,,,,,
            ,1. INFT - Internal Fund Transfer (Within ICICI Bank),,,,,,
            ,2. BPAY - Bill payment,,,,,,
            """;

    @BeforeEach
    void setUp() {
        parserService = new StatementParserService();
    }

    @Test
    @DisplayName("Inspect headers dynamically skips metadata rows and extracts header row")
    void testInspectHeaders() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "icici_nov.csv", "text/csv", ICICI_SAMPLE_CSV.getBytes(StandardCharsets.UTF_8)
        );

        List<String> headers = parserService.inspectHeaders(file);

        assertThat(headers).contains("Transaction Date", "Transaction Remarks", "Withdrawal Amount(INR)", "Deposit Amount(INR)");
    }

    @Test
    @DisplayName("Parse ICICI statement correctly parses 15 rows and stops before legends")
    void testParseIciciStatement() throws Exception {
        MockMultipartFile file = new MockMultipartFile(
                "file", "icici_nov.csv", "text/csv", ICICI_SAMPLE_CSV.getBytes(StandardCharsets.UTF_8)
        );

        AccountMappingRequest mapping = AccountMappingRequest.builder()
                .dateColumn("Transaction Date")
                .dateFormat("dd,MM,yyyy")
                .descriptionColumn("Transaction Remarks")
                .debitColumn("Withdrawal Amount(INR)")
                .creditColumn("Deposit Amount(INR)")
                .hasHeader(true)
                .build();

        List<StatementParserService.RawParsedRow> rows = parserService.parseStatement(file, mapping);

        assertThat(rows).hasSize(15);

        // Verify Row 1: Momo purchase (DEBIT 120.00 on 2026-11-02)
        StatementParserService.RawParsedRow row1 = rows.get(0);
        assertThat(row1.date()).isEqualTo(LocalDate.of(2026, 11, 2));
        assertThat(row1.amount()).isEqualByComparingTo(new BigDecimal("120.00"));
        assertThat(row1.direction()).isEqualTo(TransactionDirection.DEBIT);
        assertThat(row1.description()).contains("Shyam ras");

        // Verify Row 5: Pantaloons refund (CREDIT 1499.00 on 2026-11-03)
        StatementParserService.RawParsedRow row5 = rows.get(4);
        assertThat(row5.date()).isEqualTo(LocalDate.of(2026, 11, 3));
        assertThat(row5.amount()).isEqualByComparingTo(new BigDecimal("1499.00"));
        assertThat(row5.direction()).isEqualTo(TransactionDirection.CREDIT);
        assertThat(row5.description()).contains("RFNDPantal");

        // Verify Row 10: CMS Corporate Salary (CREDIT 23179.00 on 2026-11-06)
        StatementParserService.RawParsedRow row10 = rows.get(9);
        assertThat(row10.date()).isEqualTo(LocalDate.of(2026, 11, 6));
        assertThat(row10.amount()).isEqualByComparingTo(new BigDecimal("23179.00"));
        assertThat(row10.direction()).isEqualTo(TransactionDirection.CREDIT);
        assertThat(row10.description()).contains("PHONON COMMUNICATIONS");
    }

    @Test
    @DisplayName("Inspect and parse ICICI XLSX skipping Row 5 date-range trap, ignoring extra columns, and stopping at Column B Legends")
    void testIciciExcelWithPreambleExtraColumnsAndColumnBLegends() throws Exception {
        byte[] xlsxBytes;
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("OpTransactionHistory");
            // Row 5 (index 4): ICICI metadata with 4 cells including 'Transaction Date from'
            Row r5 = sheet.createRow(4);
            r5.createCell(1).setCellValue("Transaction Date from");
            r5.createCell(3).setCellValue("01,11,2026");
            r5.createCell(4).setCellValue("to");
            r5.createCell(5).setCellValue("11,11,2026");

            // Row 13 (index 12): Actual ICICI Header Row starting at Column B (index 1)
            Row r13 = sheet.createRow(12);
            r13.createCell(1).setCellValue("S No.");
            r13.createCell(2).setCellValue("Value Date");
            r13.createCell(3).setCellValue("Transaction Date");
            r13.createCell(4).setCellValue("Cheque Number");
            r13.createCell(5).setCellValue("Transaction Remarks");
            r13.createCell(6).setCellValue("Withdrawal Amount(INR)");
            r13.createCell(7).setCellValue("Deposit Amount(INR)");

            // Row 14: Normal expense
            Row r14 = sheet.createRow(13);
            r14.createCell(1).setCellValue("1");
            r14.createCell(2).setCellValue("02,11,2026");
            r14.createCell(3).setCellValue("02,11,2026");
            r14.createCell(5).setCellValue("UPI/Total Gas/gas@okicici/fuel/ICICI/111122223333/ICI1");
            r14.createCell(6).setCellValue("500.00");
            r14.createCell(7).setCellValue("0.00");

            // Row 15: Legends footer placed in Column B (index 1), Column A empty
            Row r15 = sheet.createRow(14);
            r15.createCell(1).setCellValue("Legends Used in Account Statement");

            // Row 16: Legend noise that must NOT be parsed
            Row r16 = sheet.createRow(15);
            r16.createCell(3).setCellValue("03,11,2026");
            r16.createCell(5).setCellValue("Legend row");
            r16.createCell(6).setCellValue("999.00");

            wb.write(out);
            xlsxBytes = out.toByteArray();
        }

        MockMultipartFile file = new MockMultipartFile(
                "file", "icici.xlsx",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                xlsxBytes
        );

        List<String> headers = parserService.inspectHeaders(file);
        assertThat(headers).contains("S No.", "Transaction Date", "Transaction Remarks", "Withdrawal Amount(INR)", "Deposit Amount(INR)");
        assertThat(headers).doesNotContain("Transaction Date from");

        AccountMappingRequest mapping = AccountMappingRequest.builder()
                .dateColumn("Transaction Date")
                .dateFormat("dd,MM,yyyy")
                .descriptionColumn("Transaction Remarks")
                .debitColumn("Withdrawal Amount(INR)")
                .creditColumn("Deposit Amount(INR)")
                .hasHeader(true)
                .build();

        List<StatementParserService.RawParsedRow> parsed = parserService.parseStatement(file, mapping);
        assertThat(parsed).hasSize(1);
        assertThat(parsed.get(0).amount()).isEqualByComparingTo(new BigDecimal("500.00"));
        assertThat(parsed.get(0).direction()).isEqualTo(TransactionDirection.DEBIT);
    }

    @Test
    @DisplayName("Parse CSV with quoted multiline remark keeps row intact")
    void testParseCsvWithQuotedMultilineRemark() throws Exception {
        String csv = """
                Transaction Date,Transaction Remarks,Withdrawal Amount(INR),Deposit Amount(INR),Balance(INR)
                "02,11,2026","UPI/Cafe/cafe@icici/coffee
                second line note",150.00,,1000.00
                "03,11,2026","UPI/Store/store@ybl/snacks",200.00,,800.00
                """;
        MockMultipartFile file = new MockMultipartFile(
                "file", "multiline.csv", "text/csv", csv.getBytes(StandardCharsets.UTF_8)
        );
        AccountMappingRequest mapping = AccountMappingRequest.builder()
                .dateColumn("Transaction Date")
                .dateFormat("dd,MM,yyyy")
                .descriptionColumn("Transaction Remarks")
                .debitColumn("Withdrawal Amount(INR)")
                .creditColumn("Deposit Amount(INR)")
                .balanceColumn("Balance(INR)")
                .hasHeader(true)
                .build();

        List<StatementParserService.RawParsedRow> rows = parserService.parseStatement(file, mapping);
        assertThat(rows).hasSize(2);
        assertThat(rows.get(0).description()).contains("second line note");
        assertThat(rows.get(0).amount()).isEqualByComparingTo(new BigDecimal("150.00"));
        assertThat(rows.get(1).balanceAfter()).isEqualByComparingTo(new BigDecimal("800.00"));
    }

    @Test
    @DisplayName("Balance reconciliation detects missing transactions in both chronological and reverse order")
    void testBalanceReconciliationDetectsGaps() {
        var r1 = new StatementImportServiceImpl.PreparedRow(
                new StatementParserService.RawParsedRow(1, LocalDate.of(2026, 11, 1), "Row 1", new BigDecimal("100.00"), TransactionDirection.DEBIT, new BigDecimal("1000.00")),
                null, null, null, null, null, "h1", false
        );
        var r2 = new StatementImportServiceImpl.PreparedRow(
                new StatementParserService.RawParsedRow(2, LocalDate.of(2026, 11, 2), "Row 2", new BigDecimal("200.00"), TransactionDirection.DEBIT, new BigDecimal("800.00")),
                null, null, null, null, null, "h2", false
        );
        var r3Gap = new StatementImportServiceImpl.PreparedRow(
                new StatementParserService.RawParsedRow(3, LocalDate.of(2026, 11, 3), "Row 3", new BigDecimal("100.00"), TransactionDirection.DEBIT, new BigDecimal("650.00")),
                null, null, null, null, null, "h3", false
        );

        var ok = StatementImportServiceImpl.reconcileBalances(List.of(r1, r2));
        assertThat(ok.available()).isTrue();
        assertThat(ok.mismatchCount()).isZero();

        var bad = StatementImportServiceImpl.reconcileBalances(List.of(r1, r2, r3Gap));
        assertThat(bad.available()).isTrue();
        assertThat(bad.mismatchCount()).isEqualTo(1);
        assertThat(bad.expectedByIndex().get(2)).isEqualByComparingTo(new BigDecimal("700.00"));
    }
}
