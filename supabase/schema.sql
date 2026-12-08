-- Course Cram database (Supabase / Postgres).
-- Run this once: Supabase dashboard -> SQL Editor -> New query -> paste -> Run.
-- The server code that uses these tables is src/lib/server/users.ts.

-- One row per user.
create table if not exists public.accounts (
  username      text primary key,                  -- lowercase, used to look the user up
  display_name  text not null,                     -- the username as typed at sign-up
  password_hash text not null,                     -- "salt:hash" (scrypt), never the password itself
  created_at    timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

-- One row per login. The token is also kept in the browser's cookie.
create table if not exists public.logins (
  token      text primary key,
  username   text not null references public.accounts (username) on delete cascade,
  expires_at timestamptz not null
);

-- Each user's saved data: course maps, study plan edits, Test results, ...
create table if not exists public.saved_items (
  username   text not null references public.accounts (username) on delete cascade,
  key        text not null,                        -- e.g. "attempts:integration-by-parts"
  value      jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (username, key)
);

-- Only our server, which uses the secret key (the service_role), may read or
-- write these tables. New Supabase projects don't open new tables to the API
-- on their own, so the server role is given access here, and nobody else is.
grant select, insert, update, delete on table public.accounts, public.logins, public.saved_items to service_role;

-- Row Level Security with no policies also blocks the public (publishable/anon) key.
alter table public.accounts    enable row level security;
alter table public.logins      enable row level security;
alter table public.saved_items enable row level security;
