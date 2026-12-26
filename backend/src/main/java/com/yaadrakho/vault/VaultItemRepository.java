package com.yaadrakho.vault;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VaultItemRepository extends JpaRepository<VaultItemEntity, UUID> {
    List<VaultItemEntity> findAllByFriendIdOrderByCreatedAtDesc(UUID friendId);

    @Query("""
            SELECT v FROM VaultItemEntity v
            JOIN FriendEntity f ON v.friendId = f.id
            WHERE v.id = :id AND f.ownerId = :ownerId
            """)
    Optional<VaultItemEntity> findByIdAndOwnerId(@Param("id") UUID id, @Param("ownerId") UUID ownerId);
}
