package com.yaadrakho.reminders;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.yaadrakho.auth.SecurityConfig;
import com.yaadrakho.friends.FriendRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(ReminderController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties = "app.reminder-job-secret=test-job-secret-123")
class ReminderControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private ReminderRepository reminderRepository;

    @MockitoBean
    private FriendRepository friendRepository;

    @MockitoBean
    private ReminderDispatchService dispatchService;

    @Test
    void remindersRequireAuth() throws Exception {
        mockMvc.perform(get("/api/reminders"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void listRemindersReturnsOwned() throws Exception {
        UUID ownerId = UUID.randomUUID();
        ReminderEntity r = new ReminderEntity(
                UUID.randomUUID(), ownerId, null, null, "Call Neha", Instant.now(), "NONE"
        );
        when(reminderRepository.findAllByOwnerIdOrderByDueAtAsc(ownerId)).thenReturn(List.of(r));

        mockMvc.perform(get("/api/reminders").with(user(ownerId.toString())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].message").value("Call Neha"));
    }

    @Test
    void jobEndpointRejectsMissingOrWrongSecret() throws Exception {
        mockMvc.perform(post("/api/jobs/reminders"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/jobs/reminders").header("X-Job-Secret", "wrong"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void jobEndpointAcceptsValidSecret() throws Exception {
        when(dispatchService.dispatchDueReminders()).thenReturn(2);

        mockMvc.perform(post("/api/jobs/reminders").header("X-Job-Secret", "test-job-secret-123"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.processed").value(2));
    }
}
