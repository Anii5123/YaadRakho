-- R1 Core Friend Notebook & Secrets Vault schema

CREATE TABLE friends (
    id UUID PRIMARY KEY,
    owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    linked_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    name VARCHAR(160) NOT NULL,
    nickname VARCHAR(120),
    phone VARCHAR(40),
    city VARCHAR(120),
    how_met TEXT,
    custom_fields JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX friends_owner_idx ON friends (owner_id, name);

CREATE TABLE important_dates (
    id UUID PRIMARY KEY,
    friend_id UUID NOT NULL REFERENCES friends(id) ON DELETE CASCADE,
    label VARCHAR(120) NOT NULL,
    date DATE NOT NULL,
    repeats_yearly BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX important_dates_friend_idx ON important_dates (friend_id, date);

CREATE TABLE notes (
    id UUID PRIMARY KEY,
    friend_id UUID NOT NULL REFERENCES friends(id) ON DELETE CASCADE,
    type VARCHAR(32) NOT NULL,
    text TEXT NOT NULL,
    done BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX notes_friend_idx ON notes (friend_id, created_at DESC);

CREATE TABLE money_entries (
    id UUID PRIMARY KEY,
    friend_id UUID NOT NULL REFERENCES friends(id) ON DELETE CASCADE,
    direction VARCHAR(16) NOT NULL,
    amount NUMERIC(12, 2) NOT NULL,
    note TEXT,
    settled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX money_entries_friend_idx ON money_entries (friend_id, created_at DESC);

CREATE TABLE memories (
    id UUID PRIMARY KEY,
    friend_id UUID NOT NULL REFERENCES friends(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    story TEXT,
    happened_on DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX memories_friend_idx ON memories (friend_id, happened_on DESC NULLS LAST);

CREATE TABLE vault_items (
    id UUID PRIMARY KEY,
    friend_id UUID NOT NULL REFERENCES friends(id) ON DELETE CASCADE,
    ciphertext TEXT NOT NULL,
    iv VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX vault_items_friend_idx ON vault_items (friend_id, created_at DESC);
