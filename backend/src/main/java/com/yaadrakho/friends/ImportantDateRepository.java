package com.yaadrakho.friends;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ImportantDateRepository extends JpaRepository<ImportantDateEntity, UUID> {
    List<ImportantDateEntity> findAllByFriendIdOrderByDateAsc(UUID friendId);

    @Query("""
            SELECT d FROM ImportantDateEntity d
            JOIN FriendEntity f ON d.friendId = f.id
            WHERE d.id = :id AND f.ownerId = :ownerId
            """)
    Optional<ImportantDateEntity> findByIdAndOwnerId(@Param("id") UUID id, @Param("ownerId") UUID ownerId);

    @Query("""
            SELECT d FROM ImportantDateEntity d
            JOIN FriendEntity f ON d.friendId = f.id
            WHERE f.ownerId = :ownerId
              AND LOWER(d.label) LIKE LOWER(CONCAT('%', :q, '%'))
            ORDER BY d.date ASC
            """)
    List<ImportantDateEntity> searchByOwner(@Param("ownerId") UUID ownerId, @Param("q") String q);
}
