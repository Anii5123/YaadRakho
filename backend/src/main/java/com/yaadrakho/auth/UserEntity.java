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

    @Column(name = "google_sub", nullable = false, unique = true)
    private String googleSub;

    @Column(nullable = false)
    private String email;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false)
    private String timezone = "Asia/Kolkata";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected UserEntity() {}

    public UserEntity(UUID id, String googleSub, String email, String name) {
        this.id = id;
        this.googleSub = googleSub;
        this.email = email;
        this.name = name;
    }

    public UUID getId() { return id; }
    public String getGoogleSub() { return googleSub; }
    public String getEmail() { return email; }
    public String getName() { return name; }
    public String getTimezone() { return timezone; }

    public void updateProfile(String email, String name) {
        this.email = email;
        this.name = name;
        this.updatedAt = Instant.now();
    }
}
