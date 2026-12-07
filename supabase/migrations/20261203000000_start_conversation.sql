-- ==============================================================================
-- Tru-Nest · Conversations, first-message limit and blocking, enforced in the DB
-- Migration: 20261203000000_start_conversation.sql
-- Requires:  20261129000300_get_unread_total.sql (non-recursive member policy)
--
-- Problems in the existing schema:
--   * Creating a conversation from the client cannot work: insert().select() needs
--     SELECT on a row whose membership does not exist yet, and adding the partner
--     needs an existing connection.
--   * conversation_members UPDATE had no column limits, so a member could change
--     conversation_id on their own row and join someone else's conversation.
--   * conversation_members INSERT let anyone add THEMSELVES to any conversation.
--   * conversation_participants ran with its owner's rights and was writable, which
--     bypassed RLS on conversation_members completely.
--   * connections UPDATE let a blocked person set the status back to 'active'.
--   * Blocking someone without a connection failed: connections has no INSERT policy.
--   * matches had no DELETE policy, so a pass could not be undone.
--
-- Error codes the app relies on: TN001 = cannot message this person (blocked),
-- TN002 = wait for a reply.
-- ==============================================================================

DO $$
BEGIN
  IF to_regprocedure('public.is_conversation_member(uuid)') IS NULL THEN
    RAISE EXCEPTION 'Apply 20261129000300_get_unread_total.sql before this migration.';
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 1. start_conversation: the only way to create a conversation
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.start_conversation(p_partner_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me   UUID := auth.uid();
  v_a    UUID;
  v_b    UUID;
  v_conv UUID;
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in to send messages.' USING ERRCODE = '42501';
  END IF;
  IF p_partner_id IS NULL OR p_partner_id = v_me THEN
    RAISE EXCEPTION 'You cannot start a conversation with yourself.' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = p_partner_id) THEN
    RAISE EXCEPTION 'This person is no longer on Tru-Nest.' USING ERRCODE = 'P0002';
  END IF;

  v_a := LEAST(v_me, p_partner_id);
  v_b := GREATEST(v_me, p_partner_id);

  -- One caller per pair at a time, so two simultaneous calls share one conversation.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('conversation:' || v_a::text || v_b::text, 0));

  IF EXISTS (
    SELECT 1 FROM public.connections
    WHERE user_a_id = v_a AND user_b_id = v_b AND status = 'blocked'
  ) THEN
    RAISE EXCEPTION 'You cannot message this person.' USING ERRCODE = 'TN001';
  END IF;

  SELECT c.id INTO v_conv
  FROM public.conversations c
  JOIN public.conversation_members m1 ON m1.conversation_id = c.id AND m1.profile_id = v_me
  JOIN public.conversation_members m2 ON m2.conversation_id = c.id AND m2.profile_id = p_partner_id
  WHERE (SELECT count(*) FROM public.conversation_members m WHERE m.conversation_id = c.id) = 2
  ORDER BY c.last_message_text IS NULL, c.created_at
  LIMIT 1;

  IF v_conv IS NULL THEN
    INSERT INTO public.conversations DEFAULT VALUES RETURNING id INTO v_conv;
    INSERT INTO public.conversation_members (conversation_id, profile_id)
    VALUES (v_conv, v_me), (v_conv, p_partner_id);
  END IF;

  RETURN v_conv;
END;
$$;

REVOKE ALL ON FUNCTION public.start_conversation(UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.start_conversation(UUID) TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. block_user: works with or without an existing connection
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.block_user(p_partner_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me UUID := auth.uid();
BEGIN
  IF v_me IS NULL THEN
    RAISE EXCEPTION 'Sign in to block someone.' USING ERRCODE = '42501';
  END IF;
  IF p_partner_id IS NULL OR p_partner_id = v_me THEN
    RAISE EXCEPTION 'You cannot block yourself.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.connections (user_a_id, user_b_id, status)
  VALUES (LEAST(v_me, p_partner_id), GREATEST(v_me, p_partner_id), 'blocked')
  ON CONFLICT (user_a_id, user_b_id) DO UPDATE SET status = 'blocked', updated_at = now();

  INSERT INTO public.matches (user_id, target_user_id, status)
  VALUES (v_me, p_partner_id, 'passed')
  ON CONFLICT (user_id, target_user_id) DO UPDATE SET status = 'passed';
END;
$$;

REVOKE ALL ON FUNCTION public.block_user(UUID) FROM PUBLIC, anon, service_role;
GRANT EXECUTE ON FUNCTION public.block_user(UUID) TO authenticated;

-- ------------------------------------------------------------------------------
-- 3. Message rules: no blocked pairs; without an active connection, one message
--    until the other person replies. Unmatching starts the count again.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_message_rules()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_me      UUID := auth.uid();
  v_partner UUID;
  v_status  TEXT;
  v_since   TIMESTAMPTZ;
BEGIN
  -- No user in the JWT: service_role or a direct DB session. (anon is stopped by RLS.)
  IF v_me IS NULL THEN
    RETURN NEW;
  END IF;

  -- Serialise senders, so two parallel first messages cannot both pass the count.
  PERFORM 1 FROM public.conversations WHERE id = NEW.conversation_id FOR UPDATE;

  IF NEW.sender_id IS DISTINCT FROM v_me OR NOT EXISTS (
    SELECT 1 FROM public.conversation_members
    WHERE conversation_id = NEW.conversation_id AND profile_id = v_me
  ) THEN
    RAISE EXCEPTION 'You are not part of this conversation.' USING ERRCODE = '42501';
  END IF;

  -- A retry of a message that already arrived: let the primary key report it.
  IF EXISTS (
    SELECT 1 FROM public.messages
    WHERE id = NEW.id AND sender_id = v_me AND conversation_id = NEW.conversation_id
  ) THEN
    RETURN NEW;
  END IF;

  -- Clients cannot backdate messages.
  NEW.created_at := pg_catalog.clock_timestamp();
  NEW.is_read := FALSE;

  SELECT profile_id INTO v_partner
  FROM public.conversation_members
  WHERE conversation_id = NEW.conversation_id AND profile_id <> v_me
  LIMIT 1;

  IF v_partner IS NULL THEN
    RAISE EXCEPTION 'This person is no longer on Tru-Nest.' USING ERRCODE = 'P0002';
  END IF;

  SELECT status, CASE WHEN status = 'unmatched' THEN updated_at END
  INTO v_status, v_since
  FROM public.connections
  WHERE user_a_id = LEAST(v_me, v_partner) AND user_b_id = GREATEST(v_me, v_partner);

  IF v_status = 'blocked' THEN
    RAISE EXCEPTION 'You cannot message this person.' USING ERRCODE = 'TN001';
  END IF;

  IF v_status IS DISTINCT FROM 'active'
     AND EXISTS (
       SELECT 1 FROM public.messages
       WHERE conversation_id = NEW.conversation_id AND sender_id = v_me
         AND created_at > COALESCE(v_since, '-infinity'::timestamptz))
     AND NOT EXISTS (
       SELECT 1 FROM public.messages
       WHERE conversation_id = NEW.conversation_id AND sender_id = v_partner
         AND created_at > COALESCE(v_since, '-infinity'::timestamptz))
  THEN
    RAISE EXCEPTION 'You can send more once they reply.' USING ERRCODE = 'TN002';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_message_rules() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_message_rules ON public.messages;
CREATE TRIGGER enforce_message_rules
  BEFORE INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION public.enforce_message_rules();

-- ------------------------------------------------------------------------------
-- 4. Last-message fields. The base schema already has this trigger; recreate it
--    only if it is missing, and pin the function's search_path.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_conversation_last_message()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_text = NEW.content,
      last_message_at = NEW.created_at,
      updated_at = now()
  WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    WHERE t.tgrelid = 'public.messages'::regclass AND NOT t.tgisinternal
      AND t.tgfoid = 'public.update_conversation_last_message()'::regprocedure
  ) THEN
    CREATE TRIGGER on_new_message_update_conversation
      AFTER INSERT ON public.messages
      FOR EACH ROW EXECUTE FUNCTION public.update_conversation_last_message();
  END IF;
END $$;

-- ------------------------------------------------------------------------------
-- 5. Close the direct-write routes around these rules
-- ------------------------------------------------------------------------------
-- conversations and conversation_members: rows are created by start_conversation only.
DROP POLICY IF EXISTS "Authenticated users can create conversations" ON public.conversations;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.conversations FROM anon, authenticated;

DROP POLICY IF EXISTS "Users can insert conversation members" ON public.conversation_members;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.conversation_members FROM anon, authenticated;
GRANT UPDATE (last_read_at, is_archived, is_muted) ON public.conversation_members TO authenticated;

-- messages: insert only, through the existing member policy plus the trigger above.
REVOKE UPDATE, DELETE, TRUNCATE ON public.messages FROM anon, authenticated;

-- The compatibility view must respect the caller's RLS and stay read-only.
DO $$
BEGIN
  IF to_regclass('public.conversation_participants') IS NOT NULL THEN
    ALTER VIEW public.conversation_participants SET (security_invoker = true);
    REVOKE ALL ON public.conversation_participants FROM anon;
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.conversation_participants FROM authenticated;
  END IF;
END $$;

-- connections: clients may only end an active one. Reactivating or unblocking is not
-- possible, and updated_at is set by the database because the message rule uses it.
DROP POLICY IF EXISTS "Users can update their connections status" ON public.connections;
CREATE POLICY "Users can update their connections status"
  ON public.connections FOR UPDATE
  TO authenticated
  USING (auth.uid() IN (user_a_id, user_b_id) AND status = 'active')
  WITH CHECK (auth.uid() IN (user_a_id, user_b_id) AND status IN ('unmatched', 'blocked'));

REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.connections FROM anon, authenticated;
GRANT UPDATE (status, updated_at) ON public.connections TO authenticated;

DROP TRIGGER IF EXISTS update_connections_timestamp ON public.connections;
CREATE TRIGGER update_connections_timestamp
  BEFORE UPDATE ON public.connections
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------------------------
-- 6. Undo a pass (swipe deck)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can delete their own passes" ON public.matches;
CREATE POLICY "Users can delete their own passes"
  ON public.matches FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id AND status = 'passed');
GRANT DELETE ON public.matches TO authenticated;
