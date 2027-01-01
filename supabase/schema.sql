-- Tcash (Daily Expense Tracker) — Supabase Postgres Schema & RLS Policies
-- Paste and run this once in Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.tcash_user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  hide_numbers boolean not null default false,
  custom_expense_categories text[] not null default '{}',
  custom_income_categories text[] not null default '{}',
  seeded boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.tcash_accounts (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  subtitle text,
  type text not null,
  opening_balance numeric not null default 0,
  selected boolean not null default true,
  accent text not null default 'sky',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tcash_transactions (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id text not null,
  to_account_id text,
  type text not null check (type in ('credit', 'debit', 'transfer')),
  amount numeric not null,
  category text not null,
  note text not null default '',
  date timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tcash_budgets (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null,
  limit_amount numeric not null,
  period text not null check (period in ('monthly', 'weekly')),
  accent text not null default 'sky',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tcash_savings_goals (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  target_amount numeric not null,
  saved_amount numeric not null default 0,
  target_date text not null,
  accent text not null default 'mint',
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tcash_debits (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  party text not null,
  direction text not null check (direction in ('i_owe', 'owed_to_me', 'recurring_emi')),
  amount numeric not null,
  paid_amount numeric not null default 0,
  due_date text not null,
  settled boolean not null default false,
  account_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tcash_purchase_items (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  priority text not null check (priority in ('need', 'want')),
  estimated_budget numeric not null default 0,
  in_cart boolean not null default true,
  purchased boolean not null default false,
  actual_spent numeric,
  purchased_at timestamptz,
  account_id text,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tcash_reminders (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  amount numeric,
  due_date text not null,
  frequency text not null check (frequency in ('once', 'monthly', 'weekly')),
  completed boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table if not exists public.tcash_notes (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  content text not null default '',
  pinned boolean not null default false,
  tint text not null default 'lavender',
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Indexes for fast per-user queries
create index if not exists idx_tcash_transactions_user_date on public.tcash_transactions(user_id, date desc);
create index if not exists idx_tcash_debits_user on public.tcash_debits(user_id);
create index if not exists idx_tcash_purchase_user on public.tcash_purchase_items(user_id);

-- Enable Row Level Security (RLS) on every table
alter table public.tcash_user_preferences enable row level security;
alter table public.tcash_accounts enable row level security;
alter table public.tcash_transactions enable row level security;
alter table public.tcash_budgets enable row level security;
alter table public.tcash_savings_goals enable row level security;
alter table public.tcash_debits enable row level security;
alter table public.tcash_purchase_items enable row level security;
alter table public.tcash_reminders enable row level security;
alter table public.tcash_notes enable row level security;

-- Owner-only policies using (select auth.uid()) for optimal Postgres performance
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'tcash_user_preferences',
    'tcash_accounts',
    'tcash_transactions',
    'tcash_budgets',
    'tcash_savings_goals',
    'tcash_debits',
    'tcash_purchase_items',
    'tcash_reminders',
    'tcash_notes'
  ]
  loop
    execute format('drop policy if exists "owner_all_%I" on public.%I', tbl, tbl);
    execute format(
      'create policy "owner_all_%I" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      tbl,
      tbl
    );
  end loop;
end $$;
