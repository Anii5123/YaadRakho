package com.yaadrakho.capture;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.yaadrakho.auth.SecurityConfig;
import com.yaadrakho.capture.CaptureService.CaptureProposal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(CaptureController.class)
@Import(SecurityConfig.class)
class CaptureControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private CaptureService captureService;

    @Test
    void captureRequiresAuth() throws Exception {
        mockMvc.perform(post("/api/capture")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"Neha ka interview Friday ko hai\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void captureReturnsProposal() throws Exception {
        UUID ownerId = UUID.randomUUID();
        UUID friendId = UUID.randomUUID();
        CaptureProposal proposal = new CaptureProposal(
                friendId, "Neha", "remember", "Interview on Friday",
                true, "Wish Neha luck for her interview", Instant.parse("2026-12-30T03:30:00Z"),
                false, null, null
        );
        when(captureService.propose(ownerId, "Neha ka interview Friday ko hai")).thenReturn(proposal);

        mockMvc.perform(post("/api/capture")
                        .with(user(ownerId.toString()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"Neha ka interview Friday ko hai\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.proposedFriendName").value("Neha"))
                .andExpect(jsonPath("$.cleanedText").value("Interview on Friday"))
                .andExpect(jsonPath("$.createReminder").value(true));
    }
}
