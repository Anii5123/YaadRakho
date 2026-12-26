package com.yaadrakho.reminders;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reminders")
public class ReminderEntity {

    @Id
    private UUID id;

    @Column(name = "owner_id", nullable = false)
    private UUID ownerId;

    @Column(name = "friend_id")
    private UUID friendId;

    @Column(name = "note_id")
    private UUID noteId;

    @Column(nullable = false)
    private String message;

    @Column(name = "due_at", nullable = false)
    private Instant dueAt;

    @Column(name = "repeat_rule", nullable = false)
    private String repeatRule = "NONE";

    @Column(nullable = false)
    private String status = "ACTIVE";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected ReminderEntity() {}

    public ReminderEntity(
            UUID id,
            UUID ownerId,
            UUID friendId,
            UUID noteId,
            String message,
            Instant dueAt,
            String repeatRule) {
        this.id = id;
        this.ownerId = ownerId;
        this.friendId = friendId;
        this.noteId = noteId;
        this.message = message;
        this.dueAt = dueAt;
        this.repeatRule = repeatRule;
    }

    public UUID getId() { return id; }
    public UUID getOwnerId() { return ownerId; }
    public UUID getFriendId() { return friendId; }
    public UUID getNoteId() { return noteId; }
    public String getMessage() { return message; }
    public Instant getDueAt() { return dueAt; }
    public String getRepeatRule() { return repeatRule; }
    public String getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }

    public void update(String message, Instant dueAt, String repeatRule, String status) {
        if (message != null && !message.isBlank()) {
            this.message = message.trim();
        }
        if (dueAt != null) {
            this.dueAt = dueAt;
        }
        if (repeatRule != null && !repeatRule.isBlank()) {
            this.repeatRule = repeatRule;
        }
        if (status != null && !status.isBlank()) {
            this.status = status;
        }
    }

    public void advanceTo(Instant nextDueAt) {
        this.dueAt = nextDueAt;
    }

    public void markDone() {
        this.status = "DONE";
    }
}
