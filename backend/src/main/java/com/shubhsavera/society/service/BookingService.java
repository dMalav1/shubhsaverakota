package com.shubhsavera.society.service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import com.shubhsavera.society.domain.BookingStatus;
import com.shubhsavera.society.domain.ClubHouseBooking;
import com.shubhsavera.society.domain.Villa;
import com.shubhsavera.society.dto.BookingDto;
import com.shubhsavera.society.repository.ClubHouseBookingRepository;
import com.shubhsavera.society.repository.VillaRepository;

@Service
@Transactional
public class BookingService {
    private static final BigDecimal FIXED_CHARGE = new BigDecimal("1600.00");
    private static final List<BookingStatus> ACTIVE_STATUSES = List.of(
            BookingStatus.CONFIRMED, BookingStatus.BOOKED);
    private final ClubHouseBookingRepository bookings;
    private final VillaRepository villas;
    private final PaymentProofValidator proofValidator;

    public BookingService(ClubHouseBookingRepository bookings, VillaRepository villas, PaymentProofValidator proofValidator) {
        this.bookings = bookings;
        this.villas = villas;
        this.proofValidator = proofValidator;
    }

    @Transactional(readOnly = true)
    public List<BookingDto> list() {
        return bookings.findAllByOrderByBookingDateAsc().stream().map(BookingService::toDto).toList();
    }

    public BookingDto create(long villaId, LocalDate bookingDate, MultipartFile proof) {
        PaymentProofValidator.ValidatedProof validatedProof = proofValidator.validate(proof);
        if (bookings.existsByBookingDateAndStatusIn(bookingDate, ACTIVE_STATUSES)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The Club House is already booked for this date.");
        }
        Villa villa = villas.findById(villaId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Villa not found."));
        ClubHouseBooking booking = new ClubHouseBooking();
        booking.setVilla(villa);
        booking.setBookingDate(bookingDate);
        booking.setCharge(FIXED_CHARGE);
        booking.setStatus(BookingStatus.CONFIRMED);
        booking.setBookedAt(LocalDateTime.now());
        booking.setProofImage(validatedProof.bytes());
        booking.setProofContentType(validatedProof.contentType());
        return toDto(bookings.save(booking));
    }

    public BookingDto cancel(long id) {
        ClubHouseBooking booking = bookings.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Club House booking not found."));
        if (!Objects.equals(booking.getStatus(), BookingStatus.CONFIRMED)
                && !Objects.equals(booking.getStatus(), BookingStatus.BOOKED)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This Club House booking is already cancelled.");
        }
        booking.setStatus(BookingStatus.CANCELLED);
        return toDto(bookings.save(booking));
    }

    private static BookingDto toDto(ClubHouseBooking booking) {
        return new BookingDto(
                booking.getId(),
                booking.getVilla().getId(),
                booking.getBookingDate(),
                booking.getCharge(),
                booking.getStatus(),
                booking.getProofImage() != null && booking.getProofImage().length > 0,
                booking.getBookedAt());
    }
}
