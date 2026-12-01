begin;

create schema if not exists vision_storage;

-- Supabase Storage users cannot read the application tables directly.
-- Evaluate access against the current authenticated account and linked record.
create function vision_storage.can_read_attachment(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users as actor
    where actor.id = (select auth.uid())
      and actor.is_active
      and (actor.account_status is null or actor.account_status = 'ACTIVE')
      and case
        when object_name like 'articles/%'
          or split_part(object_name, '/', 2) = 'knowledge'
             and split_part(object_name, '/', 3) = 'articles'
        then exists (
          select 1
          from public.knowledge_article_attachments as attachment
          join public.knowledge_articles as article on article.id = attachment.article_id
          where attachment.bucket_id = 'ticket-attachments'
            and attachment.storage_path = object_name
            and (
              article.status = 'PUBLISHED'
              or actor.role in ('ADMIN', 'SUPER_ADMIN')
              or actor.can_manage_knowledge_base
              or actor.can_validate_knowledge_base
              or (
                actor.role in ('AGENT', 'MANAGER')
                and article.created_by_user_id = actor.id
              )
            )
        ) or (
          split_part(object_name, '/', 1) = actor.id::text
          and not exists (
            select 1 from public.knowledge_article_attachments as attachment
            where attachment.bucket_id = 'ticket-attachments'
              and attachment.storage_path = object_name
          )
        )
        else exists (
          select 1
          from public.ticket_attachments as attachment
          join public.tickets as ticket on ticket.id = attachment.ticket_id
          where attachment.bucket_id = 'ticket-attachments'
            and attachment.storage_path = object_name
            and case
              when actor.role in ('MANAGER', 'ADMIN', 'SUPER_ADMIN') then true
              when actor.role = 'AGENT' then
                case
                  when ticket.assigned_to_user_id is not null then
                    ticket.assigned_to_user_id = actor.id
                  when ticket.assignment_group_id is not null then
                    ticket.assignment_group_id = actor.group_id or exists (
                      select 1 from public.user_groups as membership
                      where membership.user_id = actor.id
                        and membership.group_id = ticket.assignment_group_id
                    )
                  else true
                end
              else ticket.created_by_user_id = actor.id
                or ticket.requested_for_user_id = actor.id
            end
        ) or (
          split_part(object_name, '/', 1) = actor.id::text
          and not exists (
            select 1 from public.ticket_attachments as attachment
            where attachment.bucket_id = 'ticket-attachments'
              and attachment.storage_path = object_name
          )
        )
      end
  );
$$;

revoke all on function vision_storage.can_read_attachment(text) from public;
grant usage on schema vision_storage to anon, authenticated;
grant execute on function vision_storage.can_read_attachment(text) to anon, authenticated;

-- The restrictive rule also applies to reads allowed by existing permissive
-- policies, including the legacy knowledge base rule on this shared bucket.
create policy vision_attachment_read_scope
on storage.objects
as restrictive
for select
to anon, authenticated
using (
  bucket_id <> 'ticket-attachments'
  or vision_storage.can_read_attachment(name)
);

commit;
