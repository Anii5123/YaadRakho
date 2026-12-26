-- Week 5: Reminders & idempotent email deliveries

CREATE TABLE reminders (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    friend_id UUID REFERENCES friends(id) ON DELETE CASCADE,
    note_id UUID REFERENCES notes(id) ON DELETE SET NULL,
    message TEXT NOT NULL,
    due_at TIMESTAMPTZ NOT NULL,
    repeat_rule VARCHAR(32) NOT NULL DEFAULT 'NONE',
    status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX reminders_owner_idx ON reminders (owner_id, due_at ASC);
CREATE INDEX reminders_due_idx ON reminders (status, due_at ASC);

CREATE TABLE deliveries (
    id UUID PRIMARY KEY,
    reminder_id UUID NOT NULL REFERENCES reminders(id) ON DELETE CASCADE,
    occurrence_date DATE NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'SENT',
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT deliveries_unique_occurrence UNIQUE (reminder_id, occurrence_date)
);
