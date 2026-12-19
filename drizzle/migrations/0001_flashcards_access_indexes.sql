GRANT SELECT, INSERT, UPDATE, DELETE ON public.decks, public.cards, public.review_logs TO authenticated;
GRANT ALL ON public.decks, public.cards, public.review_logs TO service_role;

CREATE INDEX IF NOT EXISTS idx_decks_parent_id ON public.decks(parent_id);
CREATE INDEX IF NOT EXISTS idx_cards_deck_id ON public.cards(deck_id);
CREATE INDEX IF NOT EXISTS idx_review_logs_card_id ON public.review_logs(card_id);

DROP POLICY IF EXISTS "Users manage their own decks" ON public.decks;
CREATE POLICY "Users manage their own decks" ON public.decks
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own cards" ON public.cards;
CREATE POLICY "Users manage their own cards" ON public.cards
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users manage their own review logs" ON public.review_logs;
CREATE POLICY "Users manage their own review logs" ON public.review_logs
  FOR ALL TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);