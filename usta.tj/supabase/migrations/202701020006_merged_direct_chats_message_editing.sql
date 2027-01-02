-- USTA v77: per-user chat hiding and safe editing of own direct messages.
create table if not exists public.chat_hidden_conversations (
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  hidden_at timestamptz not null default now(),
  primary key (user_id, conversation_id)
);
alter table public.chat_hidden_conversations enable row level security;
drop policy if exists chat_hidden_owner_select on public.chat_hidden_conversations;
create policy chat_hidden_owner_select on public.chat_hidden_conversations
for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists chat_hidden_owner_insert on public.chat_hidden_conversations;
create policy chat_hidden_owner_insert on public.chat_hidden_conversations
for insert to authenticated with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
  )
);
drop policy if exists chat_hidden_owner_delete on public.chat_hidden_conversations;
create policy chat_hidden_owner_delete on public.chat_hidden_conversations
for delete to authenticated using (user_id = (select auth.uid()));
grant select, insert, delete on public.chat_hidden_conversations to authenticated;

alter table public.conversation_messages
  add column if not exists edited_at timestamptz;
drop policy if exists conversation_messages_sender_edit on public.conversation_messages;
create policy conversation_messages_sender_edit on public.conversation_messages
for update to authenticated
using (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
  )
)
with check (
  sender_id = (select auth.uid())
  and exists (
    select 1 from public.conversations c
    where c.id = conversation_messages.conversation_id
      and (c.buyer_id = (select auth.uid()) or c.seller_id = (select auth.uid()))
  )
);
grant update(body, edited_at) on public.conversation_messages to authenticated;
