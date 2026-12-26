package com.yaadrakho.auth;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class AuthController {

    private final UserRepository userRepository;
    private final EmailOtpService emailOtpService;

    public AuthController(UserRepository userRepository, EmailOtpService emailOtpService) {
        this.userRepository = userRepository;
        this.emailOtpService = emailOtpService;
    }

    @GetMapping("/health")
    public Map<String, String> health() {
        return Map.of("status", "ok");
    }

    @PostMapping("/auth/otp/request")
    public Map<String, String> requestOtp(@RequestBody OtpRequest request) {
        emailOtpService.requestOtp(request.email());
        return Map.of("message", "OTP sent");
    }

    @PostMapping("/auth/otp/verify")
    public UserResponse verifyOtp(@RequestBody OtpVerifyRequest request, HttpServletRequest httpRequest) {
        UserEntity user = emailOtpService.verifyOtp(request.email(), request.code(), request.name(), httpRequest);
        return toResponse(user);
    }

    @GetMapping("/me")
    public UserResponse me(Authentication authentication) {
        if (authentication == null || !authentication.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        UUID userId;
        try {
            userId = UUID.fromString(authentication.getName());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return toResponse(user);
    }

    private static UserResponse toResponse(UserEntity user) {
        return new UserResponse(user.getId().toString(), user.getEmail(), user.getName(), user.getTimezone());
    }

    public record OtpRequest(String email) {}

    public record OtpVerifyRequest(String email, String code, String name) {}

    public record UserResponse(String id, String email, String name, String timezone) {}
}
