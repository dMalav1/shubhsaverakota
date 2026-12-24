package com.shubhsavera.society.service;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import javax.imageio.ImageIO;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.shubhsavera.society.domain.ClubHouseBooking;
import com.shubhsavera.society.repository.ClubHouseBookingRepository;

@Service
public class BookingReceiptService {
    private static final DateTimeFormatter DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter BOOKING_DATE_FORMAT =
            DateTimeFormatter.ofPattern("dd MMMM yyyy", Locale.ENGLISH);

    private final ClubHouseBookingRepository bookings;

    public BookingReceiptService(ClubHouseBookingRepository bookings) {
        this.bookings = bookings;
    }

    @Transactional(readOnly = true)
    public byte[] createReceipt(long id) {
        ClubHouseBooking booking = findBooking(id);
        requireProof(booking);
        return createPdf(booking);
    }

    private ClubHouseBooking findBooking(long id) {
        return bookings.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Club House booking not found."));
    }

    private static void requireProof(ClubHouseBooking booking) {
        if (booking.getProofImage() == null || booking.getProofImage().length == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This historical booking has no attached payment proof.");
        }
    }

    private static byte[] createPdf(ClubHouseBooking booking) {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                drawReceipt(content, document, booking);
            }
            if ("application/pdf".equals(booking.getProofContentType())) {
                try (PDDocument proof = Loader.loadPDF(booking.getProofImage())) {
                    new PDFMergerUtility().appendDocument(document, proof);
                }
            }
            document.save(output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Could not generate the Club House receipt PDF.", exception);
        }
    }

    private static void drawReceipt(PDPageContentStream content, PDDocument document,
            ClubHouseBooking booking) throws IOException {
        float pageWidth = PDRectangle.A4.getWidth();
        float left = 48;
        float right = pageWidth - left;

        content.setNonStrokingColor(Color.BLACK);
        content.addRect(0, 705, pageWidth, 137);
        content.fill();
        content.setNonStrokingColor(Color.WHITE);
        text(content, "SHUBH SAVERA SOCIETY", Standard14Fonts.FontName.HELVETICA_BOLD, 18, left, 790);
        text(content, "RAIPURA - KOTA", Standard14Fonts.FontName.HELVETICA, 10, left, 772);
        text(content, "CLUB HOUSE BOOKING RECEIPT", Standard14Fonts.FontName.HELVETICA_BOLD, 13, left, 735);
        text(content, "Receipt No. SSS-CH-" + booking.getId(), Standard14Fonts.FontName.HELVETICA_BOLD, 10, left, 718);

        content.setNonStrokingColor(new Color(245, 245, 245));
        content.addRect(left, 622, right - left, 58);
        content.fill();
        content.setNonStrokingColor(Color.BLACK);
        text(content, "AMOUNT RECEIVED", Standard14Fonts.FontName.HELVETICA_BOLD, 9, left + 14, 658);
        text(content, "INR " + booking.getCharge().toPlainString(), Standard14Fonts.FontName.HELVETICA_BOLD, 22, left + 14, 634);
        text(content, "PAID", Standard14Fonts.FontName.HELVETICA_BOLD, 11, right - 54, 645);

        float y = 588;
        y = detail(content, left, right, y, "VILLA NUMBER", booking.getVilla().getNumber());
        y = detail(content, left, right, y, "VILLA OWNER", booking.getVilla().getOwnerName());
        if (booking.getVilla().getOwnerPhone() != null && !booking.getVilla().getOwnerPhone().isBlank()) {
            y = detail(content, left, right, y, "CONTACT", booking.getVilla().getOwnerPhone());
        }
        y = detail(content, left, right, y, "BOOKING DATE", booking.getBookingDate().format(BOOKING_DATE_FORMAT));
        if (booking.getBookedAt() != null) {
            y = detail(content, left, right, y, "BOOKED ON", booking.getBookedAt().format(DATE_FORMAT));
        }
        y = detail(content, left, right, y, "STATUS", booking.getStatus().name());
        detail(content, left, right, y, "PAYMENT EVIDENCE", "Attached and retained with this receipt");

        float sealX = right - 82;
        float sealY = 338;
        Color sealColor = new Color(31, 112, 65);
        content.setStrokingColor(sealColor);
        content.setNonStrokingColor(sealColor);
        content.setLineWidth(2);
        circle(content, sealX, sealY, 37);
        content.stroke();
        content.setLineWidth(1);
        circle(content, sealX, sealY, 31);
        content.stroke();
        textCentered(content, "SHUBH SAVERA", Standard14Fonts.FontName.HELVETICA_BOLD, 6, sealX, sealY + 10);
        textCentered(content, "PAID", Standard14Fonts.FontName.HELVETICA_BOLD, 12, sealX, sealY - 3);
        textCentered(content, "BY VILLA " + booking.getVilla().getNumber(), Standard14Fonts.FontName.HELVETICA_BOLD, 6, sealX, sealY - 16);

        content.setNonStrokingColor(Color.BLACK);
        content.setStrokingColor(new Color(155, 155, 155));
        content.addRect(left, 206, 300, 112);
        content.stroke();
        text(content, "PAYMENT PROOF", Standard14Fonts.FontName.HELVETICA_BOLD, 8, left + 10, 302);
        if ("application/pdf".equals(booking.getProofContentType())) {
            text(content, "Uploaded PDF proof follows this receipt page.", Standard14Fonts.FontName.HELVETICA, 10, left + 10, 266);
        } else {
            BufferedImage screenshot = ImageIO.read(new ByteArrayInputStream(booking.getProofImage()));
            if (screenshot == null) {
                throw new IOException("Stored payment proof is not a readable image.");
            }
            PDImageXObject image = LosslessFactory.createFromImage(document, screenshot);
            float scale = Math.min(280f / image.getWidth(), 82f / image.getHeight());
            content.drawImage(image, left + 10, 216, image.getWidth() * scale, image.getHeight() * scale);
        }

        text(content, "This receipt confirms that the Club House booking charge was recorded by the society administrator.",
                Standard14Fonts.FontName.HELVETICA, 8, left, 177);
        text(content, "The attached proof is provided as payment evidence; it is not independently bank-verified.",
                Standard14Fonts.FontName.HELVETICA, 8, left, 164);
        content.moveTo(left, 104);
        content.lineTo(left + 180, 104);
        content.stroke();
        text(content, "Authorized society administrator", Standard14Fonts.FontName.HELVETICA, 8, left, 91);
        text(content, "Generated electronically - Shubh Savera Society, Raipura Kota",
                Standard14Fonts.FontName.HELVETICA, 8, left, 49);
    }

    private static float detail(PDPageContentStream content, float left, float right, float y,
            String label, String value) throws IOException {
        content.setStrokingColor(new Color(205, 205, 205));
        content.moveTo(left, y - 10);
        content.lineTo(right, y - 10);
        content.stroke();
        text(content, label, Standard14Fonts.FontName.HELVETICA_BOLD, 8, left, y + 6);
        text(content, value, Standard14Fonts.FontName.HELVETICA, 10, left + 155, y + 5);
        return y - 31;
    }

    private static void text(PDPageContentStream content, String value, Standard14Fonts.FontName fontName,
            float size, float x, float y) throws IOException {
        content.beginText();
        content.setFont(new PDType1Font(fontName), size);
        content.newLineAtOffset(x, y);
        content.showText(printable(value));
        content.endText();
    }

    private static void textCentered(PDPageContentStream content, String value, Standard14Fonts.FontName fontName,
            float size, float centerX, float y) throws IOException {
        PDType1Font font = new PDType1Font(fontName);
        String safeValue = printable(value);
        float x = centerX - font.getStringWidth(safeValue) * size / 2000;
        text(content, safeValue, fontName, size, x, y);
    }

    private static void circle(PDPageContentStream content, float centerX, float centerY, float radius) throws IOException {
        float control = radius * 0.5522848f;
        content.moveTo(centerX + radius, centerY);
        content.curveTo(centerX + radius, centerY + control, centerX + control, centerY + radius, centerX, centerY + radius);
        content.curveTo(centerX - control, centerY + radius, centerX - radius, centerY + control, centerX - radius, centerY);
        content.curveTo(centerX - radius, centerY - control, centerX - control, centerY - radius, centerX, centerY - radius);
        content.curveTo(centerX + control, centerY - radius, centerX + radius, centerY - control, centerX + radius, centerY);
        content.closePath();
    }

    private static String printable(String value) {
        if (value == null || value.isBlank()) return "-";
        return value.replace('\n', ' ').replace('\r', ' ').replaceAll("[^\\x20-\\x7E]", "?");
    }
}
