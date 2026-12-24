package com.shubhsavera.society.dto;

import java.time.LocalDate;

import com.shubhsavera.society.domain.BookingStatus;
import jakarta.validation.constraints.NotNull;

public record BookingRequest(
        @NotNull Long villaId,
        @NotNull LocalDate bookingDate,
        BookingStatus status) {
}
