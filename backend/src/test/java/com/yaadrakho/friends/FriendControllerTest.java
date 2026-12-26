package com.yaadrakho.friends;

import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.yaadrakho.auth.SecurityConfig;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(FriendController.class)
@Import(SecurityConfig.class)
class FriendControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private FriendRepository friendRepository;

    @MockitoBean
    private ImportantDateRepository dateRepository;

    @MockitoBean
    private NoteRepository noteRepository;

    @MockitoBean
    private MoneyEntryRepository moneyRepository;

    @MockitoBean
    private MemoryRepository memoryRepository;

    @Test
    void friendsRequireAuthentication() throws Exception {
        mockMvc.perform(get("/api/friends"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void userCannotReadAnotherUsersFriend() throws Exception {
        UUID userB = UUID.randomUUID();
        UUID friendOfUserA = UUID.randomUUID();
        when(friendRepository.findByIdAndOwnerId(friendOfUserA, userB)).thenReturn(Optional.empty());

        mockMvc.perform(get("/api/friends/" + friendOfUserA).with(user(userB.toString())))
                .andExpect(status().isNotFound());
    }

    @Test
    void listFriendsReturnsOwnedFriends() throws Exception {
        UUID ownerId = UUID.randomUUID();
        FriendEntity friend = new FriendEntity(
                UUID.randomUUID(), ownerId, "Neha", "Neh", null, "Pune", "College", null
        );
        when(friendRepository.findAllByOwnerIdOrderByNameAsc(ownerId)).thenReturn(List.of(friend));

        mockMvc.perform(get("/api/friends").with(user(ownerId.toString())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("Neha"))
                .andExpect(jsonPath("$[0].city").value("Pune"));
    }

    @Test
    void rejectInvalidNoteType() throws Exception {
        UUID ownerId = UUID.randomUUID();
        UUID friendId = UUID.randomUUID();
        FriendEntity friend = new FriendEntity(friendId, ownerId, "Neha", null, null, null, null, null);
        when(friendRepository.findByIdAndOwnerId(friendId, ownerId)).thenReturn(Optional.of(friend));

        mockMvc.perform(post("/api/friends/" + friendId + "/notes")
                        .with(user(ownerId.toString()))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"type\":\"invalid\",\"text\":\"Hello\"}"))
                .andExpect(status().isBadRequest());
    }
}
