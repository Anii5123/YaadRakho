package com.yaadrakho.reminders;

import com.yaadrakho.auth.OtpEmailService;
import com.yaadrakho.auth.UserEntity;
import com.yaadrakho.auth.UserRepository;
import com.yaadrakho.friends.FriendEntity;
import com.yaadrakho.friends.FriendRepository;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReminderDispatchService {

    private static final Logger log = LoggerFactory.getLogger(ReminderDispatchService.class);

    private final ReminderRepository reminderRepository;
    private final DeliveryRepository deliveryRepository;
    private final UserRepository userRepository;
    private final FriendRepository friendRepository;
    private final OtpEmailService emailService;

    public ReminderDispatchService(
            ReminderRepository reminderRepository,
            DeliveryRepository deliveryRepository,
            UserRepository userRepository,
            FriendRepository friendRepository,
            OtpEmailService emailService) {
        this.reminderRepository = reminderRepository;
        this.deliveryRepository = deliveryRepository;
        this.userRepository = userRepository;
        this.friendRepository = friendRepository;
        this.emailService = emailService;
    }

    @Transactional
    public int dispatchDueReminders() {
        Instant now = Instant.now();
        List<ReminderEntity> due = reminderRepository.claimDueReminders(now);
        int sentCount = 0;

        for (ReminderEntity reminder : due) {
            UserEntity owner = userRepository.findById(reminder.getOwnerId()).orElse(null);
            if (owner == null) {
                reminder.markDone();
                reminderRepository.save(reminder);
                continue;
            }

            ZoneId zone = safeZone(owner.getTimezone());
            LocalDate occurrenceDate = ZonedDateTime.ofInstant(reminder.getDueAt(), zone).toLocalDate();

            if (deliveryRepository.existsByReminderIdAndOccurrenceDate(reminder.getId(), occurrenceDate)) {
                advanceOrComplete(reminder, zone);
                continue;
            }

            String friendLabel = reminder.getFriendId() == null
                    ? null
                    : friendRepository.findById(reminder.getFriendId())
                            .map(FriendEntity::getName)
                            .orElse(null);

            String subject = friendLabel != null
                    ? "YaadRakho reminder for " + friendLabel
                    : "YaadRakho reminder";
            String body = (friendLabel != null ? "Friend: " + friendLabel + "\n" : "")
                    + "Reminder: " + reminder.getMessage()
                    + "\n\nOpen YaadRakho to view or update your notebook.";

            String idempotencyKey = reminder.getId() + "-" + occurrenceDate;

            try {
                emailService.sendEmail(owner.getEmail(), subject, body, idempotencyKey);
                deliveryRepository.saveAndFlush(
                        new DeliveryEntity(UUID.randomUUID(), reminder.getId(), occurrenceDate, "SENT")
                );
                advanceOrComplete(reminder, zone);
                sentCount++;
            } catch (Exception ex) {
                log.error("Failed to dispatch reminder {}: {}", reminder.getId(), ex.getMessage());
            }
        }

        return sentCount;
    }

    private void advanceOrComplete(ReminderEntity reminder, ZoneId zone) {
        ZonedDateTime current = ZonedDateTime.ofInstant(reminder.getDueAt(), zone);
        switch (reminder.getRepeatRule()) {
            case "DAILY" -> reminder.advanceTo(current.plusDays(1).toInstant());
            case "WEEKLY" -> reminder.advanceTo(current.plusWeeks(1).toInstant());
            case "MONTHLY" -> reminder.advanceTo(current.plusMonths(1).toInstant());
            case "YEARLY" -> reminder.advanceTo(current.plusYears(1).toInstant());
            default -> reminder.markDone();
        }
        reminderRepository.save(reminder);
    }

    private static ZoneId safeZone(String timezone) {
        try {
            return ZoneId.of(timezone);
        } catch (Exception e) {
            return ZoneId.of("Asia/Kolkata");
        }
    }
}
