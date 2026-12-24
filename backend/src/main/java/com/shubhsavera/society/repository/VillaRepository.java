package com.shubhsavera.society.repository;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

import com.shubhsavera.society.domain.Villa;

public interface VillaRepository extends JpaRepository<Villa, Long> {
    Optional<Villa> findByNumber(String number);
    boolean existsByNumber(String number);
}
