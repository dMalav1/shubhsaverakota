package com.shubhsavera.society.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import javax.imageio.ImageIO;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import com.shubhsavera.society.domain.ClubHouseBooking;
import com.shubhsavera.society.domain.Villa;
import com.shubhsavera.society.repository.ClubHouseBookingRepository;

class BookingReceiptServiceTest {
    @Test
    void createsBookingReceiptWithDetailsAndProof() throws Exception {
        ClubHouseBooking booking = booking();
        ClubHouseBookingRepository bookings = mock(ClubHouseBookingRepository.class);
        when(bookings.findById(41L)).thenReturn(Optional.of(booking));

        try (PDDocument document = Loader.loadPDF(new BookingReceiptService(bookings).createReceipt(41L))) {
            assertEquals(1, document.getNumberOfPages());
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("SSS-CH-41"));
            assertTrue(text.contains("A-12"));
            assertTrue(text.contains("INR 1600.00"));
            assertTrue(text.contains("PAYMENT PROOF"));
            assertTrue(text.contains("PAID"));
            assertTrue(text.contains("SHUBH SAVERA"));
            assertTrue(text.contains("BY VILLA A-12"));
            assertFalse(text.contains("Developed by Dhiren Malav"));
        }
    }

    private static ClubHouseBooking booking() throws Exception {
        Villa villa = new Villa();
        villa.setNumber("A-12");
        villa.setOwnerName("Example Villa Owner");
        villa.setOwnerPhone("9000000000");
        ClubHouseBooking booking = new ClubHouseBooking();
        ReflectionTestUtils.setField(booking, "id", 41L);
        booking.setVilla(villa);
        booking.setBookingDate(LocalDate.of(2026, 12, 25));
        booking.setCharge(new BigDecimal("1600.00"));
        booking.setStatus(com.shubhsavera.society.domain.BookingStatus.CONFIRMED);
        booking.setBookedAt(LocalDateTime.of(2026, 11, 25, 10, 30));
        booking.setProofImage(pngImage());
        booking.setProofContentType("image/png");
        return booking;
    }

    private static byte[] pngImage() throws Exception {
        BufferedImage image = new BufferedImage(12, 12, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        return output.toByteArray();
    }
}
