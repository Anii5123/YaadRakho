package com.yaadrakho.reminders;

import java.time.LocalDate;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DeliveryRepository extends JpaRepository<DeliveryEntity, UUID> {
    boolean existsByReminderIdAndOccurrenceDate(UUID reminderId, LocalDate occurrenceDate);
}
