package com.yaadrakho.vault;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "vault_items")
public class VaultItemEntity {

    @Id
    private UUID id;

    @Column(name = "friend_id", nullable = false)
    private UUID friendId;

    @Column(nullable = false)
    private String ciphertext;

    @Column(nullable = false)
    private String iv;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    protected VaultItemEntity() {}

    public VaultItemEntity(UUID id, UUID friendId, String ciphertext, String iv) {
        this.id = id;
        this.friendId = friendId;
        this.ciphertext = ciphertext;
        this.iv = iv;
    }

    public UUID getId() { return id; }
    public UUID getFriendId() { return friendId; }
    public String getCiphertext() { return ciphertext; }
    public String getIv() { return iv; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }

    public void update(String ciphertext, String iv) {
        this.ciphertext = ciphertext;
        this.iv = iv;
        this.updatedAt = Instant.now();
    }
}
