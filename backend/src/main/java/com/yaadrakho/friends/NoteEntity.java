package com.yaadrakho.friends;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "notes")
public class NoteEntity {

    @Id
    private UUID id;

    @Column(name = "friend_id", nullable = false)
    private UUID friendId;

    @Column(nullable = false)
    private String type;

    @Column(nullable = false)
    private String text;

    @Column(nullable = false)
    private boolean done = false;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected NoteEntity() {}

    public NoteEntity(UUID id, UUID friendId, String type, String text) {
        this.id = id;
        this.friendId = friendId;
        this.type = type;
        this.text = text;
    }

    public UUID getId() { return id; }
    public UUID getFriendId() { return friendId; }
    public String getType() { return type; }
    public String getText() { return text; }
    public boolean isDone() { return done; }
    public Instant getCreatedAt() { return createdAt; }

    public void update(String text, Boolean done) {
        if (text != null && !text.isBlank()) {
            this.text = text.trim();
        }
        if (done != null) {
            this.done = done;
        }
    }
}
