package com.yaadrakho.friends;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "important_dates")
public class ImportantDateEntity {

    @Id
    private UUID id;

    @Column(name = "friend_id", nullable = false)
    private UUID friendId;

    @Column(nullable = false)
    private String label;

    @Column(nullable = false)
    private LocalDate date;

    @Column(name = "repeats_yearly", nullable = false)
    private boolean repeatsYearly = true;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected ImportantDateEntity() {}

    public ImportantDateEntity(UUID id, UUID friendId, String label, LocalDate date, boolean repeatsYearly) {
        this.id = id;
        this.friendId = friendId;
        this.label = label;
        this.date = date;
        this.repeatsYearly = repeatsYearly;
    }

    public UUID getId() { return id; }
    public UUID getFriendId() { return friendId; }
    public String getLabel() { return label; }
    public LocalDate getDate() { return date; }
    public boolean isRepeatsYearly() { return repeatsYearly; }

    public void update(String label, LocalDate date, boolean repeatsYearly) {
        this.label = label;
        this.date = date;
        this.repeatsYearly = repeatsYearly;
    }
}
