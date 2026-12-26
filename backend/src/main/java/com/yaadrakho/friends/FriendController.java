package com.yaadrakho.friends;

import com.yaadrakho.auth.CurrentUser;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class FriendController {

    private static final Set<String> NOTE_TYPES = Set.of(
            "ask", "remember", "promise", "avoid", "like", "dislike", "gift"
    );
    private static final Set<String> MONEY_DIRECTIONS = Set.of("LENT", "BORROWED");

    private final FriendRepository friendRepository;
    private final ImportantDateRepository dateRepository;
    private final NoteRepository noteRepository;
    private final MoneyEntryRepository moneyRepository;
    private final MemoryRepository memoryRepository;

    public FriendController(
            FriendRepository friendRepository,
            ImportantDateRepository dateRepository,
            NoteRepository noteRepository,
            MoneyEntryRepository moneyRepository,
            MemoryRepository memoryRepository) {
        this.friendRepository = friendRepository;
        this.dateRepository = dateRepository;
        this.noteRepository = noteRepository;
        this.moneyRepository = moneyRepository;
        this.memoryRepository = memoryRepository;
    }

    @GetMapping("/friends")
    public List<FriendEntity> listFriends(Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return friendRepository.findAllByOwnerIdOrderByNameAsc(ownerId);
    }

    @PostMapping("/friends")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public FriendEntity createFriend(@RequestBody FriendRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        if (req.name() == null || req.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Friend name is required");
        }
        FriendEntity entity = new FriendEntity(
                UUID.randomUUID(),
                ownerId,
                req.name().trim(),
                trimOrNull(req.nickname()),
                trimOrNull(req.phone()),
                trimOrNull(req.city()),
                trimOrNull(req.howMet()),
                req.customFields()
        );
        return friendRepository.save(entity);
    }

    @GetMapping("/friends/{id}")
    public FriendDetailResponse getFriend(@PathVariable UUID id, Authentication auth) {
        FriendEntity friend = requireOwnedFriend(id, auth);
        return new FriendDetailResponse(
                friend,
                dateRepository.findAllByFriendIdOrderByDateAsc(id),
                noteRepository.findAllByFriendIdOrderByCreatedAtDesc(id),
                moneyRepository.findAllByFriendIdOrderByCreatedAtDesc(id),
                memoryRepository.findAllByFriendIdOrderByHappenedOnDescCreatedAtDesc(id)
        );
    }

    @PutMapping("/friends/{id}")
    @Transactional
    public FriendEntity updateFriend(@PathVariable UUID id, @RequestBody FriendRequest req, Authentication auth) {
        FriendEntity friend = requireOwnedFriend(id, auth);
        if (req.name() == null || req.name().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Friend name is required");
        }
        friend.update(
                req.name().trim(),
                trimOrNull(req.nickname()),
                trimOrNull(req.phone()),
                trimOrNull(req.city()),
                trimOrNull(req.howMet()),
                req.customFields()
        );
        return friendRepository.save(friend);
    }

    @DeleteMapping("/friends/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteFriend(@PathVariable UUID id, Authentication auth) {
        FriendEntity friend = requireOwnedFriend(id, auth);
        friendRepository.delete(friend);
    }

    // --- Important Dates ---

    @GetMapping("/friends/{id}/dates")
    public List<ImportantDateEntity> listDates(@PathVariable UUID id, Authentication auth) {
        requireOwnedFriend(id, auth);
        return dateRepository.findAllByFriendIdOrderByDateAsc(id);
    }

    @PostMapping("/friends/{id}/dates")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ImportantDateEntity addDate(@PathVariable UUID id, @RequestBody DateRequest req, Authentication auth) {
        requireOwnedFriend(id, auth);
        if (req.label() == null || req.label().isBlank() || req.date() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Label and date are required");
        }
        boolean repeats = req.repeatsYearly() == null || req.repeatsYearly();
        return dateRepository.save(new ImportantDateEntity(
                UUID.randomUUID(), id, req.label().trim(), req.date(), repeats
        ));
    }

    @PutMapping("/dates/{dateId}")
    @Transactional
    public ImportantDateEntity updateDate(@PathVariable UUID dateId, @RequestBody DateRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        ImportantDateEntity entity = dateRepository.findByIdAndOwnerId(dateId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        if (req.label() == null || req.label().isBlank() || req.date() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Label and date are required");
        }
        entity.update(req.label().trim(), req.date(), req.repeatsYearly() == null || req.repeatsYearly());
        return dateRepository.save(entity);
    }

    @DeleteMapping("/dates/{dateId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteDate(@PathVariable UUID dateId, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        ImportantDateEntity entity = dateRepository.findByIdAndOwnerId(dateId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        dateRepository.delete(entity);
    }

    // --- Notes ---

    @GetMapping("/friends/{id}/notes")
    public List<NoteEntity> listNotes(@PathVariable UUID id, Authentication auth) {
        requireOwnedFriend(id, auth);
        return noteRepository.findAllByFriendIdOrderByCreatedAtDesc(id);
    }

    @PostMapping("/friends/{id}/notes")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public NoteEntity addNote(@PathVariable UUID id, @RequestBody NoteCreateRequest req, Authentication auth) {
        requireOwnedFriend(id, auth);
        String type = req.type() == null ? "" : req.type().trim().toLowerCase();
        if (!NOTE_TYPES.contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid note type");
        }
        if (req.text() == null || req.text().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Note text is required");
        }
        return noteRepository.save(new NoteEntity(UUID.randomUUID(), id, type, req.text().trim()));
    }

    @PatchMapping("/notes/{noteId}")
    @Transactional
    public NoteEntity updateNote(@PathVariable UUID noteId, @RequestBody NotePatchRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        NoteEntity entity = noteRepository.findByIdAndOwnerId(noteId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        entity.update(req.text(), req.done());
        return noteRepository.save(entity);
    }

    @DeleteMapping("/notes/{noteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteNote(@PathVariable UUID noteId, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        NoteEntity entity = noteRepository.findByIdAndOwnerId(noteId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        noteRepository.delete(entity);
    }

    // --- Money ---

    @GetMapping("/friends/{id}/money")
    public List<MoneyEntryEntity> listMoney(@PathVariable UUID id, Authentication auth) {
        requireOwnedFriend(id, auth);
        return moneyRepository.findAllByFriendIdOrderByCreatedAtDesc(id);
    }

    @PostMapping("/friends/{id}/money")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MoneyEntryEntity addMoney(@PathVariable UUID id, @RequestBody MoneyCreateRequest req, Authentication auth) {
        requireOwnedFriend(id, auth);
        String direction = req.direction() == null ? "" : req.direction().trim().toUpperCase();
        if (!MONEY_DIRECTIONS.contains(direction)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Direction must be LENT or BORROWED");
        }
        if (req.amount() == null || req.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Amount must be positive");
        }
        return moneyRepository.save(new MoneyEntryEntity(
                UUID.randomUUID(), id, direction, req.amount(), trimOrNull(req.note())
        ));
    }

    @PatchMapping("/money/{moneyId}")
    @Transactional
    public MoneyEntryEntity updateMoney(@PathVariable UUID moneyId, @RequestBody MoneyPatchRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        MoneyEntryEntity entity = moneyRepository.findByIdAndOwnerId(moneyId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        entity.update(req.settled(), req.note());
        return moneyRepository.save(entity);
    }

    @DeleteMapping("/money/{moneyId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteMoney(@PathVariable UUID moneyId, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        MoneyEntryEntity entity = moneyRepository.findByIdAndOwnerId(moneyId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        moneyRepository.delete(entity);
    }

    // --- Memories ---

    @GetMapping("/friends/{id}/memories")
    public List<MemoryEntity> listMemories(@PathVariable UUID id, Authentication auth) {
        requireOwnedFriend(id, auth);
        return memoryRepository.findAllByFriendIdOrderByHappenedOnDescCreatedAtDesc(id);
    }

    @PostMapping("/friends/{id}/memories")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public MemoryEntity addMemory(@PathVariable UUID id, @RequestBody MemoryRequest req, Authentication auth) {
        requireOwnedFriend(id, auth);
        if (req.title() == null || req.title().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Memory title is required");
        }
        return memoryRepository.save(new MemoryEntity(
                UUID.randomUUID(), id, req.title().trim(), trimOrNull(req.story()), req.happenedOn()
        ));
    }

    @PatchMapping("/memories/{memoryId}")
    @Transactional
    public MemoryEntity updateMemory(@PathVariable UUID memoryId, @RequestBody MemoryRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        MemoryEntity entity = memoryRepository.findByIdAndOwnerId(memoryId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        entity.update(req.title(), req.story(), req.happenedOn());
        return memoryRepository.save(entity);
    }

    @DeleteMapping("/memories/{memoryId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteMemory(@PathVariable UUID memoryId, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        MemoryEntity entity = memoryRepository.findByIdAndOwnerId(memoryId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        memoryRepository.delete(entity);
    }

    // --- Search (excludes encrypted vault items) ---

    @GetMapping("/search")
    public SearchResponse search(@RequestParam(defaultValue = "") String q, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        String trimmed = q.trim();
        if (trimmed.isEmpty()) {
            return new SearchResponse(List.of(), List.of(), List.of(), List.of());
        }
        return new SearchResponse(
                friendRepository.searchByOwner(ownerId, trimmed),
                noteRepository.searchByOwner(ownerId, trimmed),
                dateRepository.searchByOwner(ownerId, trimmed),
                memoryRepository.searchByOwner(ownerId, trimmed)
        );
    }

    private FriendEntity requireOwnedFriend(UUID friendId, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return friendRepository.findByIdAndOwnerId(friendId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private static String trimOrNull(String value) {
        return (value == null || value.isBlank()) ? null : value.trim();
    }

    public record FriendRequest(
            String name,
            String nickname,
            String phone,
            String city,
            String howMet,
            Map<String, String> customFields
    ) {}

    public record FriendDetailResponse(
            FriendEntity friend,
            List<ImportantDateEntity> dates,
            List<NoteEntity> notes,
            List<MoneyEntryEntity> moneyEntries,
            List<MemoryEntity> memories
    ) {}

    public record DateRequest(String label, LocalDate date, Boolean repeatsYearly) {}

    public record NoteCreateRequest(String type, String text) {}

    public record NotePatchRequest(String text, Boolean done) {}

    public record MoneyCreateRequest(String direction, BigDecimal amount, String note) {}

    public record MoneyPatchRequest(Boolean settled, String note) {}

    public record MemoryRequest(String title, String story, LocalDate happenedOn) {}

    public record SearchResponse(
            List<FriendEntity> friends,
            List<NoteEntity> notes,
            List<ImportantDateEntity> dates,
            List<MemoryEntity> memories
    ) {}
}
