package com.shubhsavera.society.web;

import java.time.LocalDate;
import java.util.List;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.shubhsavera.society.dto.BookingDto;
import com.shubhsavera.society.service.BookingService;
import com.shubhsavera.society.service.BookingReceiptService;

@RestController
@RequestMapping("/api/bookings")
public class BookingController {
    private final BookingService bookings;
    private final BookingReceiptService receipts;

    public BookingController(BookingService bookings, BookingReceiptService receipts) {
        this.bookings = bookings;
        this.receipts = receipts;
    }

    @GetMapping
    public List<BookingDto> list() {
        return bookings.list();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public BookingDto create(
            @RequestParam long villaId,
            @RequestParam LocalDate bookingDate,
            @RequestParam MultipartFile proof) {
        return bookings.create(villaId, bookingDate, proof);
    }

    @PostMapping("/{id}/cancel")
    public BookingDto cancel(@PathVariable long id) {
        return bookings.cancel(id);
    }

    @GetMapping(value = "/{id}/receipt.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> receipt(@PathVariable long id) {
        byte[] receipt = receipts.createReceipt(id);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"society-club-house-booking-receipt-" + id + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(receipt);
    }
}
