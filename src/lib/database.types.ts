// Gerado a partir do schema do projeto `desafios-casal`.
// Para atualizar: npx supabase gen types typescript --linked > src/lib/database.types.ts
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '17.2'
  }
  public: {
    Tables: {
      activities: {
        Row: {
          category: Database['public']['Enums']['category']
          couple_id: string
          created_at: string
          duration_min: number | null
          id: string
          note: string | null
          proof_path: string
          reviewed_at: string | null
          status: Database['public']['Enums']['activity_status']
          user_id: string
        }
        Insert: {
          category: Database['public']['Enums']['category']
          couple_id: string
          created_at?: string
          duration_min?: number | null
          id?: string
          note?: string | null
          proof_path: string
          reviewed_at?: string | null
          status?: Database['public']['Enums']['activity_status']
          user_id: string
        }
        Update: {
          category?: Database['public']['Enums']['category']
          couple_id?: string
          created_at?: string
          duration_min?: number | null
          id?: string
          note?: string | null
          proof_path?: string
          reviewed_at?: string | null
          status?: Database['public']['Enums']['activity_status']
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'activities_couple_id_fkey'
            columns: ['couple_id']
            isOneToOne: false
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'activities_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      couples: {
        Row: {
          created_at: string
          id: string
          invite_code: string
        }
        Insert: {
          created_at?: string
          id?: string
          invite_code?: string
        }
        Update: {
          created_at?: string
          id?: string
          invite_code?: string
        }
        Relationships: []
      }
      goals: {
        Row: {
          category: Database['public']['Enums']['category']
          id: string
          season_start: string
          user_id: string
          weekly_target: number
        }
        Insert: {
          category: Database['public']['Enums']['category']
          id?: string
          season_start: string
          user_id: string
          weekly_target: number
        }
        Update: {
          category?: Database['public']['Enums']['category']
          id?: string
          season_start?: string
          user_id?: string
          weekly_target?: number
        }
        Relationships: [
          {
            foreignKeyName: 'goals_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      joker_uses: {
        Row: {
          category: Database['public']['Enums']['category']
          user_id: string
          week_start: string
        }
        Insert: {
          category: Database['public']['Enums']['category']
          user_id: string
          week_start: string
        }
        Update: {
          category?: Database['public']['Enums']['category']
          user_id?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: 'joker_uses_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          couple_id: string | null
          created_at: string
          display_name: string
          id: string
        }
        Insert: {
          couple_id?: string | null
          created_at?: string
          display_name: string
          id: string
        }
        Update: {
          couple_id?: string | null
          created_at?: string
          display_name?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'profiles_couple_id_fkey'
            columns: ['couple_id']
            isOneToOne: false
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
        ]
      }
      reactions: {
        Row: {
          activity_id: string
          emoji: string
          user_id: string
        }
        Insert: {
          activity_id: string
          emoji: string
          user_id: string
        }
        Update: {
          activity_id?: string
          emoji?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'reactions_activity_id_fkey'
            columns: ['activity_id']
            isOneToOne: false
            referencedRelation: 'activities'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reactions_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      weeks: {
        Row: {
          couple_id: string
          reward_text: string | null
          stake_text: string | null
          week_start: string
        }
        Insert: {
          couple_id: string
          reward_text?: string | null
          stake_text?: string | null
          week_start: string
        }
        Update: {
          couple_id?: string
          reward_text?: string | null
          stake_text?: string | null
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: 'weeks_couple_id_fkey'
            columns: ['couple_id']
            isOneToOne: false
            referencedRelation: 'couples'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      weekly_scores: {
        Row: {
          score: number | null
          user_id: string | null
          week_start: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'goals_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      create_couple: { Args: Record<PropertyKey, never>; Returns: string }
      current_week_start: { Args: Record<PropertyKey, never>; Returns: string }
      is_couple_member: { Args: { p_user: string }; Returns: boolean }
      join_couple: { Args: { p_code: string }; Returns: string }
      my_couple_id: { Args: Record<PropertyKey, never>; Returns: string }
      review_activity: {
        Args: {
          p_id: string
          p_status: Database['public']['Enums']['activity_status']
        }
        Returns: undefined
      }
      use_joker: {
        Args: { p_category: Database['public']['Enums']['category'] }
        Returns: undefined
      }
    }
    Enums: {
      activity_status: 'pending' | 'approved' | 'contested'
      category: 'gym' | 'study'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type PublicSchema = Database['public']

export type Tables<T extends keyof (PublicSchema['Tables'] & PublicSchema['Views'])> =
  (PublicSchema['Tables'] & PublicSchema['Views'])[T] extends { Row: infer R } ? R : never

export type Enums<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T]

export type Profile = Tables<'profiles'>
export type Couple = Tables<'couples'>
