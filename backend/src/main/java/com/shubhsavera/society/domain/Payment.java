package com.shubhsavera.society.domain;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.YearMonth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;

@Entity
@Table(name = "payments", uniqueConstraints = @UniqueConstraint(
        name = "uk_payments_villa_billing_month", columnNames = {"villa_id", "billing_month"}))
public class Payment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "villa_id", nullable = false)
    private Villa villa;

    @Column(name = "billing_month", nullable = false, length = 7)
    private String billingMonth;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false)
    private LocalDateTime paidAt;

    @Column(name = "proof_image", columnDefinition = "bytea")
    private byte[] proofImage;

    @Column(name = "proof_content_type", length = 32)
    private String proofContentType;

    public Payment() {
    }

    public Long getId() { return id; }
    public Villa getVilla() { return villa; }
    public void setVilla(Villa villa) { this.villa = villa; }
    public String getBillingMonth() { return billingMonth; }
    public void setBillingMonth(YearMonth billingMonth) { this.billingMonth = billingMonth.toString(); }
    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }
    public LocalDateTime getPaidAt() { return paidAt; }
    public void setPaidAt(LocalDateTime paidAt) { this.paidAt = paidAt; }
    public byte[] getProofImage() { return proofImage; }
    public void setProofImage(byte[] proofImage) { this.proofImage = proofImage; }
    public String getProofContentType() { return proofContentType; }
    public void setProofContentType(String proofContentType) { this.proofContentType = proofContentType; }
}
