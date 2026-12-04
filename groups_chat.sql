alter table public.sl_groups
add column if not exists messages_enabled boolean not null default true;

create table if not exists public.sl_group_messages (
 id uuid primary key default gen_random_uuid(),
 group_id uuid not null references public.sl_groups(id) on delete cascade,
 sender_id uuid not null references auth.users(id) on delete cascade,
 sender_name text not null default 'Member',
 message_text text not null check (char_length(message_text) between 1 and 4000),
 created_at timestamptz not null default now()
);

create index if not exists sl_group_messages_group_created_idx
on public.sl_group_messages(group_id,created_at);

alter table public.sl_group_messages enable row level security;

drop policy if exists sl_group_messages_read on public.sl_group_messages;
create policy sl_group_messages_read on public.sl_group_messages
for select to authenticated using (
 lower(coalesce(auth.jwt()->>'email','')) = 'yoovision275@gmail.com'
 or exists (
  select 1 from public.sl_group_members m
  where m.group_id = sl_group_messages.group_id
  and m.user_id = auth.uid() and m.status = 'approved'
 )
);

drop policy if exists sl_group_messages_send on public.sl_group_messages;
create policy sl_group_messages_send on public.sl_group_messages
for insert to authenticated with check (
 sender_id = auth.uid() and exists (
  select 1 from public.sl_groups g
  join public.sl_group_members m on m.group_id = g.id
  where g.id = sl_group_messages.group_id and g.status = 'approved'
  and m.user_id = auth.uid() and m.status = 'approved'
  and (g.messages_enabled or m.role in ('owner','admin')
   or lower(coalesce(auth.jwt()->>'email','')) = 'yoovision275@gmail.com')
 )
);

create or replace function public.sl_set_group_messages_enabled(
 p_group_id uuid,p_enabled boolean
) returns void language plpgsql security definer
set search_path = public as $$
begin
 if auth.uid() is null then raise exception 'Login required'; end if;
 if not (
  lower(coalesce(auth.jwt()->>'email','')) = 'yoovision275@gmail.com'
  or exists (
   select 1 from public.sl_group_members m
   where m.group_id=p_group_id and m.user_id=auth.uid()
   and m.status='approved' and m.role in ('owner','admin')
  )
 ) then raise exception 'Only owner or admin can change chat settings'; end if;
 update public.sl_groups set messages_enabled=p_enabled
 where id=p_group_id and status='approved';
 if not found then raise exception 'Group not found'; end if;
end $$;

grant select,insert on public.sl_group_messages to authenticated;
grant execute on function public.sl_set_group_messages_enabled(uuid,boolean) to authenticated;

do $$ begin
 alter publication supabase_realtime add table public.sl_group_messages;
exception when duplicate_object then null;
when undefined_object then null;
end $$;
