package com.yaadrakho.imports;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.yaadrakho.friends.FriendEntity;
import com.yaadrakho.friends.FriendRepository;
import com.yaadrakho.friends.ImportantDateEntity;
import com.yaadrakho.friends.ImportantDateRepository;
import com.yaadrakho.friends.MemoryEntity;
import com.yaadrakho.friends.MemoryRepository;
import com.yaadrakho.friends.MoneyEntryEntity;
import com.yaadrakho.friends.MoneyEntryRepository;
import com.yaadrakho.friends.NoteEntity;
import com.yaadrakho.friends.NoteRepository;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;

@Service
public class FriendInsightsService {

    private final FriendRepository friendRepository;
    private final NoteRepository noteRepository;
    private final ImportantDateRepository dateRepository;
    private final MoneyEntryRepository moneyRepository;
    private final MemoryRepository memoryRepository;
    private final ObjectMapper objectMapper;
    private final RestClient restClient;
    private final String geminiApiKey;
    private final String geminiModel;

    public FriendInsightsService(
            FriendRepository friendRepository,
            NoteRepository noteRepository,
            ImportantDateRepository dateRepository,
            MoneyEntryRepository moneyRepository,
            MemoryRepository memoryRepository,
            ObjectMapper objectMapper,
            @Value("${app.gemini.api-key:}") String geminiApiKey,
            @Value("${app.gemini.model:gemini-2.5-flash}") String geminiModel) {
        this.friendRepository = friendRepository;
        this.noteRepository = noteRepository;
        this.dateRepository = dateRepository;
        this.moneyRepository = moneyRepository;
        this.memoryRepository = memoryRepository;
        this.objectMapper = objectMapper;
        this.restClient = RestClient.create();
        this.geminiApiKey = geminiApiKey;
        this.geminiModel = geminiModel;
    }

    public String generateMeetupBrief(UUID ownerId, UUID friendId) {
        String context = buildFriendContext(ownerId, friendId);
        String prompt = """
                You are preparing a concise 30-second meet-up brief before the user meets this friend.
                Use bullet points with clear headings:
                - Ask next time (open questions)
                - Follow-ups & promises
                - Likes / Gift ideas
                - Topics to avoid (if any)
                - Unsettled money (if any)
                Keep it crisp, warm, and practical.

                Friend notebook data:
                %s
                """.formatted(context);

        return callGeminiText(prompt);
    }

    public List<String> generateWishDrafts(UUID ownerId, UUID friendId, String occasion) {
        String context = buildFriendContext(ownerId, friendId);
        String safeOccasion = (occasion == null || occasion.isBlank()) ? "Birthday / Catch-up" : occasion.trim();
        String prompt = """
                Write 3 distinct, natural message drafts for the occasion: "%s".
                Make them personal using the friend's nickname, likes, and memories if available:
                1. Short & sweet
                2. Warm & thoughtful
                3. Casual / playful
                Return ONLY valid JSON: { "drafts": ["...", "...", "..."] }

                Friend notebook data:
                %s
                """.formatted(safeOccasion, context);

        String raw = callGeminiJson(prompt);
        try {
            JsonNode root = objectMapper.readTree(raw);
            List<String> drafts = new java.util.ArrayList<>();
            for (JsonNode d : root.path("drafts")) {
                String text = d.asText("").trim();
                if (!text.isBlank()) {
                    drafts.add(text);
                }
            }
            return drafts;
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to parse wish drafts");
        }
    }

    private String buildFriendContext(UUID ownerId, UUID friendId) {
        FriendEntity friend = friendRepository.findByIdAndOwnerId(friendId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Friend not found"));

        List<NoteEntity> notes = noteRepository.findAllByFriendIdOrderByCreatedAtDesc(friendId);
        List<ImportantDateEntity> dates = dateRepository.findAllByFriendIdOrderByDateAsc(friendId);
        List<MoneyEntryEntity> money = moneyRepository.findAllByFriendIdOrderByCreatedAtDesc(friendId);
        List<MemoryEntity> memories = memoryRepository.findAllByFriendIdOrderByHappenedOnDescCreatedAtDesc(friendId);

        String notesText = notes.stream()
                .map(n -> String.format("- [%s%s] %s", n.getType(), n.isDone() ? ", done" : "", n.getText()))
                .collect(Collectors.joining("\n"));
        String datesText = dates.stream()
                .map(d -> String.format("- %s: %s", d.getLabel(), d.getDate()))
                .collect(Collectors.joining("\n"));
        String moneyText = money.stream()
                .filter(m -> !m.isSettled())
                .map(m -> String.format("- %s %s (%s)", m.getDirection(), m.getAmount(), m.getNote() == null ? "" : m.getNote()))
                .collect(Collectors.joining("\n"));
        String memoriesText = memories.stream()
                .limit(5)
                .map(m -> String.format("- %s: %s", m.getTitle(), m.getStory() == null ? "" : m.getStory()))
                .collect(Collectors.joining("\n"));

        return """
                Name: %s (Nickname: %s, City: %s, Met: %s)
                Notes:
                %s
                Important Dates:
                %s
                Unsettled Money:
                %s
                Recent Memories:
                %s
                """.formatted(
                friend.getName(),
                friend.getNickname() == null ? "" : friend.getNickname(),
                friend.getCity() == null ? "" : friend.getCity(),
                friend.getHowMet() == null ? "" : friend.getHowMet(),
                notesText.isEmpty() ? "(none)" : notesText,
                datesText.isEmpty() ? "(none)" : datesText,
                moneyText.isEmpty() ? "(none)" : moneyText,
                memoriesText.isEmpty() ? "(none)" : memoriesText
        );
    }

    private String callGeminiText(String prompt) {
        return callGemini(prompt, "text/plain");
    }

    private String callGeminiJson(String prompt) {
        return callGemini(prompt, "application/json");
    }

    private String callGemini(String prompt, String mimeType) {
        if (geminiApiKey == null || geminiApiKey.isBlank() || geminiApiKey.startsWith("your-")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "GEMINI_API_KEY is not configured");
        }
        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + geminiModel + ":generateContent?key=" + geminiApiKey;

        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "responseMimeType", mimeType,
                        "temperature", 0.4
                )
        );

        try {
            String rawResponse = restClient.post()
                    .uri(url)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JsonNode root = objectMapper.readTree(rawResponse);
            return root.path("candidates").get(0)
                    .path("content").path("parts").get(0)
                    .path("text").asText();
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Gemini request failed: " + e.getMessage());
        }
    }
}
