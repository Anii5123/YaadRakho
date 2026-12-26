package com.yaadrakho.imports;

import com.yaadrakho.auth.CurrentUser;
import com.yaadrakho.imports.ImportService.ImportSuggestionsResponse;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ImportController {

    private final ImportService importService;
    private final FriendInsightsService insightsService;

    public ImportController(ImportService importService, FriendInsightsService insightsService) {
        this.importService = importService;
        this.insightsService = insightsService;
    }

    @PostMapping("/imports")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ImportEntity startImport(@RequestBody StartImportRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return importService.startImport(ownerId, req.friendId(), req.source(), req.transcript());
    }

    @GetMapping("/imports/{id}/suggestions")
    public ImportSuggestionsResponse getSuggestions(@PathVariable UUID id, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return importService.getSuggestions(ownerId, id);
    }

    @PatchMapping("/suggestions/{id}")
    public SuggestionEntity reviewSuggestion(
            @PathVariable UUID id,
            @RequestBody ReviewSuggestionRequest req,
            Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return importService.reviewSuggestion(ownerId, id, req.action());
    }

    @PostMapping("/friends/{id}/brief")
    public Map<String, String> meetupBrief(@PathVariable UUID id, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return Map.of("brief", insightsService.generateMeetupBrief(ownerId, id));
    }

    @PostMapping("/friends/{id}/wish-draft")
    public Map<String, List<String>> wishDraft(
            @PathVariable UUID id,
            @RequestBody(required = false) WishDraftRequest req,
            Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        String occasion = req == null ? null : req.occasion();
        return Map.of("drafts", insightsService.generateWishDrafts(ownerId, id, occasion));
    }

    public record StartImportRequest(UUID friendId, String source, String transcript) {}

    public record ReviewSuggestionRequest(String action) {}

    public record WishDraftRequest(String occasion) {}
}
