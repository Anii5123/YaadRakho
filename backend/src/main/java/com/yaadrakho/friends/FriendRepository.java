package com.yaadrakho.friends;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FriendRepository extends JpaRepository<FriendEntity, UUID> {
    List<FriendEntity> findAllByOwnerIdOrderByNameAsc(UUID ownerId);
    Optional<FriendEntity> findByIdAndOwnerId(UUID id, UUID ownerId);

    @Query("""
            SELECT f FROM FriendEntity f
            WHERE f.ownerId = :ownerId
              AND (LOWER(f.name) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(f.nickname, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(f.city, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                OR LOWER(COALESCE(f.howMet, '')) LIKE LOWER(CONCAT('%', :q, '%')))
            ORDER BY f.name ASC
            """)
    List<FriendEntity> searchByOwner(@Param("ownerId") UUID ownerId, @Param("q") String q);
}
