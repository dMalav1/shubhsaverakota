package com.shubhsavera.society.repository;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.shubhsavera.society.domain.BookingStatus;
import com.shubhsavera.society.domain.ClubHouseBooking;

public interface ClubHouseBookingRepository extends JpaRepository<ClubHouseBooking, Long> {
    List<ClubHouseBooking> findAllByOrderByBookingDateAsc();
    boolean existsByVillaId(Long villaId);
    boolean existsByBookingDateAndStatusIn(LocalDate bookingDate, Collection<BookingStatus> statuses);
}
