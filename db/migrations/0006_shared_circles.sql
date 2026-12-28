-- Shared circles: a group's look, and its chat (docs/specs/group-chat-backend.md, memories-backend.md BE-17). Idempotent: safe to re-run.
-- Both looks are optional: groups made before this have neither, and the app picks defaults.

alter table groups add column if not exists color_id text;
alter table groups add column if not exists logo_style text;

alter table groups drop constraint if exists groups_color_id_check;
alter table groups add constraint groups_color_id_check check (color_id is null or color_id ~ '^[a-z]{1,20}$');

alter table groups drop constraint if exists groups_logo_style_check;
alter table groups add constraint groups_logo_style_check check (logo_style is null or logo_style in ('crest', 'badge', 'varsity'));

-- The id comes from the sender's device, so sending the same message twice stores it once (CHAT-3).
create table if not exists messages (
  id uuid primary key,
  group_id uuid not null references groups (id) on delete cascade,
  sender_id text not null references users (id) on delete cascade,
  text text not null check (length(text) between 1 and 2000 and text ~ '\S'),
  created_at timestamptz not null default now()
);

create index if not exists messages_group_idx on messages (group_id, created_at desc, id desc);
