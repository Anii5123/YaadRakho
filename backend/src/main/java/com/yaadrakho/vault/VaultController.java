package com.yaadrakho.vault;

import com.yaadrakho.auth.CurrentUser;
import com.yaadrakho.auth.UserEntity;
import com.yaadrakho.auth.UserRepository;
import com.yaadrakho.friends.FriendRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class VaultController {

    private final VaultItemRepository vaultRepository;
    private final FriendRepository friendRepository;
    private final UserRepository userRepository;

    public VaultController(
            VaultItemRepository vaultRepository,
            FriendRepository friendRepository,
            UserRepository userRepository) {
        this.vaultRepository = vaultRepository;
        this.friendRepository = friendRepository;
        this.userRepository = userRepository;
    }

    @GetMapping("/vault/meta")
    public VaultMetaResponse getMeta(Authentication auth) {
        UUID userId = CurrentUser.requireId(auth);
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        return new VaultMetaResponse(
                user.getVaultSalt() != null && user.getVaultVerifier() != null,
                user.getVaultSalt(),
                user.getVaultVerifier()
        );
    }

    @PutMapping("/vault/meta")
    @Transactional
    public VaultMetaResponse setMeta(@RequestBody VaultMetaRequest req, Authentication auth) {
        UUID userId = CurrentUser.requireId(auth);
        if (req.vaultSalt() == null || req.vaultSalt().isBlank()
                || req.vaultVerifier() == null || req.vaultVerifier().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "vaultSalt and vaultVerifier are required");
        }
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        user.setVaultMeta(req.vaultSalt().trim(), req.vaultVerifier().trim());
        userRepository.save(user);
        return new VaultMetaResponse(true, user.getVaultSalt(), user.getVaultVerifier());
    }

    @GetMapping("/friends/{friendId}/vault")
    public List<VaultItemEntity> listVaultItems(@PathVariable UUID friendId, Authentication auth) {
        requireOwnedFriend(friendId, auth);
        return vaultRepository.findAllByFriendIdOrderByCreatedAtDesc(friendId);
    }

    @PostMapping("/friends/{friendId}/vault")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public VaultItemEntity addVaultItem(
            @PathVariable UUID friendId,
            @RequestBody VaultItemRequest req,
            Authentication auth) {
        requireOwnedFriend(friendId, auth);
        validateCipherPayload(req);
        return vaultRepository.save(new VaultItemEntity(
                UUID.randomUUID(), friendId, req.ciphertext().trim(), req.iv().trim()
        ));
    }

    @PutMapping("/vault/{itemId}")
    @Transactional
    public VaultItemEntity updateVaultItem(
            @PathVariable UUID itemId,
            @RequestBody VaultItemRequest req,
            Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        validateCipherPayload(req);
        VaultItemEntity item = vaultRepository.findByIdAndOwnerId(itemId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        item.update(req.ciphertext().trim(), req.iv().trim());
        return vaultRepository.save(item);
    }

    @DeleteMapping("/vault/{itemId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteVaultItem(@PathVariable UUID itemId, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        VaultItemEntity item = vaultRepository.findByIdAndOwnerId(itemId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        vaultRepository.delete(item);
    }

    private void requireOwnedFriend(UUID friendId, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        friendRepository.findByIdAndOwnerId(friendId, ownerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    private static void validateCipherPayload(VaultItemRequest req) {
        if (req.ciphertext() == null || req.ciphertext().isBlank()
                || req.iv() == null || req.iv().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ciphertext and iv are required");
        }
    }

    public record VaultMetaRequest(String vaultSalt, String vaultVerifier) {}

    public record VaultMetaResponse(boolean initialized, String vaultSalt, String vaultVerifier) {}

    public record VaultItemRequest(String ciphertext, String iv) {}
}
