package com.shubhsavera.society.web;

import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class AuthController {
    @GetMapping("/api/auth/me")
    public Map<String, String> currentAdministrator(Authentication authentication) {
        return Map.of("username", authentication.getName(), "role", "ADMIN");
    }
}
