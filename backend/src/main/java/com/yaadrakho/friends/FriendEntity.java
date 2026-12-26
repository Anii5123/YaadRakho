package com.yaadrakho.friends;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "friends")
public class FriendEntity {

    @Id
    private UUID id;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(nullable = false)
    private String name;

    private String nickname;
    private String phone;
    private String city;

    @Column(name = "how_met")
    private String howMet;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "custom_fields", nullable = false, columnDefinition = "jsonb")
    private Map<String, String> customFields = new HashMap<>();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected FriendEntity() {}

    public FriendEntity(UUID id, UUID ownerId, String name, String nickname, String phone, String city, String howMet, Map<String, String> customFields) {
        this.id = id;
        this.ownerId = ownerId;
        this.name = name;
        this.nickname = nickname;
        this.phone = phone;
        this.city = city;
        this.howMet = howMet;
        if (customFields != null) {
            this.customFields = new HashMap<>(customFields);
        }
    }

    public UUID getId() { return id; }
    public UUID getOwnerId() { return ownerId; }
    public String getName() { return name; }
    public String getNickname() { return nickname; }
    public String getPhone() { return phone; }
    public String getCity() { return city; }
    public String getHowMet() { return howMet; }
    public Map<String, String> getCustomFields() { return customFields; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void update(String name, String nickname, String phone, String city, String howMet, Map<String, String> customFields) {
        this.name = name;
        this.nickname = nickname;
        this.phone = phone;
        this.city = city;
        this.howMet = howMet;
        this.customFields = customFields != null ? new HashMap<>(customFields) : new HashMap<>();
        this.updatedAt = Instant.now();
    }
}
