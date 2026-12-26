package com.yaadrakho.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
public class UserEntity {

    @Id
    private UUID id;

    @Column(name = "google_sub", unique = true)
    private String googleSub;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String timezone = "Asia/Kolkata";

    @Column(name = "vault_salt")
    private String vaultSalt;

    @Column(name = "vault_verifier")
    private String vaultVerifier;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected UserEntity() {}

    public UserEntity(UUID id, String email, String name) {
        this.id = id;
        this.email = email;
        this.name = name;
    }

    public UUID getId() { return id; }
    public String getGoogleSub() { return googleSub; }
    public String getEmail() { return email; }
    public String getName() { return name; }
    public String getTimezone() { return timezone; }
    public String getVaultSalt() { return vaultSalt; }
    public String getVaultVerifier() { return vaultVerifier; }

    public void setVaultMeta(String vaultSalt, String vaultVerifier) {
        this.vaultSalt = vaultSalt;
        this.vaultVerifier = vaultVerifier;
        this.updatedAt = Instant.now();
    }

    public void updateNameIfProvided(String newName) {
        if (newName != null && !newName.isBlank()) {
            this.name = newName.trim();
            this.updatedAt = Instant.now();
        }
    }
}
