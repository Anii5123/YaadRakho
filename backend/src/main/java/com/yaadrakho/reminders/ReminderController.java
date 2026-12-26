package com.yaadrakho.reminders;

import com.yaadrakho.auth.CurrentUser;
import com.yaadrakho.friends.FriendRepository;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class ReminderController {

    private static final Set<String> REPEAT_RULES = Set.of("NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY");
    private static final Set<String> STATUSES = Set.of("ACTIVE", "PAUSED", "DONE");

    private final ReminderRepository reminderRepository;
    private final FriendRepository friendRepository;
    private final ReminderDispatchService dispatchService;
    private final String jobSecret;

    public ReminderController(
            ReminderRepository reminderRepository,
            FriendRepository friendRepository,
            ReminderDispatchService dispatchService,
            @Value("${app.reminder-job-secret:}") String jobSecret) {
        this.reminderRepository = reminderRepository;
        this.friendRepository = friendRepository;
        this.dispatchService = dispatchService;
        this.jobSecret = jobSecret;
    }

    @GetMapping("/reminders")
    public List<ReminderEntity> listReminders(Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return reminderRepository.findAllByOwnerIdOrderByDueAtAsc(ownerId);
    }

    @PostMapping("/reminders")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ReminderEntity createReminder(@RequestBody ReminderCreateRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        if (req.message() == null || req.message().isBlank() || req.dueAt() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "message and dueAt are required");
        }
        String repeatRule = req.repeatRule() == null ? "NONE" : req.repeatRule().trim().toUpperCase();
        if (!REPEAT_RULES.contains(repeatRule)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid repeatRule");
        }
        if (req.friendId() != null) {
            friendRepository.findByIdAndOwnerId(req.friendId(), ownerId)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friend not found"));
        }

        return reminderRepository.save(new ReminderEntity(
                UUID.randomUUID(),
                ownerId,
                req.friendId(),
                req.noteId(),
                req.message().trim(),
                req.dueAt(),
                repeatRule
        ));
    }

    @PatchMapping("/reminders/{id}")
    @Transactional
    public ReminderEntity updateReminder(
            @PathVariable UUID id,
            @RequestBody ReminderPatchRequest req,
            Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        ReminderEntity entity = reminderRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));

        String repeatRule = null;
        if (req.repeatRule() != null) {
            repeatRule = req.repeatRule().trim().toUpperCase();
            if (!REPEAT_RULES.contains(repeatRule)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid repeatRule");
            }
        }
        String status = null;
        if (req.status() != null) {
            status = req.status().trim().toUpperCase();
            if (!STATUSES.contains(status)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid status");
            }
        }

        entity.update(req.message(), req.dueAt(), repeatRule, status);
        return reminderRepository.save(entity);
    }

    @DeleteMapping("/reminders/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteReminder(@PathVariable UUID id, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        ReminderEntity entity = reminderRepository.findByIdAndOwnerId(id, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        reminderRepository.delete(entity);
    }

    @PostMapping("/jobs/reminders")
    public Map<String, Integer> runJob(@RequestHeader(value = "X-Job-Secret", required = false) String headerSecret) {
        if (jobSecret == null || jobSecret.isBlank() || headerSecret == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        if (!MessageDigest.isEqual(
                jobSecret.getBytes(StandardCharsets.UTF_8),
                headerSecret.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        int processed = dispatchService.dispatchDueReminders();
        return Map.of("processed", processed);
    }

    public record ReminderCreateRequest(
            UUID friendId,
            UUID noteId,
            String message,
            Instant dueAt,
            String repeatRule
    ) {}

    public record ReminderPatchRequest(
            String message,
            Instant dueAt,
            String repeatRule,
            String status
    ) {}
}
