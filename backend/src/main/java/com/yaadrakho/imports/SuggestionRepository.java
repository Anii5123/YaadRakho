package com.yaadrakho.imports;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface SuggestionRepository extends JpaRepository<SuggestionEntity, UUID> {
    List<SuggestionEntity> findAllByImportIdOrderByCreatedAtAsc(UUID importId);

    @Query("""
            SELECT s FROM SuggestionEntity s
            JOIN ImportEntity i ON s.importId = i.id
            WHERE s.id = :id AND i.ownerId = :ownerId
            """)
    Optional<SuggestionEntity> findByIdAndOwnerId(@Param("id") UUID id, @Param("ownerId") UUID ownerId);
}
