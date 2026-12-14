create table users (
  id integer generated always as identity primary key,
  name text not null check (length(name) between 1 and 100),
  created_at timestamptz not null default now()
);

create table categories (
  id integer generated always as identity primary key,
  user_id integer not null references users (id) on delete cascade,
  name text not null check (length(name) between 1 and 50),
  constraint categories_user_name_key unique (user_id, name),
  -- потрібен для складеного FK з expenses
  constraint categories_id_user_key unique (id, user_id)
);

create table expenses (
  id integer generated always as identity primary key,
  user_id integer not null references users (id) on delete cascade,
  category_id integer not null,
  amount integer not null check (amount > 0),
  spent_at date not null,
  note text check (length(note) <= 200),
  idempotency_key text,
  created_at timestamptz not null default now(),
  -- категорія має належати тому ж користувачу, і з витратами її не видалити
  constraint expenses_category_fkey foreign key (category_id, user_id)
    references categories (id, user_id) on delete restrict,
  constraint expenses_idempotency_key unique (user_id, idempotency_key)
);

create index expenses_user_spent_idx on expenses (user_id, spent_at);
