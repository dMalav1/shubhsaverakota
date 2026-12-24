package com.shubhsavera.society.service;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.io.IOException;
import java.io.ByteArrayInputStream;
import java.util.Iterator;
import java.util.List;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.multipart.MultipartFile;

import com.shubhsavera.society.domain.Payment;
import com.shubhsavera.society.domain.Villa;
import com.shubhsavera.society.dto.PaymentDto;
import com.shubhsavera.society.dto.PaymentRequest;
import com.shubhsavera.society.repository.PaymentRepository;
import com.shubhsavera.society.repository.VillaRepository;

@Service
@Transactional
public class PaymentService {
    private static final long MAX_PROOF_SIZE = 5 * 1024 * 1024;
    private final PaymentRepository payments;
    private final VillaRepository villas;

    public PaymentService(PaymentRepository payments, VillaRepository villas) {
        this.payments = payments;
        this.villas = villas;
    }

    @Transactional(readOnly = true)
    public List<PaymentDto> list(String month) {
        List<Payment> records;
        if (month == null || month.isBlank()) {
            records = payments.findAllByOrderByPaidAtDesc();
        } else {
            parseMonth(month);
            records = payments.findByBillingMonthOrderByPaidAtDesc(month);
        }
        return records.stream().map(PaymentService::toDto).toList();
    }

    public PaymentDto create(PaymentRequest data, MultipartFile proof) {
        YearMonth billingMonth = parseMonth(data.billingMonth());
        byte[] proofBytes = validateProof(proof);
        Villa villa = villas.findById(data.villaId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Villa not found."));
        Payment payment = new Payment();
        payment.setVilla(villa);
        payment.setBillingMonth(billingMonth);
        payment.setAmount(data.amount());
        payment.setPaidAt(LocalDateTime.now());
        payment.setProofImage(proofBytes);
        payment.setProofContentType(proof.getContentType());
        return toDto(payments.save(payment));
    }

    public void delete(long id) {
        Payment payment = payments.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found."));
        payments.delete(payment);
    }

    private static YearMonth parseMonth(String value) {
        try {
            return YearMonth.parse(value);
        } catch (DateTimeParseException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "month must use YYYY-MM format.");
        }
    }

    private static byte[] validateProof(MultipartFile proof) {
        if (proof == null || proof.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attach a payment screenshot before recording payment.");
        }
        if (proof.getSize() > MAX_PROOF_SIZE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment screenshot must be 5 MB or smaller.");
        }
        String contentType = proof.getContentType();
        if (!"image/jpeg".equals(contentType) && !"image/png".equals(contentType) && !"application/pdf".equals(contentType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment proof must be a JPG, PNG, or PDF file.");
        }
        try {
            byte[] bytes = proof.getBytes();
            if ("application/pdf".equals(contentType)) {
                try (PDDocument pdf = Loader.loadPDF(bytes)) {
                    if (pdf.isEncrypted() || pdf.getNumberOfPages() < 1 || pdf.getNumberOfPages() > 10) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment proof PDF must contain between 1 and 10 pages and must not be encrypted.");
                    }
                }
                return bytes;
            }
            try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
                Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The attached file is not a valid image.");
                }
                ImageReader reader = readers.next();
                try {
                    reader.setInput(input, true, true);
                    int width = reader.getWidth(0);
                    int height = reader.getHeight(0);
                    if (width <= 0 || height <= 0 || width > 10000 || height > 10000 || (long) width * height > 40000000L) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment screenshot dimensions are too large.");
                    }
                } finally {
                    reader.dispose();
                }
            }
            if (ImageIO.read(new ByteArrayInputStream(bytes)) == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The attached file is not a valid image.");
            }
            return bytes;
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read the payment screenshot.");
        }
    }

    private static PaymentDto toDto(Payment payment) {
        return new PaymentDto(
                payment.getId(),
                payment.getVilla().getId(),
                payment.getBillingMonth(),
                payment.getAmount(),
                payment.getPaidAt(),
                payment.getProofImage() != null && payment.getProofImage().length > 0);
    }
}
