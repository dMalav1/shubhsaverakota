package com.shubhsavera.society.dto;

import java.math.BigDecimal;
import java.util.Map;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

public record VillaDto(
        Long id,
        @NotBlank @Size(max = 40) String number,
        @NotBlank @Size(max = 160) String ownerName,
        @Size(max = 40) String ownerPhone,
        @Size(max = 80) String unitType,
        @DecimalMin("0.00") BigDecimal monthlyCharge,
        @PositiveOrZero Integer arrearsMonths,
        @DecimalMin("0.00") BigDecimal arrearsAmount,
        @Size(max = 160) String arrearsSource,
        Map<String, Integer> fiscalYearDues,
        Map<String, String> fiscalYearMonths) {
}
