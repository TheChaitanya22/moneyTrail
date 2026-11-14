package com.chaitanya.moneytrail.account;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AccountRequest {

    @NotBlank(message = "Account name cannot be blank")
    @Size(max = 100, message = "Account name must not exceed 100 characters")
    private String name;

    @NotBlank(message = "Bank name cannot be blank")
    @Size(max = 100, message = "Bank name must not exceed 100 characters")
    private String bankName;

    @NotBlank(message = "Last 4 digits are required")
    @Pattern(regexp = "^\\d{4}$", message = "Must be exactly 4 numeric digits")
    private String accountNumberLast4;

    @NotNull(message = "Account type is required")
    private AccountType accountType;

    @Builder.Default
    private String currency = "INR";
}
