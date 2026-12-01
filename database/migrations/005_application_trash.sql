-- Recoverable deletion. No application, photograph or decision is removed.
begin;
alter table public.pewss_applications
  add column deleted_at timestamptz,
  add column deleted_by uuid,
  add constraint pewss_application_deleted_pair check ((deleted_at is null) = (deleted_by is null));

-- Take the same application lock as the decision workflow. An unfinished send
-- must be reconciled before deletion, even if its lease has expired.
create function public.pewss_set_application_deleted(p_application uuid, p_deleted boolean, p_actor uuid)
returns text language plpgsql security invoker set search_path = '' as $$
declare a public.pewss_applications;
begin
  if p_actor is null or p_deleted is null then raise exception 'Missing deletion parameters'; end if;
  select * into a from public.pewss_applications where id=p_application for update;
  if not found then return 'missing'; end if;
  if p_deleted and exists(select 1 from public.pewss_decisions where application_id=p_application and state <> 'sent') then
    return 'busy';
  end if;
  if p_deleted and a.deleted_at is null then
    update public.pewss_applications set deleted_at=now(),deleted_by=p_actor where id=p_application;
  elsif not p_deleted and a.deleted_at is not null then
    update public.pewss_applications set deleted_at=null,deleted_by=null where id=p_application;
  end if;
  return 'ok';
end $$;
revoke all on function public.pewss_set_application_deleted(uuid,boolean,uuid) from public;
grant execute on function public.pewss_set_application_deleted(uuid,boolean,uuid) to pewss_app;

create or replace function public.pewss_claim_decision(p_application uuid, p_outcome text, p_subject text, p_body text, p_sender text, p_actor uuid, p_lease uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare a public.pewss_applications; d public.pewss_decisions;
begin
  select * into a from public.pewss_applications where id = p_application for update;
  if not found or a.deleted_at is not null then return jsonb_build_object('result','missing'); end if;
  select * into d from public.pewss_decisions where application_id = p_application for update;
  if found then
    if d.state = 'sent' then return jsonb_build_object('result','sent','decision',to_jsonb(d)); end if;
    if d.created_at < now() - interval '23 hours' then return jsonb_build_object('result','expired'); end if;
    if d.lease_until > now() then return jsonb_build_object('result','busy'); end if;
    if d.outcome <> p_outcome or d.subject <> p_subject or d.body <> p_body then return jsonb_build_object('result','immutable'); end if;
    update public.pewss_decisions set state='sending', lease_id=p_lease, lease_until=now()+interval '60 seconds' where id=d.id returning * into d;
  else
    insert into public.pewss_decisions(application_id,outcome,recipient,sender,subject,body,actor,lease_id,lease_until)
    values(a.id,p_outcome,a.email,p_sender,p_subject,p_body,p_actor,p_lease,now()+interval '60 seconds') returning * into d;
  end if;
  return jsonb_build_object('result','claimed','decision',to_jsonb(d));
end $$;

commit;
