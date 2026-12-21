export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      app_config: {
        Row: {
          description: string | null;
          key: string;
          updated_at: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          description?: string | null;
          key: string;
          updated_at?: string;
          value: NonNullable<Json>;
        };
        Update: {
          description?: string | null;
          key?: string;
          updated_at?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      cleanups: {
        Row: {
          after_detections: Json | null;
          after_photo_path: string | null;
          after_severity: number | null;
          claimed_at: string;
          created_at: string;
          id: string;
          is_demo: boolean;
          site_id: string;
          status: Database["public"]["Enums"]["cleanup_status"];
          verification: Json | null;
          verified_at: string | null;
          volunteer_id: string;
        };
        ComputedFields: never;
        Insert: {
          after_detections?: Json | null;
          after_photo_path?: string | null;
          after_severity?: number | null;
          claimed_at?: string;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          site_id: string;
          status?: Database["public"]["Enums"]["cleanup_status"];
          verification?: Json | null;
          verified_at?: string | null;
          volunteer_id: string;
        };
        Update: {
          after_detections?: Json | null;
          after_photo_path?: string | null;
          after_severity?: number | null;
          claimed_at?: string;
          created_at?: string;
          id?: string;
          is_demo?: boolean;
          site_id?: string;
          status?: Database["public"]["Enums"]["cleanup_status"];
          verification?: Json | null;
          verified_at?: string | null;
          volunteer_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "cleanups_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      points_ledger: {
        Row: {
          created_at: string;
          delta: number;
          id: number;
          reason: Database["public"]["Enums"]["ledger_reason"];
          ref: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          delta: number;
          id?: never;
          reason: Database["public"]["Enums"]["ledger_reason"];
          ref?: string | null;
          user_id: string;
        };
        Update: {
          created_at?: string;
          delta?: number;
          id?: never;
          reason?: Database["public"]["Enums"]["ledger_reason"];
          ref?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          locale: string;
          points: number;
          role: Database["public"]["Enums"]["user_role"];
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id: string;
          locale?: string;
          points?: number;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          display_name?: string;
          id?: string;
          locale?: string;
          points?: number;
          role?: Database["public"]["Enums"]["user_role"];
        };
        Relationships: [];
      };
      report_flags: {
        Row: {
          created_at: string;
          reason: Database["public"]["Enums"]["flag_reason"];
          report_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          reason?: Database["public"]["Enums"]["flag_reason"];
          report_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          reason?: Database["public"]["Enums"]["flag_reason"];
          report_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "report_flags_report_id_fkey";
            columns: ["report_id"];
            isOneToOne: false;
            referencedRelation: "reports";
            referencedColumns: ["id"];
          },
        ];
      };
      reports: {
        Row: {
          accuracy_m: number | null;
          captured_at: string | null;
          created_at: string;
          detection_summary: NonNullable<Json>;
          detections: NonNullable<Json>;
          flag_count: number;
          hidden: boolean;
          id: string;
          is_demo: boolean;
          location: unknown;
          model_version: string;
          note: string | null;
          photo_height: number | null;
          photo_path: string;
          photo_width: number | null;
          severity_formula_version: string;
          severity_score: number | null;
          site_id: string;
          user_edited: boolean;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          accuracy_m?: number | null;
          captured_at?: string | null;
          created_at?: string;
          detection_summary?: NonNullable<Json>;
          detections?: NonNullable<Json>;
          flag_count?: number;
          hidden?: boolean;
          id?: string;
          is_demo?: boolean;
          location: unknown;
          model_version?: string;
          note?: string | null;
          photo_height?: number | null;
          photo_path: string;
          photo_width?: number | null;
          severity_formula_version?: string;
          severity_score?: number | null;
          site_id: string;
          user_edited?: boolean;
          user_id?: string | null;
        };
        Update: {
          accuracy_m?: number | null;
          captured_at?: string | null;
          created_at?: string;
          detection_summary?: NonNullable<Json>;
          detections?: NonNullable<Json>;
          flag_count?: number;
          hidden?: boolean;
          id?: string;
          is_demo?: boolean;
          location?: unknown;
          model_version?: string;
          note?: string | null;
          photo_height?: number | null;
          photo_path?: string;
          photo_width?: number | null;
          severity_formula_version?: string;
          severity_score?: number | null;
          site_id?: string;
          user_edited?: boolean;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "reports_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      site_confirmations: {
        Row: {
          created_at: string;
          site_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          site_id: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          site_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "site_confirmations_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      site_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          id: number;
          payload: NonNullable<Json>;
          site_id: string;
          type: Database["public"]["Enums"]["site_event_type"];
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          payload?: NonNullable<Json>;
          site_id: string;
          type: Database["public"]["Enums"]["site_event_type"];
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          id?: never;
          payload?: NonNullable<Json>;
          site_id?: string;
          type?: Database["public"]["Enums"]["site_event_type"];
        };
        Relationships: [
          {
            foreignKeyName: "site_events_site_id_fkey";
            columns: ["site_id"];
            isOneToOne: false;
            referencedRelation: "sites";
            referencedColumns: ["id"];
          },
        ];
      };
      sites: {
        Row: {
          cleaned_at: string | null;
          confirmation_count: number;
          created_at: string;
          first_reported_at: string;
          hidden: boolean;
          id: string;
          is_demo: boolean;
          last_reported_at: string;
          location: unknown;
          priority_breakdown: NonNullable<Json>;
          priority_score: number;
          recurrence_count: number;
          report_count: number;
          severity_level: number;
          severity_score: number;
          status: Database["public"]["Enums"]["site_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cleaned_at?: string | null;
          confirmation_count?: number;
          created_at?: string;
          first_reported_at?: string;
          hidden?: boolean;
          id?: string;
          is_demo?: boolean;
          last_reported_at?: string;
          location: unknown;
          priority_breakdown?: NonNullable<Json>;
          priority_score?: number;
          recurrence_count?: number;
          report_count?: number;
          severity_level?: number;
          severity_score?: number;
          status?: Database["public"]["Enums"]["site_status"];
          updated_at?: string;
        };
        Update: {
          cleaned_at?: string | null;
          confirmation_count?: number;
          created_at?: string;
          first_reported_at?: string;
          hidden?: boolean;
          id?: string;
          is_demo?: boolean;
          last_reported_at?: string;
          location?: unknown;
          priority_breakdown?: NonNullable<Json>;
          priority_score?: number;
          recurrence_count?: number;
          report_count?: number;
          severity_level?: number;
          severity_score?: number;
          status?: Database["public"]["Enums"]["site_status"];
          updated_at?: string;
        };
        Relationships: [];
      };
      waste_classes: {
        Row: {
          created_at: string;
          estimated_weight_kg: number;
          hazardous: boolean;
          is_placeholder: boolean;
          label_ar: string;
          label_en: string;
          label_fr: string;
          slug: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          estimated_weight_kg: number;
          hazardous?: boolean;
          is_placeholder?: boolean;
          label_ar: string;
          label_en: string;
          label_fr: string;
          slug: string;
        };
        Update: {
          created_at?: string;
          estimated_weight_kg?: number;
          hazardous?: boolean;
          is_placeholder?: boolean;
          label_ar?: string;
          label_en?: string;
          label_fr?: string;
          slug?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      public_profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          display_name: string;
          id: string;
          points: number;
          role: Database["public"]["Enums"]["user_role"];
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string | null;
          display_name?: string | null;
          id?: string | null;
          points?: number | null;
          role?: Database["public"]["Enums"]["user_role"] | null;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string | null;
          display_name?: string | null;
          id?: string | null;
          points?: number | null;
          role?: Database["public"]["Enums"]["user_role"] | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      assert_own_photo: { Args: { p_bucket: string; p_path: string }; Returns: undefined };
      award_points: {
        Args: {
          p_delta?: number;
          p_reason: Database["public"]["Enums"]["ledger_reason"];
          p_ref: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      check_report_rate_limit: { Args: { p_uid: string }; Returns: undefined };
      claim_site: { Args: { p_site_id: string }; Returns: Json };
      compute_priority: { Args: { p_site_id: string }; Returns: Json };
      compute_severity: { Args: { p_detections: Json }; Returns: Json };
      config_json: { Args: { p_default: Json; p_key: string }; Returns: Json };
      config_numeric: { Args: { p_default: number; p_key: string }; Returns: number };
      confirm_site: { Args: { p_site_id: string }; Returns: Json };
      flag_report: {
        Args: { p_reason?: Database["public"]["Enums"]["flag_reason"]; p_report_id: string };
        Returns: Json;
      };
      health: { Args: Record<PropertyKey, never>; Returns: Json };
      impact_stats: { Args: { p_include_demo?: boolean }; Returns: Json };
      is_moderator: { Args: Record<PropertyKey, never>; Returns: boolean };
      moderator_set_report_hidden: {
        Args: { p_hidden: boolean; p_report_id: string };
        Returns: Json;
      };
      moderator_set_site_hidden: { Args: { p_hidden: boolean; p_site_id: string }; Returns: Json };
      nearby_sites: {
        Args: {
          p_lat: number;
          p_limit?: number;
          p_lng: number;
          p_radius_m?: number;
          p_severity_min?: number;
          p_status?: Database["public"]["Enums"]["site_status"];
        };
        Returns: {
          confirmation_count: number;
          distance_m: number;
          geojson: Json;
          id: string;
          is_demo: boolean;
          last_reported_at: string;
          lat: number;
          lng: number;
          priority_score: number;
          recurrence_count: number;
          report_count: number;
          severity_level: number;
          severity_score: number;
          status: Database["public"]["Enums"]["site_status"];
        }[];
      };
      recompute_site: { Args: { p_site_id: string }; Returns: Json };
      severity_level_for_score: { Args: { p_score: number }; Returns: number };
      site_detail: { Args: { p_site_id: string }; Returns: Json };
      sites_in_bbox: {
        Args: {
          p_limit?: number;
          p_max_lat: number;
          p_max_lng: number;
          p_min_lat: number;
          p_min_lng: number;
          p_severity_min?: number;
          p_status?: Database["public"]["Enums"]["site_status"];
        };
        Returns: {
          confirmation_count: number;
          geojson: Json;
          id: string;
          is_demo: boolean;
          last_reported_at: string;
          lat: number;
          lng: number;
          priority_score: number;
          recurrence_count: number;
          report_count: number;
          severity_level: number;
          severity_score: number;
          status: Database["public"]["Enums"]["site_status"];
        }[];
      };
      submit_cleanup: {
        Args: { p_after_detections: Json; p_after_photo_path: string; p_cleanup_id: string };
        Returns: Json;
      };
      submit_report: {
        Args: {
          p_accuracy_m: number;
          p_captured_at?: string;
          p_detections: Json;
          p_lat: number;
          p_lng: number;
          p_model_version?: string;
          p_note?: string;
          p_photo_height: number;
          p_photo_path: string;
          p_photo_width: number;
          p_user_edited?: boolean;
        };
        Returns: Json;
      };
      validate_detections: { Args: { p_detections: Json }; Returns: undefined };
    };
    Enums: {
      cleanup_status: "claimed" | "submitted" | "verified" | "rejected" | "expired";
      flag_reason: "spam" | "fake" | "duplicate" | "inappropriate" | "other";
      ledger_reason:
        | "report_submitted"
        | "site_confirmed"
        | "cleanup_claimed"
        | "cleanup_verified"
        | "moderation_adjustment";
      site_event_type:
        | "reported"
        | "confirmed"
        | "verified"
        | "claimed"
        | "cleanup_submitted"
        | "cleaned"
        | "rejected"
        | "reopened"
        | "hidden"
        | "unhidden"
        | "flagged";
      site_status: "reported" | "verified" | "claimed" | "cleaned" | "rejected";
      user_role: "citizen" | "volunteer" | "moderator" | "admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      cleanup_status: ["claimed", "submitted", "verified", "rejected", "expired"],
      flag_reason: ["spam", "fake", "duplicate", "inappropriate", "other"],
      ledger_reason: [
        "report_submitted",
        "site_confirmed",
        "cleanup_claimed",
        "cleanup_verified",
        "moderation_adjustment",
      ],
      site_event_type: [
        "reported",
        "confirmed",
        "verified",
        "claimed",
        "cleanup_submitted",
        "cleaned",
        "rejected",
        "reopened",
        "hidden",
        "unhidden",
        "flagged",
      ],
      site_status: ["reported", "verified", "claimed", "cleaned", "rejected"],
      user_role: ["citizen", "volunteer", "moderator", "admin"],
    },
  },
} as const;
