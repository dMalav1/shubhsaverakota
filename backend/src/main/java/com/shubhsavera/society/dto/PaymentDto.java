package com.shubhsavera.society.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record PaymentDto(Long id, Long villaId, String billingMonth, BigDecimal amount, LocalDateTime paidAt, boolean proofAttached) {
}
