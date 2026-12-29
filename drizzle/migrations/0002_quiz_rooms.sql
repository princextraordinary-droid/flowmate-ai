-- Flowmate Quiz: saved quizzes + live/race rooms (join with a 6-digit code)

-- ============ Saved quizzes (the creator's library) ============
CREATE TABLE public.quizzes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their own quizzes" ON public.quizzes
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE TRIGGER update_quizzes_updated_at BEFORE UPDATE ON public.quizzes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ============ Rooms ============
CREATE TABLE public.quiz_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  host_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  title TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode IN ('live', 'self')),
  status TEXT NOT NULL DEFAULT 'lobby' CHECK (status IN ('lobby', 'question', 'reveal', 'running', 'finished')),
  questions JSONB NOT NULL,            -- [{text, options[], seconds}]  (NO answers in here)
  current_index INTEGER NOT NULL DEFAULT 0,
  question_started_at TIMESTAMP WITH TIME ZONE,
  reveal_index INTEGER,                -- correct option, only filled during reveal
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX quiz_rooms_active_code ON public.quiz_rooms(code) WHERE status <> 'finished';

-- Answer keys live in their own table with NO policies: only the functions below can read it.
CREATE TABLE public.quiz_room_secrets (
  room_id UUID PRIMARY KEY REFERENCES public.quiz_rooms(id) ON DELETE CASCADE,
  answer_key JSONB NOT NULL
);
ALTER TABLE public.quiz_room_secrets ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.quiz_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.quiz_rooms(id) ON DELETE CASCADE NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  nickname TEXT NOT NULL,
  score INTEGER NOT NULL DEFAULT 0,
  answered INTEGER NOT NULL DEFAULT 0,
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id)
);
CREATE UNIQUE INDEX quiz_players_nick ON public.quiz_players(room_id, lower(nickname));

CREATE TABLE public.quiz_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID REFERENCES public.quiz_rooms(id) ON DELETE CASCADE NOT NULL,
  player_id UUID REFERENCES public.quiz_players(id) ON DELETE CASCADE NOT NULL,
  question_index INTEGER NOT NULL,
  choice INTEGER NOT NULL,
  correct BOOLEAN NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE (player_id, question_index)
);
CREATE INDEX idx_quiz_answers_room ON public.quiz_answers(room_id);

ALTER TABLE public.quiz_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_answers ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.quiz_is_member(p_room UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.quiz_rooms r WHERE r.id = p_room AND r.host_id = auth.uid())
      OR EXISTS (SELECT 1 FROM public.quiz_players p WHERE p.room_id = p_room AND p.user_id = auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.quiz_is_host(p_room UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.quiz_rooms r WHERE r.id = p_room AND r.host_id = auth.uid());
$$;

-- Members (host + joined players) can read; all writes go through the functions below.
CREATE POLICY "Members read rooms" ON public.quiz_rooms FOR SELECT USING (public.quiz_is_member(id));
CREATE POLICY "Hosts delete rooms" ON public.quiz_rooms FOR DELETE USING (auth.uid() = host_id);
CREATE POLICY "Members read players" ON public.quiz_players FOR SELECT USING (public.quiz_is_member(room_id));
CREATE POLICY "Players read own answers, hosts read all" ON public.quiz_answers FOR SELECT
  USING (public.quiz_is_host(room_id) OR EXISTS (
    SELECT 1 FROM public.quiz_players p WHERE p.id = player_id AND p.user_id = auth.uid()));

-- ============ Functions ============
CREATE OR REPLACE FUNCTION public.quiz_now() RETURNS TIMESTAMP WITH TIME ZONE
LANGUAGE sql STABLE AS $$ SELECT now(); $$;

CREATE OR REPLACE FUNCTION public.quiz_create_room(
  p_title TEXT, p_mode TEXT, p_questions JSONB, p_host_nickname TEXT DEFAULT NULL
) RETURNS TABLE(room_id UUID, room_code TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_n INTEGER;
  v_code TEXT;
  v_id UUID;
  v_pub JSONB;
  v_key JSONB;
  v_opts INTEGER;
  v_nick TEXT;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF p_mode NOT IN ('live', 'self') THEN RAISE EXCEPTION 'Unknown mode'; END IF;
  IF jsonb_typeof(p_questions) <> 'array' THEN RAISE EXCEPTION 'Questions must be a list'; END IF;
  v_n := jsonb_array_length(p_questions);
  IF v_n < 1 OR v_n > 100 THEN RAISE EXCEPTION 'A quiz needs 1 to 100 questions'; END IF;

  FOR i IN 0 .. v_n - 1 LOOP
    v_opts := jsonb_array_length(p_questions -> i -> 'options');
    IF v_opts < 2 OR v_opts > 4 THEN RAISE EXCEPTION 'Question % needs 2 to 4 answers', i + 1; END IF;
    IF COALESCE((p_questions -> i ->> 'correct')::INTEGER, -1) NOT BETWEEN 0 AND v_opts - 1 THEN
      RAISE EXCEPTION 'Question % has no correct answer marked', i + 1;
    END IF;
  END LOOP;

  SELECT jsonb_agg(jsonb_build_object(
           'text', q ->> 'text',
           'options', q -> 'options',
           'seconds', LEAST(120, GREATEST(5, COALESCE((q ->> 'seconds')::INTEGER, 20)))) ORDER BY ord),
         jsonb_agg((q ->> 'correct')::INTEGER ORDER BY ord)
    INTO v_pub, v_key
    FROM jsonb_array_elements(p_questions) WITH ORDINALITY AS t(q, ord);

  FOR i IN 1 .. 30 LOOP
    v_code := lpad((floor(random() * 1000000))::INTEGER::TEXT, 6, '0');
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.quiz_rooms r WHERE r.code = v_code AND r.status <> 'finished');
  END LOOP;

  INSERT INTO public.quiz_rooms (code, host_id, title, mode, questions)
    VALUES (v_code, v_uid, left(p_title, 120), p_mode, v_pub) RETURNING id INTO v_id;
  INSERT INTO public.quiz_room_secrets (room_id, answer_key) VALUES (v_id, v_key);

  v_nick := left(trim(COALESCE(p_host_nickname, '')), 20);
  IF v_nick <> '' THEN
    INSERT INTO public.quiz_players (room_id, user_id, nickname) VALUES (v_id, v_uid, v_nick);
  END IF;

  RETURN QUERY SELECT v_id, v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.quiz_join(p_code TEXT, p_nickname TEXT) RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_uid UUID := auth.uid();
  r public.quiz_rooms;
  v_nick TEXT := left(trim(COALESCE(p_nickname, '')), 20);
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Not signed in'; END IF;
  IF v_nick = '' THEN RAISE EXCEPTION 'Choose a nickname'; END IF;
  SELECT * INTO r FROM public.quiz_rooms WHERE code = trim(p_code) AND status <> 'finished' LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'No open room with that code'; END IF;
  IF EXISTS (SELECT 1 FROM public.quiz_players WHERE room_id = r.id AND user_id = v_uid) THEN
    RETURN r.id; -- rejoin
  END IF;
  BEGIN
    INSERT INTO public.quiz_players (room_id, user_id, nickname) VALUES (r.id, v_uid, v_nick);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'That nickname is already taken in this room';
  END;
  RETURN r.id;
END;
$$;

-- Host moves the game on: lobby -> question -> reveal -> next question ... -> finished
CREATE OR REPLACE FUNCTION public.quiz_advance(p_room UUID) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.quiz_rooms;
  v_key INTEGER;
BEGIN
  SELECT * INTO r FROM public.quiz_rooms WHERE id = p_room AND host_id = auth.uid() FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Only the host can do that'; END IF;

  IF r.mode = 'self' THEN
    IF r.status = 'lobby' THEN UPDATE public.quiz_rooms SET status = 'running' WHERE id = p_room;
    ELSIF r.status = 'running' THEN UPDATE public.quiz_rooms SET status = 'finished' WHERE id = p_room;
    END IF;
    RETURN;
  END IF;

  IF r.status = 'lobby' THEN
    UPDATE public.quiz_rooms SET status = 'question', current_index = 0,
      question_started_at = now(), reveal_index = NULL WHERE id = p_room;
  ELSIF r.status = 'question' THEN
    SELECT (s.answer_key ->> r.current_index)::INTEGER INTO v_key
      FROM public.quiz_room_secrets s WHERE s.room_id = p_room;
    UPDATE public.quiz_rooms SET status = 'reveal', reveal_index = v_key WHERE id = p_room;
  ELSIF r.status = 'reveal' THEN
    IF r.current_index + 1 >= jsonb_array_length(r.questions) THEN
      UPDATE public.quiz_rooms SET status = 'finished' WHERE id = p_room;
    ELSE
      UPDATE public.quiz_rooms SET status = 'question', current_index = r.current_index + 1,
        question_started_at = now(), reveal_index = NULL WHERE id = p_room;
    END IF;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.quiz_end(p_room UUID) RETURNS VOID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE public.quiz_rooms SET status = 'finished' WHERE id = p_room AND host_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Only the host can do that'; END IF;
END;
$$;

-- Score an answer on the server (faster correct answers earn up to 1000, slowest correct still earns 500).
CREATE OR REPLACE FUNCTION public.quiz_answer(p_room UUID, p_index INTEGER, p_choice INTEGER, p_ms INTEGER DEFAULT 0)
RETURNS TABLE(is_correct BOOLEAN, earned INTEGER, new_total INTEGER)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  r public.quiz_rooms;
  pl public.quiz_players;
  v_key INTEGER;
  v_secs INTEGER;
  v_ms INTEGER;
  v_ok BOOLEAN;
  v_pts INTEGER;
  v_total INTEGER;
BEGIN
  SELECT * INTO r FROM public.quiz_rooms WHERE id = p_room;
  IF NOT FOUND THEN RAISE EXCEPTION 'Room not found'; END IF;
  SELECT * INTO pl FROM public.quiz_players WHERE room_id = p_room AND user_id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Join the room first'; END IF;
  IF p_index < 0 OR p_index >= jsonb_array_length(r.questions) THEN RAISE EXCEPTION 'Unknown question'; END IF;
  IF p_choice < -1 OR p_choice > 3 THEN RAISE EXCEPTION 'Unknown answer'; END IF;

  v_secs := COALESCE((r.questions -> p_index ->> 'seconds')::INTEGER, 20);
  IF r.mode = 'live' THEN
    IF r.status <> 'question' OR r.current_index <> p_index THEN RAISE EXCEPTION 'This question is closed'; END IF;
    v_ms := (extract(epoch FROM (now() - r.question_started_at)) * 1000)::INTEGER;
    IF v_ms > v_secs * 1000 + 1500 THEN RAISE EXCEPTION 'Time is up'; END IF;
  ELSE
    IF r.status <> 'running' THEN RAISE EXCEPTION 'The game is not running'; END IF;
    v_ms := GREATEST(0, COALESCE(p_ms, 0));
  END IF;
  v_ms := LEAST(v_ms, v_secs * 1000);

  SELECT (s.answer_key ->> p_index)::INTEGER INTO v_key FROM public.quiz_room_secrets s WHERE s.room_id = p_room;
  v_ok := (p_choice = v_key);
  v_pts := CASE WHEN v_ok THEN round(1000 * (1 - (v_ms::NUMERIC / (v_secs * 1000)) / 2))::INTEGER ELSE 0 END;

  BEGIN
    INSERT INTO public.quiz_answers (room_id, player_id, question_index, choice, correct, points, ms)
      VALUES (p_room, pl.id, p_index, p_choice, v_ok, v_pts, v_ms);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'You already answered this question';
  END;

  UPDATE public.quiz_players SET score = score + v_pts, answered = answered + 1
    WHERE id = pl.id RETURNING score INTO v_total;

  RETURN QUERY SELECT v_ok, v_pts, v_total;
END;
$$;

REVOKE ALL ON FUNCTION public.quiz_create_room(TEXT, TEXT, JSONB, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.quiz_join(TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.quiz_advance(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.quiz_end(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.quiz_answer(UUID, INTEGER, INTEGER, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.quiz_now() TO authenticated;
GRANT EXECUTE ON FUNCTION public.quiz_create_room(TEXT, TEXT, JSONB, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.quiz_join(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.quiz_advance(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.quiz_end(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.quiz_answer(UUID, INTEGER, INTEGER, INTEGER) TO authenticated;

-- Live updates for lobby, questions and the leaderboard
ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_rooms;
ALTER PUBLICATION supabase_realtime ADD TABLE public.quiz_players;
