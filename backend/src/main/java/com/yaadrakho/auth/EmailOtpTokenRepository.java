package com.yaadrakho.auth;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EmailOtpTokenRepository extends JpaRepository<EmailOtpTokenEntity, UUID> {
    Optional<EmailOtpTokenEntity> findTopByEmailAndUsedAtIsNullOrderByCreatedAtDesc(String email);
}
