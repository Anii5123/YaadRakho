package com.yaadrakho.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EmailOtpService {

    private static final Pattern EMAIL_PATTERN =
            Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final Duration OTP_TTL = Duration.ofMinutes(10);
    private static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final EmailOtpTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final OtpEmailService emailService;

    public EmailOtpService(
            EmailOtpTokenRepository tokenRepository,
            UserRepository userRepository,
            OtpEmailService emailService) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.emailService = emailService;
    }

    @Transactional
    public void requestOtp(String rawEmail) {
        String email = normalizeAndValidateEmail(rawEmail);
        String code = String.format("%06d", RANDOM.nextInt(1_000_000));
        String codeHash = hashCode(email, code);

        EmailOtpTokenEntity token = new EmailOtpTokenEntity(
                UUID.randomUUID(),
                email,
                codeHash,
                Instant.now().plus(OTP_TTL)
        );
        tokenRepository.save(token);
        emailService.sendOtp(email, code);
    }

    @Transactional
    public UserEntity verifyOtp(String rawEmail, String rawCode, String optionalName, HttpServletRequest request) {
        String email = normalizeAndValidateEmail(rawEmail);
        String code = rawCode == null ? "" : rawCode.trim();
        if (code.length() != 6) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter the 6-digit OTP code");
        }

        EmailOtpTokenEntity token = tokenRepository
                .findTopByEmailAndUsedAtIsNullOrderByCreatedAtDesc(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid or expired OTP"));

        if (token.getExpiresAt().isBefore(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "OTP has expired. Request a new one.");
        }
        if (token.getAttempts() >= MAX_ATTEMPTS) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "Too many failed attempts. Request a new OTP.");
        }

        String expectedHash = hashCode(email, code);
        if (!MessageDigest.isEqual(
                token.getCodeHash().getBytes(StandardCharsets.UTF_8),
                expectedHash.getBytes(StandardCharsets.UTF_8))) {
            token.incrementAttempts();
            tokenRepository.save(token);
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect OTP code");
        }

        token.markUsed();
        tokenRepository.save(token);

        String fallbackName = email.substring(0, email.indexOf('@'));
        UserEntity user = userRepository.findByEmailIgnoreCase(email)
                .map(existing -> {
                    existing.updateNameIfProvided(optionalName);
                    return userRepository.save(existing);
                })
                .orElseGet(() -> {
                    String displayName = (optionalName != null && !optionalName.isBlank())
                            ? optionalName.trim()
                            : fallbackName;
                    return userRepository.save(new UserEntity(UUID.randomUUID(), email, displayName));
                });

        establishSession(user, request);
        return user;
    }

    private static void establishSession(UserEntity user, HttpServletRequest request) {
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                user.getId().toString(),
                null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))
        );
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);

        HttpSession session = request.getSession(true);
        session.setAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY, context);
    }

    private static String normalizeAndValidateEmail(String rawEmail) {
        if (rawEmail == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Email is required");
        }
        String normalized = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (!EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid email address");
        }
        return normalized;
    }

    private static String hashCode(String email, String code) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest((email + ":" + code).getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
