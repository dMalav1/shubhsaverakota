package com.shubhsavera.society.service;

import java.awt.Color;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

import javax.imageio.ImageIO;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.multipdf.PDFMergerUtility;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.shubhsavera.society.domain.Payment;
import com.shubhsavera.society.repository.PaymentRepository;

@Service
public class PaymentReceiptService {
    private static final DateTimeFormatter DATE_FORMAT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a", Locale.ENGLISH);
    private static final DateTimeFormatter MONTH_FORMAT = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH);

    private final PaymentRepository payments;

    public PaymentReceiptService(PaymentRepository payments) {
        this.payments = payments;
    }

    @Transactional(readOnly = true)
    public byte[] createReceipt(long id) {
        Payment payment = payments.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found."));
        if (payment.getProofImage() == null || payment.getProofImage().length == 0) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This historical payment has no attached screenshot.");
        }

        try (PDDocument document = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDPage page = new PDPage(PDRectangle.A4);
            document.addPage(page);
            try (PDPageContentStream content = new PDPageContentStream(document, page)) {
                drawReceipt(content, document, payment, id);
            }
            if ("application/pdf".equals(payment.getProofContentType())) {
                try (PDDocument proof = Loader.loadPDF(payment.getProofImage())) {
                    new PDFMergerUtility().appendDocument(document, proof);
                }
            }
            document.save(output);
            return output.toByteArray();
        } catch (IOException exception) {
            throw new IllegalStateException("Could not generate the payment receipt PDF.", exception);
        }
    }

    private static void drawReceipt(PDPageContentStream content, PDDocument document, Payment payment, long receiptId) throws IOException {
        float pageWidth = PDRectangle.A4.getWidth();
        float left = 48;
        float right = pageWidth - 48;

        content.setNonStrokingColor(Color.BLACK);
        content.addRect(0, 705, pageWidth, 137);
        content.fill();
        content.setNonStrokingColor(Color.WHITE);
        text(content, "SHUBH SAVERA SOCIETY", Standard14Fonts.FontName.HELVETICA_BOLD, 18, left, 790);
        text(content, "RAIPURA - KOTA", Standard14Fonts.FontName.HELVETICA, 10, left, 772);
        text(content, "MAINTENANCE PAYMENT RECEIPT", Standard14Fonts.FontName.HELVETICA_BOLD, 13, left, 735);
        text(content, "Receipt No. SSS-" + receiptId, Standard14Fonts.FontName.HELVETICA_BOLD, 10, left, 718);

        content.setNonStrokingColor(new Color(245, 245, 245));
        content.addRect(left, 622, right - left, 58);
        content.fill();
        content.setNonStrokingColor(Color.BLACK);
        text(content, "AMOUNT RECEIVED", Standard14Fonts.FontName.HELVETICA_BOLD, 9, left + 14, 658);
        text(content, "INR " + payment.getAmount().toPlainString(), Standard14Fonts.FontName.HELVETICA_BOLD, 22, left + 14, 634);
        text(content, "PAID", Standard14Fonts.FontName.HELVETICA_BOLD, 12, right - 54, 645);

        float y = 588;
        y = detail(content, left, right, y, "VILLA NUMBER", payment.getVilla().getNumber());
        y = detail(content, left, right, y, "VILLA OWNER", printable(payment.getVilla().getOwnerName()));
        if (payment.getVilla().getOwnerPhone() != null && !payment.getVilla().getOwnerPhone().isBlank()) {
            y = detail(content, left, right, y, "CONTACT", payment.getVilla().getOwnerPhone());
        }
        y = detail(content, left, right, y, "BILLING PERIOD", YearMonth.parse(payment.getBillingMonth()).format(MONTH_FORMAT));
        y = detail(content, left, right, y, "PAYMENT RECORDED", payment.getPaidAt().format(DATE_FORMAT));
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
        textCentered(content, "PAID", Standard14Fonts.FontName.HELVETICA_BOLD, 13, sealX, sealY - 3);
        textCentered(content, "BY VILLA " + payment.getVilla().getNumber(), Standard14Fonts.FontName.HELVETICA_BOLD, 6, sealX, sealY - 16);

        content.setNonStrokingColor(Color.BLACK);
        content.setStrokingColor(new Color(155, 155, 155));
        content.addRect(left, 206, 300, 112);
        content.stroke();
        text(content, "PAYMENT PROOF", Standard14Fonts.FontName.HELVETICA_BOLD, 8, left + 10, 302);
        BufferedImage screenshot = "application/pdf".equals(payment.getProofContentType())
                ? null : ImageIO.read(new ByteArrayInputStream(payment.getProofImage()));
        if (screenshot != null) {
            PDImageXObject image = LosslessFactory.createFromImage(document, screenshot);
            float scale = Math.min(280f / image.getWidth(), 82f / image.getHeight());
            content.drawImage(image, left + 10, 216, image.getWidth() * scale, image.getHeight() * scale);
        } else if ("application/pdf".equals(payment.getProofContentType())) {
            text(content, "Uploaded PDF proof follows this receipt page.", Standard14Fonts.FontName.HELVETICA, 10, left + 10, 266);
        }

        text(content, "This receipt confirms that the payment was recorded by the society administrator.", Standard14Fonts.FontName.HELVETICA, 8, left, 177);
        text(content, "The attached proof is provided as payment evidence; it is not independently bank-verified.", Standard14Fonts.FontName.HELVETICA, 8, left, 164);
        content.setStrokingColor(new Color(155, 155, 155));
        content.moveTo(left, 104);
        content.lineTo(left + 180, 104);
        content.stroke();
        text(content, "Authorized society administrator", Standard14Fonts.FontName.HELVETICA, 8, left, 91);
        text(content, "Generated electronically - Shubh Savera Society, Raipura Kota", Standard14Fonts.FontName.HELVETICA, 8, left, 49);
    }

    private static float detail(PDPageContentStream content, float left, float right, float y, String label, String value) throws IOException {
        content.setStrokingColor(new Color(205, 205, 205));
        content.moveTo(left, y - 10);
        content.lineTo(right, y - 10);
        content.stroke();
        text(content, label, Standard14Fonts.FontName.HELVETICA_BOLD, 8, left, y + 6);
        text(content, printable(value), Standard14Fonts.FontName.HELVETICA, 10, left + 155, y + 5);
        return y - 31;
    }

    private static void text(PDPageContentStream content, String value, Standard14Fonts.FontName fontName, float size, float x, float y) throws IOException {
        content.beginText();
        content.setFont(new PDType1Font(fontName), size);
        content.newLineAtOffset(x, y);
        content.showText(printable(value));
        content.endText();
    }

    private static void textCentered(PDPageContentStream content, String value, Standard14Fonts.FontName fontName, float size, float centerX, float y) throws IOException {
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
