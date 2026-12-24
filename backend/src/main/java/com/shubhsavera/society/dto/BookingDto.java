package com.shubhsavera.society.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import com.shubhsavera.society.domain.BookingStatus;

public record BookingDto(
        Long id,
        Long villaId,
        LocalDate bookingDate,
        BigDecimal charge,
        BookingStatus status,
        boolean proofAttached,
        LocalDateTime bookedAt) {
}
