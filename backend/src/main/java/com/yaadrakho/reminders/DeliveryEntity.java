package com.yaadrakho.reminders;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "deliveries")
public class DeliveryEntity {

    @Id
    private UUID id;

    @Column(name = "reminder_id", nullable = false)
    private UUID reminderId;

    @Column(name = "occurrence_date", nullable = false)
    private LocalDate occurrenceDate;

    @Column(nullable = false)
    private String status = "SENT";

    @Column(name = "sent_at", nullable = false)
    private Instant sentAt = Instant.now();

    protected DeliveryEntity() {}

    public DeliveryEntity(UUID id, UUID reminderId, LocalDate occurrenceDate, String status) {
        this.id = id;
        this.reminderId = reminderId;
        this.occurrenceDate = occurrenceDate;
        this.status = status;
    }

    public UUID getId() { return id; }
    public UUID getReminderId() { return reminderId; }
    public LocalDate getOccurrenceDate() { return occurrenceDate; }
    public String getStatus() { return status; }
    public Instant getSentAt() { return sentAt; }
}
