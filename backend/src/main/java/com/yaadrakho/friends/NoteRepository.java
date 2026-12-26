package com.yaadrakho.friends;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NoteRepository extends JpaRepository<NoteEntity, UUID> {
    List<NoteEntity> findAllByFriendIdOrderByCreatedAtDesc(UUID friendId);

    @Query("""
            SELECT n FROM NoteEntity n
            JOIN FriendEntity f ON n.friendId = f.id
            WHERE n.id = :id AND f.ownerId = :ownerId
            """)
    Optional<NoteEntity> findByIdAndOwnerId(@Param("id") UUID id, @Param("ownerId") UUID ownerId);

    @Query("""
            SELECT n FROM NoteEntity n
            JOIN FriendEntity f ON n.friendId = f.id
            WHERE f.ownerId = :ownerId
              AND LOWER(n.text) LIKE LOWER(CONCAT('%', :q, '%'))
            ORDER BY n.createdAt DESC
            """)
    List<NoteEntity> searchByOwner(@Param("ownerId") UUID ownerId, @Param("q") String q);
}
