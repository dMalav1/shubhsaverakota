package com.shubhsavera.society.service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.shubhsavera.society.domain.Villa;
import com.shubhsavera.society.dto.VillaDto;
import com.shubhsavera.society.repository.ClubHouseBookingRepository;
import com.shubhsavera.society.repository.PaymentRepository;
import com.shubhsavera.society.repository.VillaRepository;

@Service
@Transactional
public class VillaService {
    private final VillaRepository villas;
    private final PaymentRepository payments;
    private final ClubHouseBookingRepository bookings;

    public VillaService(
            VillaRepository villas,
            PaymentRepository payments,
            ClubHouseBookingRepository bookings) {
        this.villas = villas;
        this.payments = payments;
        this.bookings = bookings;
    }

    @Transactional(readOnly = true)
    public List<VillaDto> list() {
        return villas.findAll().stream().map(VillaService::toDto).toList();
    }

    public VillaDto create(VillaDto data) {
        if (villas.existsByNumber(data.number())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A villa with this number already exists.");
        }
        return toDto(villas.save(apply(new Villa(), data)));
    }

    public VillaDto update(long id, VillaDto data) {
        Villa villa = getVilla(id);
        villas.findByNumber(data.number()).ifPresent(other -> {
            if (!other.getId().equals(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A villa with this number already exists.");
            }
        });
        return toDto(villas.save(apply(villa, data)));
    }

    public void delete(long id) {
        Villa villa = getVilla(id);
        if (payments.existsByVillaId(id) || bookings.existsByVillaId(id)) {
            throw new ResponseStatusException(
                    HttpStatus.CONFLICT, "Villa has payment or booking history and cannot be deleted.");
        }
        villas.delete(villa);
    }

    public List<VillaDto> importVillas(List<VillaDto> data) {
        Set<String> numbers = new HashSet<>();
        List<VillaDto> saved = new ArrayList<>();
        for (VillaDto item : data) {
            String number = item.number().trim();
            if (!numbers.add(number)) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST, "Import contains duplicate villa number: " + number);
            }
            Villa villa = villas.findByNumber(number).orElseGet(Villa::new);
            saved.add(toDto(villas.save(apply(villa, item))));
        }
        return saved;
    }

    private Villa getVilla(long id) {
        return villas.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Villa not found."));
    }

    private static Villa apply(Villa villa, VillaDto data) {
        villa.setNumber(data.number().trim());
        villa.setOwnerName(data.ownerName().trim());
        villa.setOwnerPhone(data.ownerPhone() == null ? null : data.ownerPhone().trim());
        villa.setUnitType(data.unitType() == null ? null : data.unitType().trim());
        villa.setMonthlyCharge(data.monthlyCharge() == null ? BigDecimal.ZERO : data.monthlyCharge());
        villa.setArrearsMonths(data.arrearsMonths() == null ? 0 : data.arrearsMonths());
        villa.setArrearsAmount(data.arrearsAmount() == null ? BigDecimal.ZERO : data.arrearsAmount());
        villa.setArrearsSource(data.arrearsSource());
        villa.setFiscalYearDues(data.fiscalYearDues());
        villa.setFiscalYearMonths(data.fiscalYearMonths());
        return villa;
    }

    private static VillaDto toDto(Villa villa) {
        return new VillaDto(
                villa.getId(),
                villa.getNumber(),
                villa.getOwnerName(),
                villa.getOwnerPhone(),
                villa.getUnitType(),
                villa.getMonthlyCharge(),
                villa.getArrearsMonths(),
                villa.getArrearsAmount(),
                villa.getArrearsSource(),
                villa.getFiscalYearDues(),
                villa.getFiscalYearMonths());
    }
}
