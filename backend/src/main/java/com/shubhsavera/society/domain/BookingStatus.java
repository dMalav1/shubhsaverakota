package com.shubhsavera.society.domain;

public enum BookingStatus {
    CONFIRMED,
    CANCELLED,
    BOOKED,
    CANCELED;

    public BookingStatus canonical() {
        return switch (this) {
            case BOOKED -> CONFIRMED;
            case CANCELED -> CANCELLED;
            default -> this;
        };
    }

    public boolean isActive() {
        return canonical() == CONFIRMED;
    }
}
