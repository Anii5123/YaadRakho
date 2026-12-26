package com.yaadrakho.imports;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "suggestions")
public class SuggestionEntity {

    @Id
    private UUID id;

    @Column(name = "import_id", nullable = false)
    private UUID importId;

    @Column(nullable = false)
    private String type;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> payload = new HashMap<>();

    @Column(nullable = false)
    private String status = "PENDING";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected SuggestionEntity() {}

    public SuggestionEntity(UUID id, UUID importId, String type, Map<String, Object> payload) {
        this.id = id;
        this.importId = importId;
        this.type = type;
        this.payload = new HashMap<>(payload);
    }

    public UUID getId() { return id; }
    public UUID getImportId() { return importId; }
    public String getType() { return type; }
    public Map<String, Object> getPayload() { return payload; }
    public String getStatus() { return status; }

    public void markApproved() {
        this.status = "APPROVED";
    }

    public void markRejected() {
        this.status = "REJECTED";
    }
}
