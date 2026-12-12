-- Synthetic care workspace only. Fixed aliases prevent collection of real child data.
begin;
create table onb_lab.children (
 id uuid primary key default gen_random_uuid(), space_id uuid not null references public.onb_lab_spaces(id),
 alias text not null check(alias in ('Criança de teste 1','Criança de teste 2','Criança de teste 3')),
 age_months int not null check(age_months between 0 and 71), created_by uuid not null references auth.users(id),
 unique(space_id,alias)
);
create table onb_lab.child_links (
 child_id uuid not null references onb_lab.children(id), subject_id uuid not null references auth.users(id),
 role text not null check(role in ('LEGAL_GUARDIAN','FAMILY_CAREGIVER','PROFESSIONAL')),
 specialty text check(specialty in ('PSYCHOLOGIST','SPEECH_THERAPIST','THERAPIST','PEDIATRICIAN','PSYCHIATRIST')),
 active boolean not null default true, primary key(child_id,subject_id),
 check((role='PROFESSIONAL')=(specialty is not null))
);
create table onb_lab.care_invites (
 id uuid primary key default gen_random_uuid(), child_id uuid not null references onb_lab.children(id),
 target_email text not null references onb_lab.allowed_identities(email), created_by uuid not null references auth.users(id),
 role text not null check(role in ('LEGAL_GUARDIAN','FAMILY_CAREGIVER','PROFESSIONAL')),
 specialty text check(specialty in ('PSYCHOLOGIST','SPEECH_THERAPIST','THERAPIST','PEDIATRICIAN','PSYCHIATRIST')),
 status text not null default 'PENDING' check(status in ('PENDING','ACCEPTED','REVOKED')),
 expires_at timestamptz not null default (now()+interval '7 days'),
 check((role='PROFESSIONAL')=(specialty is not null))
);
create unique index care_invites_pending on onb_lab.care_invites(child_id,target_email) where status='PENDING';
alter table onb_lab.children enable row level security;
alter table onb_lab.child_links enable row level security;
alter table onb_lab.care_invites enable row level security;
revoke all on onb_lab.children,onb_lab.child_links,onb_lab.care_invites from public,anon,authenticated;

-- Every operation revalidates the real provider session via actor(). No client role claims.
create function onb_lab.care(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a uuid := onb_lab.actor(); c uuid; i uuid; target uuid; inv onb_lab.care_invites%rowtype; result jsonb; mail text; r text; s text;
begin
 if not exists(select 1 from onb_lab.acceptances where subject_id=a and version=1)
  or not exists(select 1 from public.onb_lab_profiles where subject_id=a) then
  raise exception 'access unavailable' using errcode='42501';
 end if;
 if p_action='snapshot' then
  return jsonb_build_object('children',coalesce((
   select jsonb_agg(jsonb_build_object('id',ch.id,'alias',ch.alias,'ageMonths',ch.age_months,'myRole',own.role,
    'links',(select coalesce(jsonb_agg(jsonb_build_object('subjectId',l.subject_id,'alias',p.alias,'role',l.role,'specialty',l.specialty)),'[]'::jsonb)
     from onb_lab.child_links l join public.onb_lab_profiles p on p.subject_id=l.subject_id where l.child_id=ch.id and l.active),
    'pending',case when own.role='LEGAL_GUARDIAN' then (select coalesce(jsonb_agg(jsonb_build_object('id',ci.id,'targetEmail',ci.target_email,'role',ci.role)),'[]'::jsonb)
     from onb_lab.care_invites ci where ci.child_id=ch.id and ci.status='PENDING' and ci.expires_at>now()) else '[]'::jsonb end) order by ch.alias)
   from onb_lab.children ch join onb_lab.child_links own on own.child_id=ch.id and own.subject_id=a and own.active),'[]'::jsonb),
   'invitations',coalesce((select jsonb_agg(jsonb_build_object('id',ci.id,'childAlias',ch.alias,'role',ci.role,'specialty',ci.specialty,'inviterAlias',p.alias))
    from onb_lab.care_invites ci join onb_lab.children ch on ch.id=ci.child_id join auth.users u on lower(u.email)=ci.target_email
    join public.onb_lab_profiles p on p.subject_id=ci.created_by
    where u.id=a and ci.status='PENDING' and ci.expires_at>now()
     and exists(select 1 from onb_lab.child_links l where l.child_id=ci.child_id and l.subject_id=ci.created_by and l.active and l.role='LEGAL_GUARDIAN')),'[]'::jsonb));
 elsif p_action='create_child' then
  select id into c from public.onb_lab_spaces where creator_subject_id=a;
  if c is null then raise exception 'family space required' using errcode='42501'; end if;
  insert into onb_lab.children(space_id,alias,age_months,created_by) values(c,p_payload->>'alias',(p_payload->>'ageMonths')::int,a) returning id into c;
  insert into onb_lab.child_links(child_id,subject_id,role) values(c,a,'LEGAL_GUARDIAN');
 elsif p_action='accept_invite' then
  select * into inv from onb_lab.care_invites where id=(p_payload->>'invitationId')::uuid;
  if inv.id is null or inv.status<>'PENDING' or inv.expires_at<=now()
   or not exists(select 1 from auth.users where id=a and lower(email)=inv.target_email) then raise exception 'invite unavailable' using errcode='42501'; end if;
  perform 1 from onb_lab.children where id=inv.child_id for update;
  select * into inv from onb_lab.care_invites where id=(p_payload->>'invitationId')::uuid for update;
  if inv.status<>'PENDING' or inv.expires_at<=now() then raise exception 'invite unavailable' using errcode='42501'; end if;
  if not exists(select 1 from onb_lab.child_links where child_id=inv.child_id and subject_id=inv.created_by and active and role='LEGAL_GUARDIAN') then raise exception 'invite unavailable' using errcode='42501'; end if;
  if exists(select 1 from onb_lab.child_links where child_id=inv.child_id and subject_id=a and active) then raise exception 'active link exists' using errcode='22023'; end if;
  insert into onb_lab.child_links(child_id,subject_id,role,specialty) values(inv.child_id,a,inv.role,inv.specialty)
   on conflict(child_id,subject_id) do update set role=excluded.role,specialty=excluded.specialty,active=true;
  update onb_lab.care_invites set status='ACCEPTED' where id=inv.id;
 else
  c := (p_payload->>'childId')::uuid;
  perform 1 from onb_lab.children where id=c for update;
  if not exists(select 1 from onb_lab.child_links where child_id=c and subject_id=a and active and role='LEGAL_GUARDIAN') then
   raise exception 'guardian link required' using errcode='42501'; end if;
  if p_action='invite' then
   mail := p_payload->>'targetEmail'; r := p_payload->>'role'; s := nullif(p_payload->>'specialty','');
   if not exists(select 1 from onb_lab.allowed_identities where email=mail and enabled)
    or exists(select 1 from auth.users where id=a and lower(email)=mail)
    or (mail='adulto-p@example.invalid') is distinct from (r='PROFESSIONAL') then raise exception 'invalid invite' using errcode='22023'; end if;
   if exists(select 1 from onb_lab.child_links l join auth.users u on u.id=l.subject_id where l.child_id=c and l.active and lower(u.email)=mail) then raise exception 'active link exists' using errcode='22023'; end if;
   update onb_lab.care_invites set status='REVOKED' where child_id=c and target_email=mail and status='PENDING' and expires_at<=now();
   insert into onb_lab.care_invites(child_id,target_email,created_by,role,specialty) values(c,mail,a,r,s);
  elsif p_action='revoke_link' then
   target := (p_payload->>'subjectId')::uuid;
   if exists(select 1 from onb_lab.child_links where child_id=c and subject_id=target and active and role='LEGAL_GUARDIAN')
    and (select count(*) from onb_lab.child_links where child_id=c and active and role='LEGAL_GUARDIAN')<=1 then raise exception 'last guardian required' using errcode='22023'; end if;
   update onb_lab.child_links set active=false where child_id=c and subject_id=target and active;
   if not found then raise exception 'link unavailable' using errcode='22023'; end if;
   update onb_lab.care_invites set status='REVOKED' where child_id=c and created_by=target and status='PENDING';
  elsif p_action='cancel_invite' then
   update onb_lab.care_invites set status='REVOKED' where id=(p_payload->>'invitationId')::uuid and child_id=c and status='PENDING';
   if not found then raise exception 'invite unavailable' using errcode='22023'; end if;
  else raise exception 'invalid action' using errcode='22023'; end if;
 end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function onb_lab.care(text,jsonb) from public,anon,authenticated;
grant execute on function onb_lab.care(text,jsonb) to authenticated;
create function public.onb_lab_care(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select onb_lab.care(p_action,p_payload)$$;
revoke all on function public.onb_lab_care(text,jsonb) from public,anon,authenticated;
grant execute on function public.onb_lab_care(text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
