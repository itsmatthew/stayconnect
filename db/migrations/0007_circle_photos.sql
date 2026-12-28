-- Photos sent to a circle (docs/specs/circle-photos-backend.md). Idempotent: safe to re-run.
-- The image itself is in private storage; `photo_key` (0002) says where. `sealed`: the sender doesn't see it until someone replies.

alter table memories add column if not exists taken_at timestamptz;
alter table memories add column if not exists file_dated boolean not null default false;
alter table memories add column if not exists sealed boolean not null default true;

create index if not exists memories_group_idx on memories (group_id, created_at desc);
create index if not exists memories_expires_idx on memories (expires_at);
