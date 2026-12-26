package com.yaadrakho.friends;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MemoryRepository extends JpaRepository<MemoryEntity, UUID> {
    List<MemoryEntity> findAllByFriendIdOrderByHappenedOnDescCreatedAtDesc(UUID friendId);

    @Query("""
            SELECT m FROM MemoryEntity m
            JOIN FriendEntity f ON m.friendId = f.id
            WHERE m.id = :id AND f.ownerId = :ownerId
            """)
    Optional<MemoryEntity> findByIdAndOwnerId(@Param("id") UUID id, @Param("ownerId") UUID ownerId);

    @Query("""
            SELECT m FROM MemoryEntity m
            JOIN FriendEntity f ON m.friendId = f.id
            WHERE f.ownerId = :ownerId
              AND (LOWER(m.title) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(m.story, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY m.happenedOn DESC NULLS LAST, m.createdAt DESC
            """)
    List<MemoryEntity> searchByOwner(@Param("ownerId") UUID ownerId, @Param("q") String q);
}
