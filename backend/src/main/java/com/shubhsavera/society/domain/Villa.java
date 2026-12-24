package com.shubhsavera.society.domain;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "villas", uniqueConstraints = @UniqueConstraint(name = "uk_villas_number", columnNames = "number"))
public class Villa {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 40)
    private String number;

    @Column(nullable = false, length = 160)
    private String ownerName;

    @Column(length = 40)
    private String ownerPhone;

    @Column(length = 80)
    private String unitType;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal monthlyCharge = BigDecimal.ZERO;

    @Column(nullable = false)
    private int arrearsMonths = 0;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal arrearsAmount = BigDecimal.ZERO;

    @Column(length = 160)
    private String arrearsSource;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "fiscal_year_dues", nullable = false, columnDefinition = "jsonb")
    private Map<String, Integer> fiscalYearDues = new LinkedHashMap<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "fiscal_year_months", nullable = false, columnDefinition = "jsonb")
    private Map<String, String> fiscalYearMonths = new LinkedHashMap<>();

    public Villa() {
    }

    public Long getId() { return id; }
    public String getNumber() { return number; }
    public void setNumber(String number) { this.number = number; }
    public String getOwnerName() { return ownerName; }
    public void setOwnerName(String ownerName) { this.ownerName = ownerName; }
    public String getOwnerPhone() { return ownerPhone; }
    public void setOwnerPhone(String ownerPhone) { this.ownerPhone = ownerPhone; }
    public String getUnitType() { return unitType; }
    public void setUnitType(String unitType) { this.unitType = unitType; }
    public BigDecimal getMonthlyCharge() { return monthlyCharge == null ? BigDecimal.ZERO : monthlyCharge; }
    public void setMonthlyCharge(BigDecimal monthlyCharge) { this.monthlyCharge = monthlyCharge; }
    public int getArrearsMonths() { return arrearsMonths; }
    public void setArrearsMonths(int arrearsMonths) { this.arrearsMonths = arrearsMonths; }
    public BigDecimal getArrearsAmount() { return arrearsAmount == null ? BigDecimal.ZERO : arrearsAmount; }
    public void setArrearsAmount(BigDecimal arrearsAmount) { this.arrearsAmount = arrearsAmount; }
    public String getArrearsSource() { return arrearsSource; }
    public void setArrearsSource(String arrearsSource) { this.arrearsSource = arrearsSource; }
    public Map<String, Integer> getFiscalYearDues() {
        return fiscalYearDues == null ? Map.of() : fiscalYearDues;
    }
    public void setFiscalYearDues(Map<String, Integer> fiscalYearDues) {
        this.fiscalYearDues = fiscalYearDues == null ? new LinkedHashMap<>() : new LinkedHashMap<>(fiscalYearDues);
    }
    public Map<String, String> getFiscalYearMonths() {
        return fiscalYearMonths == null ? Map.of() : fiscalYearMonths;
    }
    public void setFiscalYearMonths(Map<String, String> fiscalYearMonths) {
        this.fiscalYearMonths = fiscalYearMonths == null ? new LinkedHashMap<>() : new LinkedHashMap<>(fiscalYearMonths);
    }
}
