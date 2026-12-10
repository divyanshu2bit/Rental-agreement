-- Let a property owner read the basic profile of tenants already linked to
-- that owner's property. Credentials and auth data remain in auth.users.
create or replace function public.can_view_profile(profile_uuid uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select profile_uuid = (select auth.uid()) or exists (
    select 1
    from public.tenancies t
    join public.properties p on p.id = t.property_id
    where t.tenant_id = profile_uuid and p.owner_id = (select auth.uid())
  );
$$;

grant execute on function public.can_view_profile(uuid) to authenticated;

create policy "Users can read linked tenant profiles" on public.profiles
for select to authenticated using (public.can_view_profile(id));

-- Profile roles are selected at signup and must not be changed by the user.
revoke update on public.profiles from authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

