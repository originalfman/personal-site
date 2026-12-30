-- Leads from the calculator. The public key may insert a lead and do nothing else.
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  email text not null check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company text check (char_length(company) <= 120),
  question text check (char_length(question) <= 1000),
  figures jsonb check (pg_column_size(figures) <= 8192),
  status text not null default 'new' check (status in ('new', 'replied', 'won', 'lost'))
);

alter table public.leads enable row level security;

revoke all on public.leads from anon, authenticated;
grant insert (email, company, question, figures) on public.leads to anon;

create policy "Visitors can submit a lead" on public.leads
  for insert to anon with check (true);
