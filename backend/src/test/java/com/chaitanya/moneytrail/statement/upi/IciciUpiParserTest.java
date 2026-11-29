package com.chaitanya.moneytrail.statement.upi;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;

class IciciUpiParserTest {

    private IciciUpiParser parser;

    @BeforeEach
    void setUp() {
        parser = new IciciUpiParser();
    }

    @Test
    @DisplayName("Should support ICICI Bank variations")
    void testSupports() {
        assertThat(parser.supports("ICICI Bank")).isTrue();
        assertThat(parser.supports("icici")).isTrue();
        assertThat(parser.supports("ICICI BANK LTD")).isTrue();
        assertThat(parser.supports("Bank of India")).isFalse();
        assertThat(parser.supports(null)).isFalse();
    }

    @Test
    @DisplayName("Parse momo purchase from street vendor (Shyam ras)")
    void testParseShyamRas() {
        String raw = "UPI/Shyam ras/XX8382@ybl/momo/YES BANK L/667272819475/ICI410eff52784b4a669540c732b84dcf70";
        Optional<ParsedUpiInfo> result = parser.parse(raw);

        assertThat(result).isPresent();
        ParsedUpiInfo info = result.get();
        assertThat(info.getPayeeName()).isEqualTo("Shyam ras");
        assertThat(info.getPayeeVpa()).isEqualTo("XX8382@ybl");
        assertThat(info.getUserRemark()).isEqualTo("momo");
        assertThat(info.getBeneficiaryBank()).isEqualTo("YES BANK L");
        assertThat(info.getUpiRefNumber()).isEqualTo("667272819475");
    }

    @Test
    @DisplayName("Parse Blinkit grocery delivery via Razorpay")
    void testParseBlinkit() {
        String raw = "UPI/Blinkit/XX.rzp@hdfcban/Pay via Ra/HDFC BANK/210125828655/UPI33c4afd3b9035c32b6329ba282c2b9b7";
        Optional<ParsedUpiInfo> result = parser.parse(raw);

        assertThat(result).isPresent();
        ParsedUpiInfo info = result.get();
        assertThat(info.getPayeeName()).isEqualTo("Blinkit");
        assertThat(info.getPayeeVpa()).isEqualTo("XX.rzp@hdfcban");
        assertThat(info.getUpiRefNumber()).isEqualTo("210125828655");
    }

    @Test
    @DisplayName("Parse petrol pump payment with note 'petrol'")
    void testParsePetrol() {
        String raw = "UPI/SHREE GODA/XX8217@pty/petrol/YES BANK P/667416929221/ICI1a8521ec29ac454390833d636ce99044";
        Optional<ParsedUpiInfo> result = parser.parse(raw);

        assertThat(result).isPresent();
        ParsedUpiInfo info = result.get();
        assertThat(info.getPayeeName()).isEqualTo("SHREE GODA");
        assertThat(info.getUserRemark()).isEqualTo("petrol");
        assertThat(info.getUpiRefNumber()).isEqualTo("667416929221");
    }

    @Test
    @DisplayName("Parse SWIGGY order with 'NO REMARK' placeholder")
    void testParseSwiggyNoRemark() {
        String raw = "UPI/SWIGGY/XXiggy@icici/NO REMARK/ICICI Bank/175958427507/UPIc28b6da2160c51a5b8a87618339f244d";
        Optional<ParsedUpiInfo> result = parser.parse(raw);

        assertThat(result).isPresent();
        ParsedUpiInfo info = result.get();
        assertThat(info.getPayeeName()).isEqualTo("SWIGGY");
        assertThat(info.getPayeeVpa()).isEqualTo("XXiggy@icici");
        assertThat(info.getUserRemark()).isNull(); // Placeholder "NO REMARK" is cleaned up!
        assertThat(info.getUpiRefNumber()).isEqualTo("175958427507");
    }

    @Test
    @DisplayName("Non-UPI narrations (e.g. CMS Salary) return empty Optional")
    void testNonUpiNarration() {
        String raw = "CMS/ CMS5969498834/PHONON COMMUNICATIONS PVT LTD";
        Optional<ParsedUpiInfo> result = parser.parse(raw);
        assertThat(result).isEmpty();
    }

    @Test
    @DisplayName("Parse UPI narration when user note contains slashes")
    void testNoteWithSlashes() {
        String raw = "UPI/Friend/friend@okicici/lunch/coffee/snack/ICICI Bank/123456789012/ICIabc999";
        Optional<ParsedUpiInfo> result = parser.parse(raw);

        assertThat(result).isPresent();
        ParsedUpiInfo info = result.get();
        assertThat(info.getPayeeName()).isEqualTo("Friend");
        assertThat(info.getPayeeVpa()).isEqualTo("friend@okicici");
        assertThat(info.getUserRemark()).isEqualTo("lunch/coffee/snack");
        assertThat(info.getBeneficiaryBank()).isEqualTo("ICICI Bank");
        assertThat(info.getUpiRefNumber()).isEqualTo("123456789012");
        assertThat(info.getInternalOrderRef()).isEqualTo("ICIabc999");
    }
}
