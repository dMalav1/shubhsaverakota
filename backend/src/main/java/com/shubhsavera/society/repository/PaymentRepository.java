package com.shubhsavera.society.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.shubhsavera.society.domain.Payment;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findAllByOrderByPaidAtDesc();
    List<Payment> findByBillingMonthOrderByPaidAtDesc(String billingMonth);
    boolean existsByVillaId(Long villaId);
}
