package com.shubhsavera.society.web;

import java.util.List;
import java.math.BigDecimal;

import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.shubhsavera.society.dto.PaymentDto;
import com.shubhsavera.society.dto.PaymentRequest;
import com.shubhsavera.society.service.PaymentService;
import com.shubhsavera.society.service.PaymentReceiptService;

@RestController
@RequestMapping("/api/payments")
public class PaymentController {
    private final PaymentService payments;
    private final PaymentReceiptService receipts;

    public PaymentController(PaymentService payments, PaymentReceiptService receipts) {
        this.payments = payments;
        this.receipts = receipts;
    }

    @GetMapping
    public List<PaymentDto> list(@RequestParam(required = false) String month) {
        return payments.list(month);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public PaymentDto create(
            @RequestParam long villaId,
            @RequestParam String billingMonth,
            @RequestParam BigDecimal amount,
            @RequestParam MultipartFile proof) {
        return payments.create(new PaymentRequest(villaId, billingMonth, amount), proof);
    }

    @GetMapping(value = "/{id}/receipt.pdf", produces = MediaType.APPLICATION_PDF_VALUE)
    public ResponseEntity<byte[]> receipt(@PathVariable long id) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"society-payment-receipt-" + id + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(receipts.createReceipt(id));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        payments.delete(id);
    }
}
