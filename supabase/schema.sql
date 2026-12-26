-- Planet of Combat Sports: run this once in Supabase (SQL Editor > New query > Run).
-- One row per member. "data" holds the member's details, payments, visits and photo.
create table if not exists public.members (
  id text primary key,
  status text not null default 'pending' check (status in ('pending', 'active')),
  data jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row level security on with no policies: the public (anon) key can read or write nothing.
-- Only the site's server functions, using the secret key from Vercel, can reach this table.
alter table public.members enable row level security;

-- Let the site's server functions (secret key) use the table. Newer Supabase projects need this grant.
grant select, insert, update, delete on public.members to service_role;

-- Make the API see the new table right away.
notify pgrst, 'reload schema';
