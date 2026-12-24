package com.shubhsavera.society.service;

import java.math.BigDecimal;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.shubhsavera.society.domain.BookingStatus;
import com.shubhsavera.society.domain.ClubHouseBooking;
import com.shubhsavera.society.domain.Villa;
import com.shubhsavera.society.dto.BookingDto;
import com.shubhsavera.society.dto.BookingRequest;
import com.shubhsavera.society.dto.BookingStatusRequest;
import com.shubhsavera.society.repository.ClubHouseBookingRepository;
import com.shubhsavera.society.repository.VillaRepository;

@Service
@Transactional
public class BookingService {
    private static final BigDecimal FIXED_CHARGE = new BigDecimal("1500.00");
    private static final List<BookingStatus> ACTIVE_STATUSES = List.of(
            BookingStatus.CONFIRMED, BookingStatus.BOOKED);
    private final ClubHouseBookingRepository bookings;
    private final VillaRepository villas;

    public BookingService(ClubHouseBookingRepository bookings, VillaRepository villas) {
        this.bookings = bookings;
        this.villas = villas;
    }

    @Transactional(readOnly = true)
    public List<BookingDto> list() {
        return bookings.findAllByOrderByBookingDateAsc().stream().map(BookingService::toDto).toList();
    }

    public BookingDto create(BookingRequest data) {
        if (bookings.existsByBookingDateAndStatusIn(data.bookingDate(), ACTIVE_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The Club House is already booked for this date.");
        }
        Villa villa = villas.findById(data.villaId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Villa not found."));
        ClubHouseBooking booking = new ClubHouseBooking();
        booking.setVilla(villa);
        booking.setBookingDate(data.bookingDate());
        booking.setCharge(FIXED_CHARGE);
        booking.setStatus(data.status() == null ? BookingStatus.CONFIRMED : data.status().canonical());
        return toDto(bookings.save(booking));
    }

    public BookingDto updateStatus(long id, BookingStatusRequest data) {
        ClubHouseBooking booking = bookings.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Booking not found."));
        BookingStatus status = data.status().canonical();
        if (status.isActive() && !booking.getStatus().isActive()
                && bookings.existsByBookingDateAndStatusIn(booking.getBookingDate(), ACTIVE_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The Club House is already booked for this date.");
        }
        booking.setStatus(status);
        return toDto(bookings.save(booking));
    }

    private static BookingDto toDto(ClubHouseBooking booking) {
        return new BookingDto(
                booking.getId(),
                booking.getVilla().getId(),
                booking.getBookingDate(),
                booking.getCharge(),
                booking.getStatus());
    }
}
