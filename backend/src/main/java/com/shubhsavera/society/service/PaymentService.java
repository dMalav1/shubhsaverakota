package com.shubhsavera.society.service;

import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.util.List;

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
    private final PaymentRepository payments;
    private final VillaRepository villas;
    private final PaymentProofValidator proofValidator;

    public PaymentService(PaymentRepository payments, VillaRepository villas, PaymentProofValidator proofValidator) {
        this.payments = payments;
        this.villas = villas;
        this.proofValidator = proofValidator;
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
        PaymentProofValidator.ValidatedProof validatedProof = proofValidator.validate(proof);
        Villa villa = villas.findById(data.villaId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Villa not found."));
        Payment payment = new Payment();
        payment.setVilla(villa);
        payment.setBillingMonth(billingMonth);
        payment.setAmount(data.amount());
        payment.setPaidAt(LocalDateTime.now());
        payment.setProofImage(validatedProof.bytes());
        payment.setProofContentType(validatedProof.contentType());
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
