package com.shubhsavera.society.dto;

import com.shubhsavera.society.domain.BookingStatus;
import jakarta.validation.constraints.NotNull;

public record BookingStatusRequest(@NotNull BookingStatus status) {
}
