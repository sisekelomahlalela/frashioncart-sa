export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          role: string;
          first_name: string;
          last_name: string;
          full_name: string;
          phone: string | null;
          avatar_url: string | null;
          is_active: boolean;
          brand_name: string | null;
          brand_location: string | null;
          brand_tagline: string | null;
          brand_status: string | null;
          seller_status: string | null;
          seller_profile_id: string | null;
          seller_application_id: string | null;
          seller_application_status: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          role?: string;
          first_name?: string;
          last_name?: string;
          full_name?: string;
          phone?: string | null;
          avatar_url?: string | null;
          is_active?: boolean;
          brand_name?: string | null;
          brand_location?: string | null;
          brand_tagline?: string | null;
          brand_status?: string | null;
          seller_status?: string | null;
          seller_profile_id?: string | null;
          seller_application_id?: string | null;
          seller_application_status?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      seller_applications: {
        Row: {
          id: string;
          user_id: string;
          application_number: string;
          status: string;
          seller_type: string;
          country: string;
          personal_details: Json;
          business_details: Json;
          store_details: Json;
          action_required_reason: string | null;
          rejection_reason: string | null;
          submitted_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          user_id: string;
          application_number?: string;
          status?: string;
          seller_type?: string;
          country?: string;
          personal_details?: Json;
          business_details?: Json;
          store_details?: Json;
          action_required_reason?: string | null;
          rejection_reason?: string | null;
          submitted_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["seller_applications"]["Insert"]>;
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name: string;
          brand: string;
          brand_slug: string;
          price: number;
          sale_price_override: number | null;
          category: string;
          categories: string[] | null;
          gender: string;
          sizes: string[];
          colors: Json;
          tags: string[] | null;
          image: string;
          images: string[] | null;
          stock: number;
          description: string;
          owner_id: string;
          status: string;
          is_new: boolean;
          trending: boolean;
          rating: number | null;
          discount_pct: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          brand: string;
          brand_slug: string;
          price: number;
          sale_price_override?: number | null;
          category: string;
          categories?: string[] | null;
          gender: string;
          sizes: string[];
          colors: Json;
          tags?: string[] | null;
          image: string;
          images?: string[] | null;
          stock?: number;
          description: string;
          owner_id: string;
          status?: string;
          is_new?: boolean;
          trending?: boolean;
          rating?: number | null;
          discount_pct?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          order_number: string;
          customer_id: string;
          customer_name: string;
          customer_email: string;
          shipping_address: Json;
          payment_method: string;
          payment_status: string;
          status: string;
          subtotal: number;
          shipping_fee: number;
          discount_amount: number;
          total_amount: number;
          coupon_code: string | null;
          notes: string | null;
          placed_at: string;
        };
        Insert: {
          id: string;
          order_number: string;
          customer_id: string;
          customer_name: string;
          customer_email: string;
          shipping_address: Json;
          payment_method: string;
          payment_status?: string;
          status?: string;
          subtotal: number;
          shipping_fee: number;
          discount_amount?: number;
          total_amount: number;
          coupon_code?: string | null;
          notes?: string | null;
          placed_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Insert"]>;
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          seller_id: string;
          brand_name: string;
          brand_slug: string;
          product_id: string;
          product_name: string;
          product_image: string;
          size: string | null;
          color: string | null;
          unit_price: number;
          quantity: number;
          line_total: number;
          commission_rate: number;
          commission_amount: number;
          seller_earning: number;
          status: string;
          carrier: string | null;
          tracking_number: string | null;
          shipped_at: string | null;
          delivered_at: string | null;
        };
        Insert: {
          id: string;
          order_id: string;
          seller_id: string;
          brand_name: string;
          brand_slug: string;
          product_id: string;
          product_name: string;
          product_image: string;
          size?: string | null;
          color?: string | null;
          unit_price: number;
          quantity: number;
          line_total: number;
          commission_rate?: number;
          commission_amount?: number;
          seller_earning?: number;
          status?: string;
          carrier?: string | null;
          tracking_number?: string | null;
          shipped_at?: string | null;
          delivered_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["order_items"]["Insert"]>;
        Relationships: [];
      };
      return_requests: {
        Row: {
          id: string;
          return_number: string;
          order_id: string;
          order_number: string;
          customer_id: string;
          product_id: string;
          product_name: string;
          product_image: string;
          brand_name: string;
          size: string | null;
          color: string | null;
          quantity: number;
          reason: string;
          notes: string | null;
          status: string;
          refund_amount: number;
          requested_at: string;
          courier: string | null;
          waybill_number: string | null;
        };
        Insert: {
          id: string;
          return_number: string;
          order_id: string;
          order_number: string;
          customer_id: string;
          product_id: string;
          product_name: string;
          product_image: string;
          brand_name: string;
          size?: string | null;
          color?: string | null;
          quantity?: number;
          reason: string;
          notes?: string | null;
          status?: string;
          refund_amount: number;
          requested_at?: string;
          courier?: string | null;
          waybill_number?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["return_requests"]["Insert"]>;
        Relationships: [];
      };
      product_reviews: {
        Row: {
          id: string;
          product_id: string;
          customer_id: string;
          customer_name: string;
          rating: number;
          title: string | null;
          body: string | null;
          verified_purchase: boolean;
          status: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          customer_id: string;
          customer_name: string;
          rating: number;
          title?: string | null;
          body?: string | null;
          verified_purchase?: boolean;
          status?: string;
          created_at?: string;
        };
        Update: Partial<Database["public"]["Tables"]["product_reviews"]["Insert"]>;
        Relationships: [];
      };
      admin_audit_logs: {
        Row: {
          id: string;
          timestamp: string;
          actor_id: string;
          actor_email: string;
          actor_name: string;
          actor_role: string;
          category: string;
          action: string;
          target_id: string | null;
          target_name: string | null;
          details: string;
          ip_address: string | null;
        };
        Insert: {
          id?: string;
          timestamp?: string;
          actor_id: string;
          actor_email: string;
          actor_name: string;
          actor_role: string;
          category: string;
          action: string;
          target_id?: string | null;
          target_name?: string | null;
          details: string;
          ip_address?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["admin_audit_logs"]["Insert"]>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
