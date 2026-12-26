package com.yaadrakho.imports;

import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ImportRepository extends JpaRepository<ImportEntity, UUID> {
    Optional<ImportEntity> findByIdAndOwnerId(UUID id, UUID ownerId);
}
