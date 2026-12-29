export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      api_usage: {
        Row: {
          created_at: string
          id: string
          request_count: number
          usage_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          request_count?: number
          usage_date?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          request_count?: number
          usage_date?: string
          user_id?: string
        }
        Relationships: []
      }
      cards: {
        Row: {
          back: string
          card_type: string
          created_at: string
          deck_id: string
          due: string
          ease: number
          extra: string
          front: string
          hint: string
          id: string
          interval_days: number
          lapses: number
          last_reviewed_at: string | null
          note_id: string
          ord: number
          reps: number
          state: string
          step: number
          suspended: boolean
          tags: string[]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          back?: string
          card_type?: string
          created_at?: string
          deck_id: string
          due?: string
          ease?: number
          extra?: string
          front?: string
          hint?: string
          id?: string
          interval_days?: number
          lapses?: number
          last_reviewed_at?: string | null
          note_id: string
          ord?: number
          reps?: number
          state?: string
          step?: number
          suspended?: boolean
          tags?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          back?: string
          card_type?: string
          created_at?: string
          deck_id?: string
          due?: string
          ease?: number
          extra?: string
          front?: string
          hint?: string
          id?: string
          interval_days?: number
          lapses?: number
          last_reviewed_at?: string | null
          note_id?: string
          ord?: number
          reps?: number
          state?: string
          step?: number
          suspended?: boolean
          tags?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cards_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_syncs: {
        Row: {
          created_at: string
          energy_level: number
          id: string
          reflection: string | null
          sync_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          energy_level: number
          id?: string
          reflection?: string | null
          sync_date?: string
          user_id: string
        }
        Update: {
          created_at?: string
          energy_level?: number
          id?: string
          reflection?: string | null
          sync_date?: string
          user_id?: string
        }
        Relationships: []
      }
      decks: {
        Row: {
          created_at: string
          easy_interval: number
          graduating_interval: number
          id: string
          learning_steps: string
          name: string
          new_per_day: number
          parent_id: string | null
          relearning_steps: string
          reviews_per_day: number
          starting_ease: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          easy_interval?: number
          graduating_interval?: number
          id?: string
          learning_steps?: string
          name: string
          new_per_day?: number
          parent_id?: string | null
          relearning_steps?: string
          reviews_per_day?: number
          starting_ease?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          easy_interval?: number
          graduating_interval?: number
          id?: string
          learning_steps?: string
          name?: string
          new_per_day?: number
          parent_id?: string | null
          relearning_steps?: string
          reviews_per_day?: number
          starting_ease?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "decks_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "decks"
            referencedColumns: ["id"]
          },
        ]
      }
      folders: {
        Row: {
          created_at: string
          id: string
          name: string
          parent_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          parent_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          parent_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "folders_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "folders"
            referencedColumns: ["id"]
          },
        ]
      }
      knowledge_items: {
        Row: {
          content: string | null
          created_at: string
          extracted_text: string | null
          file_url: string | null
          id: string
          item_type: string
          metadata: Json | null
          note_id: string | null
          original_url: string | null
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          item_type: string
          metadata?: Json | null
          note_id?: string | null
          original_url?: string | null
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string | null
          created_at?: string
          extracted_text?: string | null
          file_url?: string | null
          id?: string
          item_type?: string
          metadata?: Json | null
          note_id?: string | null
          original_url?: string | null
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "knowledge_items_note_id_fkey"
            columns: ["note_id"]
            isOneToOne: false
            referencedRelation: "notes"
            referencedColumns: ["id"]
          },
        ]
      }
      notes: {
        Row: {
          ai_generated_content: string | null
          content: string | null
          created_at: string
          folder_id: string | null
          id: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_generated_content?: string | null
          content?: string | null
          created_at?: string
          folder_id?: string | null
          id?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          ai_generated_content?: string | null
          content?: string | null
          created_at?: string
          folder_id?: string | null
          id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notes_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "folders"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      quiz_answers: {
        Row: {
          choice: number
          correct: boolean
          created_at: string
          id: string
          ms: number
          player_id: string
          points: number
          question_index: number
          room_id: string
        }
        ComputedFields: never
        Insert: {
          choice: number
          correct: boolean
          created_at?: string
          id?: string
          ms?: number
          player_id: string
          points?: number
          question_index: number
          room_id: string
        }
        Update: {
          choice?: number
          correct?: boolean
          created_at?: string
          id?: string
          ms?: number
          player_id?: string
          points?: number
          question_index?: number
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_answers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "quiz_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_answers_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "quiz_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_players: {
        Row: {
          answered: number
          id: string
          joined_at: string
          nickname: string
          room_id: string
          score: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          answered?: number
          id?: string
          joined_at?: string
          nickname: string
          room_id: string
          score?: number
          user_id: string
        }
        Update: {
          answered?: number
          id?: string
          joined_at?: string
          nickname?: string
          room_id?: string
          score?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_players_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "quiz_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_room_secrets: {
        Row: {
          answer_key: NonNullable<Json>
          room_id: string
        }
        ComputedFields: never
        Insert: {
          answer_key: NonNullable<Json>
          room_id: string
        }
        Update: {
          answer_key?: NonNullable<Json>
          room_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_room_secrets_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: true
            referencedRelation: "quiz_rooms"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_rooms: {
        Row: {
          code: string
          created_at: string
          current_index: number
          host_id: string
          id: string
          mode: string
          question_started_at: string | null
          questions: NonNullable<Json>
          reveal_index: number | null
          status: string
          title: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          current_index?: number
          host_id: string
          id?: string
          mode: string
          question_started_at?: string | null
          questions: NonNullable<Json>
          reveal_index?: number | null
          status?: string
          title: string
        }
        Update: {
          code?: string
          created_at?: string
          current_index?: number
          host_id?: string
          id?: string
          mode?: string
          question_started_at?: string | null
          questions?: NonNullable<Json>
          reveal_index?: number | null
          status?: string
          title?: string
        }
        Relationships: []
      }
      quizzes: {
        Row: {
          created_at: string
          id: string
          questions: NonNullable<Json>
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          questions?: NonNullable<Json>
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          questions?: NonNullable<Json>
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      review_logs: {
        Row: {
          card_id: string
          deck_id: string
          id: string
          interval_after: number
          interval_before: number
          rating: number
          reviewed_at: string
          state_before: string
          time_ms: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          deck_id: string
          id?: string
          interval_after?: number
          interval_before?: number
          rating: number
          reviewed_at?: string
          state_before: string
          time_ms?: number
          user_id: string
        }
        Update: {
          card_id?: string
          deck_id?: string
          id?: string
          interval_after?: number
          interval_before?: number
          rating?: number
          reviewed_at?: string
          state_before?: string
          time_ms?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_logs_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "cards"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_queue: {
        Row: {
          created_at: string
          data: NonNullable<Json>
          id: string
          operation: string
          record_id: string
          synced_at: string | null
          table_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data: NonNullable<Json>
          id?: string
          operation: string
          record_id: string
          synced_at?: string | null
          table_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: NonNullable<Json>
          id?: string
          operation?: string
          record_id?: string
          synced_at?: string | null
          table_name?: string
          user_id?: string
        }
        Relationships: []
      }
      tasks: {
        Row: {
          created_at: string
          due: string | null
          duration: number
          energy: number
          id: string
          quadrant: string
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          due?: string | null
          duration?: number
          energy?: number
          id?: string
          quadrant: string
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          due?: string | null
          duration?: number
          energy?: number
          id?: string
          quadrant?: string
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_progress: {
        Row: {
          created_at: string
          current_level: number
          current_xp: number
          id: string
          total_xp_earned: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_level?: number
          current_xp?: number
          id?: string
          total_xp_earned?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_level?: number
          current_xp?: number
          id?: string
          total_xp_earned?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_settings: {
        Row: {
          created_at: string
          gemini_api_key: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gemini_api_key?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          gemini_api_key?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      quiz_advance: { Args: { p_room: string }; Returns: undefined }
      quiz_answer: {
        Args: {
          p_choice: number
          p_index: number
          p_ms?: number
          p_room: string
        }
        Returns: {
          earned: number
          is_correct: boolean
          new_total: number
        }[]
      }
      quiz_create_room: {
        Args: {
          p_host_nickname?: string
          p_mode: string
          p_questions: Json
          p_title: string
        }
        Returns: {
          room_code: string
          room_id: string
        }[]
      }
      quiz_end: { Args: { p_room: string }; Returns: undefined }
      quiz_is_host: { Args: { p_room: string }; Returns: boolean }
      quiz_is_member: { Args: { p_room: string }; Returns: boolean }
      quiz_join: {
        Args: { p_code: string; p_nickname: string }
        Returns: string
      }
      quiz_now: { Args: Record<PropertyKey, never>; Returns: string }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
