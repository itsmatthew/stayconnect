-- Photo reactions, and each circle's classics (docs/specs/reactions-backend.md). Idempotent: safe to re-run.
-- Images are in private storage; `photo_key` says where, and never leaves the server.

create table if not exists classics (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups (id) on delete cascade,
  added_by text not null references users (id) on delete cascade,
  photo_key text not null,
  created_at timestamptz not null default now()
);
create index if not exists classics_group_idx on classics (group_id, created_at desc);

-- On a message or a photo, with either its own image or one of the circle's classics.
create table if not exists reactions (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups (id) on delete cascade,
  user_id text not null references users (id) on delete cascade,
  message_id uuid references messages (id) on delete cascade,
  memory_id uuid references memories (id) on delete cascade,
  target_id uuid generated always as (coalesce(message_id, memory_id)) stored,
  classic_id uuid references classics (id) on delete cascade,
  photo_key text,
  caught boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  check (num_nonnulls(message_id, memory_id) = 1),
  check (num_nonnulls(classic_id, photo_key) = 1),
  -- One each: a new one takes the old one's place.
  unique (user_id, target_id)
);
create index if not exists reactions_message_idx on reactions (message_id);
create index if not exists reactions_memory_idx on reactions (memory_id);
create index if not exists reactions_classic_idx on reactions (classic_id);
create index if not exists reactions_expires_idx on reactions (expires_at);
