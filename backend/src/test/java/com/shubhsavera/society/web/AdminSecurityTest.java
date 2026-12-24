package com.shubhsavera.society.web;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.shubhsavera.society.config.SecurityConfig;

@WebMvcTest({HealthController.class, AuthController.class})
@Import({SecurityConfig.class, ApiExceptionHandler.class})
class AdminSecurityTest {
    private static final String TEST_PASSWORD = UUID.randomUUID().toString();

    @Autowired
    private MockMvc mockMvc;

    @DynamicPropertySource
    static void administratorCredentials(DynamicPropertyRegistry registry) {
        registry.add("APP_ADMIN_USERNAME", () -> "local-admin");
        registry.add("APP_ADMIN_PASSWORD", () -> TEST_PASSWORD);
    }

    @Test
    void healthIsPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    void authMeRequiresAndReportsAdministratorCredentials() throws Exception {
        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/auth/me").with(httpBasic("postgres", "wrong-password")))
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist("WWW-Authenticate"));

        mockMvc.perform(get("/api/auth/me").with(httpBasic("local-admin", TEST_PASSWORD)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("local-admin"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
    }
}
