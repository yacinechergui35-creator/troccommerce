-- TrocCommerce : schéma initial
-- À exécuter dans Supabase > SQL Editor (ou `supabase db push`).

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────
-- Commerces (1 par compte utilisateur)
-- ─────────────────────────────────────────────
create table if not exists public.businesses (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  emoji text not null default '🏪',
  kind text not null default 'Commerce',
  created_at timestamptz not null default now()
);

-- ─────────────────────────────────────────────
-- Produits
-- ─────────────────────────────────────────────
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  emoji text not null default '📦',
  name text not null check (char_length(name) between 1 and 80),
  category text not null check (category in ('Décoration','Fournitures','Boissons','Emballage','Alimentaire')),
  quantity integer not null default 0 check (quantity >= 0),
  unit text not null default 'unités',
  description text not null default '',
  received_in_exchange boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists products_business_idx on public.products (business_id);

-- ─────────────────────────────────────────────
-- Échanges
-- ─────────────────────────────────────────────
create table if not exists public.exchanges (
  id uuid primary key default gen_random_uuid(),
  proposer_id uuid not null references public.businesses (id) on delete cascade,
  receiver_id uuid not null references public.businesses (id) on delete cascade,
  offered_product_id uuid references public.products (id) on delete set null,
  offered_qty integer not null check (offered_qty > 0),
  requested_product_id uuid references public.products (id) on delete set null,
  requested_qty integer not null check (requested_qty > 0),
  -- copies figées pour l'historique (le produit peut être supprimé ensuite)
  offered_name text not null,
  offered_emoji text not null,
  offered_unit text not null,
  requested_name text not null,
  requested_emoji text not null,
  requested_unit text not null,
  message text not null default '',
  status text not null default 'pending' check (status in ('pending','accepted','refused','cancelled')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  check (proposer_id <> receiver_id)
);
create index if not exists exchanges_proposer_idx on public.exchanges (proposer_id);
create index if not exists exchanges_receiver_idx on public.exchanges (receiver_id);

-- ─────────────────────────────────────────────
-- Messages (chat entre commerces)
-- ─────────────────────────────────────────────
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.businesses (id) on delete cascade,
  recipient_id uuid not null references public.businesses (id) on delete cascade,
  exchange_id uuid references public.exchanges (id) on delete set null,
  body text not null check (char_length(body) between 1 and 2000),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create index if not exists messages_pair_idx on public.messages (sender_id, recipient_id, created_at);
create index if not exists messages_recipient_idx on public.messages (recipient_id, created_at);

-- ─────────────────────────────────────────────
-- Création automatique du commerce à l'inscription
-- ─────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.businesses (id, name, emoji, kind)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'business_name', ''), split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data ->> 'emoji', ''), '🏪'),
    coalesce(nullif(new.raw_user_meta_data ->> 'kind', ''), 'Commerce')
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────
-- Sécurité (RLS)
-- ─────────────────────────────────────────────
alter table public.businesses enable row level security;
alter table public.products enable row level security;
alter table public.exchanges enable row level security;
alter table public.messages enable row level security;

drop policy if exists "businesses_read" on public.businesses;
create policy "businesses_read" on public.businesses for select to authenticated using (true);
drop policy if exists "businesses_update_own" on public.businesses;
create policy "businesses_update_own" on public.businesses for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "products_read" on public.products;
create policy "products_read" on public.products for select to authenticated using (true);
drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products for insert to authenticated
  with check (business_id = auth.uid());
drop policy if exists "products_update_own" on public.products;
create policy "products_update_own" on public.products for update to authenticated
  using (business_id = auth.uid()) with check (business_id = auth.uid());
drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products for delete to authenticated
  using (business_id = auth.uid());

-- Les échanges se lisent par les deux parties ; toute écriture passe par les fonctions ci-dessous.
drop policy if exists "exchanges_read_parties" on public.exchanges;
create policy "exchanges_read_parties" on public.exchanges for select to authenticated
  using (auth.uid() in (proposer_id, receiver_id));

drop policy if exists "messages_read_parties" on public.messages;
create policy "messages_read_parties" on public.messages for select to authenticated
  using (auth.uid() in (sender_id, recipient_id));
drop policy if exists "messages_insert_own" on public.messages;
create policy "messages_insert_own" on public.messages for insert to authenticated
  with check (sender_id = auth.uid());
drop policy if exists "messages_mark_read" on public.messages;
create policy "messages_mark_read" on public.messages for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());

-- ─────────────────────────────────────────────
-- Fonctions métier (atomiques)
-- ─────────────────────────────────────────────

-- Proposer un échange : je donne `p_offered_qty` de mon produit contre `p_requested_qty` du leur.
create or replace function public.propose_exchange(
  p_requested_product_id uuid,
  p_requested_qty integer,
  p_offered_product_id uuid,
  p_offered_qty integer,
  p_message text default ''
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  req public.products;
  off public.products;
  new_id uuid;
begin
  if me is null then raise exception 'Non connecté'; end if;
  select * into req from public.products where id = p_requested_product_id;
  select * into off from public.products where id = p_offered_product_id;
  if req.id is null or off.id is null then raise exception 'Produit introuvable'; end if;
  if off.business_id <> me then raise exception 'Vous ne pouvez proposer que vos propres produits'; end if;
  if req.business_id = me then raise exception 'Choisissez un produit d''un autre commerce'; end if;
  if p_offered_qty <= 0 or p_requested_qty <= 0 then raise exception 'Quantités invalides'; end if;
  if p_offered_qty > off.quantity then raise exception 'Stock insuffisant pour %', off.name; end if;
  if p_requested_qty > req.quantity then raise exception 'Ils n''ont que % %', req.quantity, req.unit; end if;

  insert into public.exchanges (
    proposer_id, receiver_id,
    offered_product_id, offered_qty, offered_name, offered_emoji, offered_unit,
    requested_product_id, requested_qty, requested_name, requested_emoji, requested_unit,
    message
  ) values (
    me, req.business_id,
    off.id, p_offered_qty, off.name, off.emoji, off.unit,
    req.id, p_requested_qty, req.name, req.emoji, req.unit,
    coalesce(left(p_message, 500), '')
  ) returning id into new_id;
  return new_id;
end $$;

-- Ajoute une quantité au stock d'un commerce (fusion par nom + unité).
create or replace function public._credit_stock(
  p_business uuid, p_src public.products, p_name text, p_emoji text, p_unit text, p_qty integer
) returns void
language plpgsql security definer set search_path = public as $$
declare
  existing uuid;
begin
  select id into existing from public.products
   where business_id = p_business and lower(name) = lower(p_name) and unit = p_unit
   limit 1;
  if existing is not null then
    update public.products set quantity = quantity + p_qty where id = existing;
  else
    insert into public.products (business_id, emoji, name, category, quantity, unit, description, received_in_exchange)
    values (p_business, p_emoji, p_name, coalesce(p_src.category, 'Fournitures'), p_qty, p_unit,
            coalesce(p_src.description, ''), true);
  end if;
end $$;

-- Accepter : réservé au destinataire. Met à jour les deux stocks en une transaction.
create or replace function public.accept_exchange(p_exchange_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  ex public.exchanges;
  off public.products;
  req public.products;
begin
  select * into ex from public.exchanges where id = p_exchange_id for update;
  if ex.id is null then raise exception 'Échange introuvable'; end if;
  if ex.receiver_id <> me then raise exception 'Seul le destinataire peut accepter'; end if;
  if ex.status <> 'pending' then raise exception 'Cet échange n''est plus en attente'; end if;

  select * into off from public.products where id = ex.offered_product_id for update;
  select * into req from public.products where id = ex.requested_product_id for update;
  if off.id is null or req.id is null then raise exception 'Un des produits n''existe plus'; end if;
  if off.quantity < ex.offered_qty then raise exception 'Le proposeur n''a plus assez de %', off.name; end if;
  if req.quantity < ex.requested_qty then raise exception 'Stock insuffisant de %', req.name; end if;

  update public.products set quantity = quantity - ex.offered_qty where id = off.id;
  update public.products set quantity = quantity - ex.requested_qty where id = req.id;

  perform public._credit_stock(ex.receiver_id, off, ex.offered_name, ex.offered_emoji, ex.offered_unit, ex.offered_qty);
  perform public._credit_stock(ex.proposer_id, req, ex.requested_name, ex.requested_emoji, ex.requested_unit, ex.requested_qty);

  update public.exchanges set status = 'accepted', decided_at = now() where id = ex.id;
end $$;

create or replace function public.refuse_exchange(p_exchange_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.exchanges set status = 'refused', decided_at = now()
   where id = p_exchange_id and receiver_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Impossible de refuser cet échange'; end if;
end $$;

create or replace function public.cancel_exchange(p_exchange_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.exchanges set status = 'cancelled', decided_at = now()
   where id = p_exchange_id and proposer_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Impossible d''annuler cet échange'; end if;
end $$;

revoke all on function public._credit_stock(uuid, public.products, text, text, text, integer) from public, anon, authenticated;
grant execute on function public.propose_exchange(uuid, integer, uuid, integer, text) to authenticated;
grant execute on function public.accept_exchange(uuid) to authenticated;
grant execute on function public.refuse_exchange(uuid) to authenticated;
grant execute on function public.cancel_exchange(uuid) to authenticated;

-- ─────────────────────────────────────────────
-- Temps réel
-- ─────────────────────────────────────────────
do $$
begin
  begin alter publication supabase_realtime add table public.messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.exchanges; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.products; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.businesses; exception when duplicate_object then null; end;
end $$;
