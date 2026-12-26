package com.yaadrakho.friends;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "memories")
public class MemoryEntity {

    @Id
    private UUID id;

    @Column(name = "friend_id", nullable = false)
    private UUID friendId;

    @Column(nullable = false)
    private String title;

    private String story;

    @Column(name = "happened_on")
    private LocalDate happenedOn;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected MemoryEntity() {}

    public MemoryEntity(UUID id, UUID friendId, String title, String story, LocalDate happenedOn) {
        this.id = id;
        this.friendId = friendId;
        this.title = title;
        this.story = story;
        this.happenedOn = happenedOn;
    }

    public UUID getId() { return id; }
    public UUID getFriendId() { return friendId; }
    public String getTitle() { return title; }
    public String getStory() { return story; }
    public LocalDate getHappenedOn() { return happenedOn; }
    public Instant getCreatedAt() { return createdAt; }

    public void update(String title, String story, LocalDate happenedOn) {
        if (title != null && !title.isBlank()) {
            this.title = title.trim();
        }
        if (story != null) {
            this.story = story;
        }
        this.happenedOn = happenedOn;
    }
}
