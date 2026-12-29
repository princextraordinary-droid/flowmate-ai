import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from './useAuth';
import { QuizQuestion } from '@/lib/quizBuilder';

const db = supabase as any;

export interface SavedQuiz {
  id: string;
  user_id: string;
  title: string;
  questions: QuizQuestion[];
  created_at: string;
  updated_at: string;
}

export function useQuizzes() {
  const { user } = useAuth();
  const [quizzes, setQuizzes] = useState<SavedQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setQuizzes([]);
      setLoading(false);
      return;
    }
    const { data, error: e } = await db.from('quizzes').select('*').eq('user_id', user.id).order('updated_at', { ascending: false });
    if (e) setError(e.message);
    else setQuizzes(data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  /** Create (no id) or update (id) a quiz. Returns the saved row. */
  const save = async (quiz: { id?: string; title: string; questions: QuizQuestion[] }): Promise<SavedQuiz | null> => {
    if (!user) return null;
    const row = { title: quiz.title.trim() || 'Untitled quiz', questions: quiz.questions, user_id: user.id };
    const { data, error: e } = quiz.id
      ? await db.from('quizzes').update(row).eq('id', quiz.id).select().single()
      : await db.from('quizzes').insert(row).select().single();
    if (e) {
      setError(e.message);
      return null;
    }
    setQuizzes((prev) => [data, ...prev.filter((q) => q.id !== data.id)]);
    return data;
  };

  const remove = async (id: string) => {
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
    await db.from('quizzes').delete().eq('id', id);
  };

  return { quizzes, loading, error, save, remove, reload: load };
}
