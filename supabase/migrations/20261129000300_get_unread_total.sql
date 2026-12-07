-- ==============================================================================
-- NESTR · Single-number unread badge
-- Migration: 20261129000300_get_unread_total.sql
--
-- Replaces getConversations() (2 queries per conversation) for the nav badges.
-- Semantics match the inbox list: messages from others newer than the member's
-- last_read_at (members with NULL last_read_at contribute 0, as before).
-- ==============================================================================

CREATE INDEX IF NOT EXISTS idx_messages_conversation_created
  ON public.messages (conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversation_members_profile
  ON public.conversation_members (profile_id);

-- ------------------------------------------------------------------------------
-- Pre-existing bug fix: the original "Users can view members of their
-- conversations" policy selects from conversation_members inside its own USING
-- clause, which Postgres rejects with 42P17 "infinite recursion detected in
-- policy". That breaks every read of conversation_members AND messages (whose
-- policy queries conversation_members). Use a SECURITY DEFINER helper instead.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conversation_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = p_conversation_id
      AND profile_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.is_conversation_member(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(UUID) TO authenticated;

DROP POLICY IF EXISTS "Users can view members of their conversations" ON public.conversation_members;
CREATE POLICY "Users can view members of their conversations"
  ON public.conversation_members FOR SELECT
  TO authenticated
  USING (profile_id = auth.uid() OR public.is_conversation_member(conversation_id));

CREATE OR REPLACE FUNCTION public.get_unread_total()
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT COALESCE(COUNT(m.id), 0)::INTEGER
  FROM public.conversation_members cm
  JOIN public.messages m
    ON m.conversation_id = cm.conversation_id
   AND m.created_at > cm.last_read_at
   AND m.sender_id <> cm.profile_id
  WHERE cm.profile_id = auth.uid()
    AND cm.last_read_at IS NOT NULL;
$$;

REVOKE ALL ON FUNCTION public.get_unread_total() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_unread_total() TO authenticated;

-- The badge refreshes on realtime events; make sure both tables are published.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                   WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'messages') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables
                   WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'conversation_members') THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.conversation_members;
    END IF;
  END IF;
END $$;
