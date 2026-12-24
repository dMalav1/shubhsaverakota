package com.shubhsavera.society.dto;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record PaymentRequest(
        @NotNull Long villaId,
        @NotBlank @Pattern(regexp = "^\\d{4}-(0[1-9]|1[0-2])$", message = "must use YYYY-MM format") String billingMonth,
        @NotNull @DecimalMin(value = "0.01", message = "must be greater than zero") BigDecimal amount) {
}
