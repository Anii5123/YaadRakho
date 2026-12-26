package com.yaadrakho.reminders;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ReminderRepository extends JpaRepository<ReminderEntity, UUID> {
    List<ReminderEntity> findAllByOwnerIdOrderByDueAtAsc(UUID ownerId);
    Optional<ReminderEntity> findByIdAndOwnerId(UUID id, UUID ownerId);

    @Query(
            value = """
                    SELECT * FROM reminders
                    WHERE status = 'ACTIVE' AND due_at <= :now
                    ORDER BY due_at ASC
                    LIMIT 50
                    FOR UPDATE SKIP LOCKED
                    """,
            nativeQuery = true
    )
    List<ReminderEntity> claimDueReminders(@Param("now") Instant now);
}
