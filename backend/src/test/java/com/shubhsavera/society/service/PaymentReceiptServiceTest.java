package com.shubhsavera.society.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import javax.imageio.ImageIO;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.text.PDFTextStripper;
import org.junit.jupiter.api.Test;

import com.shubhsavera.society.domain.Payment;
import com.shubhsavera.society.domain.Villa;
import com.shubhsavera.society.repository.PaymentRepository;

class PaymentReceiptServiceTest {
    @Test
    void createsReceiptWithPaymentDetailsAndSealForImageProof() throws Exception {
        Payment payment = payment("image/png", pngImage());
        PaymentRepository payments = mock(PaymentRepository.class);
        when(payments.findById(41L)).thenReturn(Optional.of(payment));

        byte[] receipt = new PaymentReceiptService(payments).createReceipt(41L);

        try (PDDocument document = Loader.loadPDF(receipt)) {
            assertEquals(1, document.getNumberOfPages());
            String text = new PDFTextStripper().getText(document);
            assertTrue(text.contains("SSS-41"));
            assertTrue(text.contains("A-12"));
            assertTrue(text.contains("Example Villa Owner"));
            assertTrue(text.contains("November 2026"));
            assertTrue(text.contains("SOCIETY"));
            assertTrue(text.contains("PAID"));
            assertTrue(text.contains("SHUBH SAVERA"));
            assertTrue(text.contains("BY VILLA A-12"));
            assertFalse(text.contains("Developed by Dhiren Malav"));
        }
    }

    @Test
    void appendsUploadedPdfProofAfterReceiptPage() throws Exception {
        byte[] proof;
        try (PDDocument source = new PDDocument(); ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            source.addPage(new PDPage());
            source.save(output);
            proof = output.toByteArray();
        }
        Payment payment = payment("application/pdf", proof);
        PaymentRepository payments = mock(PaymentRepository.class);
        when(payments.findById(41L)).thenReturn(Optional.of(payment));

        try (PDDocument document = Loader.loadPDF(new PaymentReceiptService(payments).createReceipt(41L))) {
            assertEquals(2, document.getNumberOfPages());
        }
    }

    private static Payment payment(String proofType, byte[] proof) {
        Villa villa = new Villa();
        villa.setNumber("A-12");
        villa.setOwnerName("Example Villa Owner");
        villa.setOwnerPhone("9000000000");

        Payment payment = new Payment();
        payment.setVilla(villa);
        payment.setBillingMonth(java.time.YearMonth.of(2026, 11));
        payment.setAmount(new BigDecimal("1500.00"));
        payment.setPaidAt(LocalDateTime.of(2026, 11, 25, 10, 30));
        payment.setProofImage(proof);
        payment.setProofContentType(proofType);
        return payment;
    }

    private static byte[] pngImage() throws Exception {
        BufferedImage image = new BufferedImage(12, 12, BufferedImage.TYPE_INT_RGB);
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        ImageIO.write(image, "png", output);
        return output.toByteArray();
    }
}
