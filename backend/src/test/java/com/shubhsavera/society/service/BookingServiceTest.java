package com.shubhsavera.society.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Optional;

import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.shubhsavera.society.domain.BookingStatus;
import com.shubhsavera.society.domain.ClubHouseBooking;
import com.shubhsavera.society.domain.Villa;
import com.shubhsavera.society.repository.ClubHouseBookingRepository;
import com.shubhsavera.society.repository.VillaRepository;

class BookingServiceTest {
    @Test
    void cancelsBookingWithoutDeletingItsRecord() {
        ClubHouseBooking booking = new ClubHouseBooking();
        ReflectionTestUtils.setField(booking, "id", 41L);
        Villa villa = new Villa();
        villa.setNumber("A-12");
        booking.setVilla(villa);
        booking.setBookingDate(LocalDate.of(2026, 12, 25));
        booking.setCharge(new BigDecimal("1600.00"));
        booking.setStatus(BookingStatus.CONFIRMED);
        ClubHouseBookingRepository bookings = mock(ClubHouseBookingRepository.class);
        when(bookings.findById(41L)).thenReturn(Optional.of(booking));
        when(bookings.save(booking)).thenReturn(booking);
        BookingService service = new BookingService(
                bookings, mock(VillaRepository.class), new PaymentProofValidator());

        var cancelled = service.cancel(41L);
        assertEquals(41L, cancelled.id());
        assertEquals(BookingStatus.CANCELLED, cancelled.status());
        verify(bookings).save(booking);
    }
}
