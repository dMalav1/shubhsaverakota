package com.shubhsavera.society.web;

import java.util.List;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.shubhsavera.society.dto.BookingDto;
import com.shubhsavera.society.dto.BookingRequest;
import com.shubhsavera.society.dto.BookingStatusRequest;
import com.shubhsavera.society.service.BookingService;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
    private final BookingService bookings;

    public BookingController(BookingService bookings) {
        this.bookings = bookings;
    }

    @GetMapping
    public List<BookingDto> list() {
        return bookings.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BookingDto create(@Valid @RequestBody BookingRequest request) {
        return bookings.create(request);
    }

    @PatchMapping("/{id}")
    public BookingDto updateStatus(@PathVariable long id, @Valid @RequestBody BookingStatusRequest request) {
        return bookings.updateStatus(id, request);
    }
}
