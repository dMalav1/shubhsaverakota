package com.shubhsavera.society.web;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import org.springframework.http.HttpStatus;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.shubhsavera.society.dto.VillaDto;
import com.shubhsavera.society.service.VillaService;

@RestController
@RequestMapping("/api/villas")
@Validated
public class VillaController {
    private final VillaService villas;

    public VillaController(VillaService villas) {
        this.villas = villas;
    }

    @GetMapping
    public List<VillaDto> list() {
        return villas.list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public VillaDto create(@Valid @RequestBody VillaDto request) {
        return villas.create(request);
    }

    @PutMapping("/{id}")
    public VillaDto update(@PathVariable long id, @Valid @RequestBody VillaDto request) {
        return villas.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable long id) {
        villas.delete(id);
    }

    @PostMapping("/import")
    public List<VillaDto> importVillas(@Valid @RequestBody @NotEmpty List<@Valid VillaDto> request) {
        return villas.importVillas(request);
    }
}
