package com.yaadrakho.imports;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.yaadrakho.auth.SecurityConfig;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ImportController.class)
@Import(SecurityConfig.class)
class ImportControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ImportService importService;

    @MockitoBean
    private FriendInsightsService insightsService;

    @Test
    void importsRequireAuth() throws Exception {
        mockMvc.perform(post("/api/imports")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"friendId\":\"" + UUID.randomUUID() + "\",\"transcript\":\"hi\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void startImportReturnsAccepted() throws Exception {
        UUID ownerId = UUID.randomUUID();
        UUID friendId = UUID.randomUUID();
        ImportEntity job = new ImportEntity(UUID.randomUUID(), ownerId, friendId, "WHATSAPP_TXT");
        when(importService.startImport(ownerId, friendId, "WHATSAPP_TXT", "12/10/2026 - Neha: love filter coffee"))
                .thenReturn(job);

        mockMvc.perform(post("/api/imports")
                        .with(user(ownerId.toString()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"friendId\":\"" + friendId + "\",\"source\":\"WHATSAPP_TXT\",\"transcript\":\"12/10/2026 - Neha: love filter coffee\"}"))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void meetupBriefReturnsBrief() throws Exception {
        UUID ownerId = UUID.randomUUID();
        UUID friendId = UUID.randomUUID();
        when(insightsService.generateMeetupBrief(ownerId, friendId)).thenReturn("- Ask about her interview");

        mockMvc.perform(post("/api/friends/" + friendId + "/brief")
                        .with(user(ownerId.toString())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.brief").value("- Ask about her interview"));
    }
}
