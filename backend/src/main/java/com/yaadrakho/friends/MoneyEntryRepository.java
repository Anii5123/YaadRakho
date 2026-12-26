package com.yaadrakho.friends;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface MoneyEntryRepository extends JpaRepository<MoneyEntryEntity, UUID> {
    List<MoneyEntryEntity> findAllByFriendIdOrderByCreatedAtDesc(UUID friendId);

    @Query("""
            SELECT m FROM MoneyEntryEntity m
            JOIN FriendEntity f ON m.friendId = f.id
            WHERE m.id = :id AND f.ownerId = :ownerId
            """)
    Optional<MoneyEntryEntity> findByIdAndOwnerId(@Param("id") UUID id, @Param("ownerId") UUID ownerId);
}
