package com.yaadrakho.friends;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "money_entries")
public class MoneyEntryEntity {

    @Id
    private UUID id;

    @Column(name = "friend_id", nullable = false)
    private UUID friendId;

    @Column(nullable = false)
    private String direction;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal amount;

    private String note;

    @Column(nullable = false)
    private boolean settled = false;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected MoneyEntryEntity() {}

    public MoneyEntryEntity(UUID id, UUID friendId, String direction, BigDecimal amount, String note) {
        this.id = id;
        this.friendId = friendId;
        this.direction = direction;
        this.amount = amount;
        this.note = note;
    }

    public UUID getId() { return id; }
    public UUID getFriendId() { return friendId; }
    public String getDirection() { return direction; }
    public BigDecimal getAmount() { return amount; }
    public String getNote() { return note; }
    public boolean isSettled() { return settled; }
    public Instant getCreatedAt() { return createdAt; }

    public void update(Boolean settled, String note) {
        if (settled != null) {
            this.settled = settled;
        }
        if (note != null) {
            this.note = note;
        }
    }
}
