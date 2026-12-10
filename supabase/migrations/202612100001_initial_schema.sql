-- Rental agreement management system: initial Supabase schema.
-- Apply with `supabase db push` or paste into the Supabase SQL Editor.

create extension if not exists pgcrypto;

create type public.app_role as enum ('owner', 'tenant');
create type public.agreement_status as enum ('draft', 'pending', 'active', 'expired', 'terminated');

-- A profile is created for each Supabase Auth account. Auth remains the source
-- of truth for credentials; never store passwords in this table.
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.app_role not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  address_line1 text not null,
  address_line2 text,
  city text not null,
  region text,
  postal_code text,
  country text not null default 'India',
  bedrooms smallint check (bedrooms is null or bedrooms >= 0),
  description text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A tenancy links one tenant to a property for a time period. Keeping this
-- separate permits a property to have multiple tenancies over its lifetime.
create table public.tenancies (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.properties(id) on delete restrict,
  tenant_id uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'invited' check (status in ('invited', 'active', 'ended')),
  move_in_date date,
  move_out_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (move_out_date is null or move_in_date is null or move_out_date >= move_in_date)
);

create table public.agreements (
  id uuid primary key default gen_random_uuid(),
  tenancy_id uuid not null references public.tenancies(id) on delete restrict,
  rent_amount numeric(12,2) not null check (rent_amount >= 0),
  deposit_amount numeric(12,2) not null default 0 check (deposit_amount >= 0),
  currency char(3) not null default 'INR',
  start_date date not null,
  end_date date not null,
  rent_due_day smallint not null default 1 check (rent_due_day between 1 and 28),
  terms text not null default '',
  status public.agreement_status not null default 'draft',
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.agreements(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  storage_path text not null unique,
  file_name text not null,
  mime_type text,
  created_at timestamptz not null default now()
);

create table public.rent_records (
  id uuid primary key default gen_random_uuid(),
  agreement_id uuid not null references public.agreements(id) on delete restrict,
  period_start date not null,
  amount_due numeric(12,2) not null check (amount_due >= 0),
  due_date date not null,
  paid_at timestamptz,
  amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0),
  note text,
  created_at timestamptz not null default now(),
  unique (agreement_id, period_start)
);

create index properties_owner_id_idx on public.properties(owner_id);
create index tenancies_tenant_id_idx on public.tenancies(tenant_id);
create index agreements_tenancy_id_idx on public.agreements(tenancy_id);
create index agreements_status_end_date_idx on public.agreements(status, end_date);
create index documents_agreement_id_idx on public.documents(agreement_id);
create index rent_records_due_date_idx on public.rent_records(due_date);

create function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger properties_set_updated_at before update on public.properties
for each row execute function public.set_updated_at();
create trigger tenancies_set_updated_at before update on public.tenancies
for each row execute function public.set_updated_at();
create trigger agreements_set_updated_at before update on public.agreements
for each row execute function public.set_updated_at();

-- Create a profile after signup. The signup request must provide full_name and
-- role in auth metadata; invalid role values fail signup instead of granting access.
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, role, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    (new.raw_user_meta_data ->> 'role')::public.app_role,
    new.raw_user_meta_data ->> 'phone'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Helpers used by RLS policies. SECURITY DEFINER avoids recursive RLS checks;
-- fixed search_path and fully qualified table names constrain resolution.
create function public.owns_property(property_uuid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.properties p
    where p.id = property_uuid and p.owner_id = (select auth.uid())
  );
$$;

create function public.is_tenant_on_property(property_uuid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.tenancies t
    where t.property_id = property_uuid and t.tenant_id = (select auth.uid())
  );
$$;

create function public.can_access_tenancy(tenancy_uuid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.tenancies t
    join public.properties p on p.id = t.property_id
    where t.id = tenancy_uuid
      and (p.owner_id = (select auth.uid()) or t.tenant_id = (select auth.uid()))
  );
$$;

grant execute on function public.owns_property(uuid) to authenticated;
grant execute on function public.is_tenant_on_property(uuid) to authenticated;
grant execute on function public.can_access_tenancy(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.tenancies enable row level security;
alter table public.agreements enable row level security;
alter table public.documents enable row level security;
alter table public.rent_records enable row level security;

create policy "Users can read their own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()));
create policy "Users can update their own profile" on public.profiles
for update to authenticated using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Owners and linked tenants can read properties" on public.properties
for select to authenticated using (
  owner_id = (select auth.uid()) or public.is_tenant_on_property(id)
);
create policy "Owners can create properties" on public.properties
for insert to authenticated with check (
  owner_id = (select auth.uid())
  and exists (select 1 from public.profiles pr where pr.id = (select auth.uid()) and pr.role = 'owner')
);
create policy "Owners can update their properties" on public.properties
for update to authenticated using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Owners and tenants can read linked tenancies" on public.tenancies
for select to authenticated using (public.can_access_tenancy(id));
create policy "Owners can add tenants to their properties" on public.tenancies
for insert to authenticated with check (
  public.owns_property(property_id)
  and exists (select 1 from public.profiles pr where pr.id = tenant_id and pr.role = 'tenant')
);
create policy "Owners can update their tenancies" on public.tenancies
for update to authenticated using (public.owns_property(property_id))
with check (public.owns_property(property_id));

create policy "Parties can read agreements" on public.agreements
for select to authenticated using (public.can_access_tenancy(tenancy_id));
create policy "Owners can create agreements" on public.agreements
for insert to authenticated with check (
  public.owns_property((select t.property_id from public.tenancies t where t.id = tenancy_id))
  and created_by = (select auth.uid())
);
create policy "Owners can update agreements" on public.agreements
for update to authenticated using (
  public.owns_property((select t.property_id from public.tenancies t where t.id = tenancy_id))
) with check (
  public.owns_property((select t.property_id from public.tenancies t where t.id = tenancy_id))
);

create policy "Parties can read agreement documents" on public.documents
for select to authenticated using (
  exists (select 1 from public.agreements a where a.id = agreement_id and public.can_access_tenancy(a.tenancy_id))
);
create policy "Parties can upload agreement documents" on public.documents
for insert to authenticated with check (
  uploaded_by = (select auth.uid())
  and exists (select 1 from public.agreements a where a.id = agreement_id and public.can_access_tenancy(a.tenancy_id))
);

create policy "Parties can read rent records" on public.rent_records
for select to authenticated using (
  exists (select 1 from public.agreements a where a.id = agreement_id and public.can_access_tenancy(a.tenancy_id))
);
create policy "Owners can manage rent records" on public.rent_records
for all to authenticated using (
  exists (select 1 from public.agreements a join public.tenancies t on t.id = a.tenancy_id
    where a.id = agreement_id and public.owns_property(t.property_id))
) with check (
  exists (select 1 from public.agreements a join public.tenancies t on t.id = a.tenancy_id
    where a.id = agreement_id and public.owns_property(t.property_id))
);

-- Grant authenticated clients table access; RLS limits every row operation.
grant select, insert, update on public.profiles, public.properties, public.tenancies, public.agreements to authenticated;
grant select, insert on public.documents to authenticated;
grant select, insert, update, delete on public.rent_records to authenticated;

