export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type UserRole = "customer" | "brand" | "admin";
export type BrandStatus = "pending" | "under_review" | "approved" | "rejected" | "suspended";
export type ProductStatus = "draft" | "published" | "archived";
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded"
  | "failed";
export type PaymentStatus =
  "pending" | "authorized" | "paid" | "failed" | "refunded" | "partially_refunded";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          phone: string | null;
          avatar_url: string | null;
          role: UserRole;
          email_verified: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          email: string;
          full_name?: string | null;
          phone?: string | null;
          avatar_url?: string | null;
          role?: UserRole;
          email_verified?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      brands: {
        Row: {
          id: string;
          owner_id: string;
          brand_id: string;
          name: string;
          slug: string;
          description: string | null;
          logo_url: string | null;
          contact_name: string | null;
          contact_email: string;
          contact_phone: string | null;
          business_name: string | null;
          registration_number: string | null;
          country: string;
          status: BrandStatus;
          verified_at: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          owner_id: string;
          brand_id?: string;
          name: string;
          slug: string;
          description?: string | null;
          logo_url?: string | null;
          contact_name?: string | null;
          contact_email: string;
          contact_phone?: string | null;
          business_name?: string | null;
          registration_number?: string | null;
          country?: string;
          status?: BrandStatus;
          verified_at?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["brands"]["Insert"]>;
        Relationships: [];
      };
      brand_users: {
        Row: {
          id: string;
          brand_id: string;
          user_id: string;
          role: "owner" | "manager" | "editor";
          created_at: string;
        };
        Insert: {
          id?: string;
          brand_id: string;
          user_id: string;
          role?: "owner" | "manager" | "editor";
        };
        Update: Partial<Database["public"]["Tables"]["brand_users"]["Insert"]>;
        Relationships: [];
      };
      addresses: {
        Row: {
          id: string;
          profile_id: string;
          label: string;
          full_name: string;
          phone: string;
          street: string;
          suburb: string | null;
          city: string;
          province: string;
          postal_code: string;
          country: string;
          is_default: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          profile_id: string;
          label?: string;
          full_name: string;
          phone: string;
          street: string;
          suburb?: string | null;
          city: string;
          province: string;
          postal_code: string;
          country?: string;
          is_default?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["addresses"]["Insert"]>;
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string | null;
          image_url: string | null;
          display_order: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          description?: string | null;
          image_url?: string | null;
          display_order?: number;
          is_active?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["categories"]["Insert"]>;
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          brand_id: string;
          category_id: string;
          name: string;
          slug: string;
          description: string | null;
          short_description: string | null;
          price: number;
          compare_at_price: number | null;
          currency: string;
          status: ProductStatus;
          stock_quantity: number;
          is_featured: boolean;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          brand_id: string;
          category_id: string;
          name: string;
          slug: string;
          description?: string | null;
          short_description?: string | null;
          price: number;
          compare_at_price?: number | null;
          currency?: string;
          status?: ProductStatus;
          stock_quantity?: number;
          is_featured?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["products"]["Insert"]>;
        Relationships: [];
      };
      product_images: {
        Row: {
          id: string;
          product_id: string;
          url: string;
          alt_text: string | null;
          display_order: number;
          is_primary: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          url: string;
          alt_text?: string | null;
          display_order?: number;
          is_primary?: boolean;
        };
        Update: Partial<Database["public"]["Tables"]["product_images"]["Insert"]>;
        Relationships: [];
      };
      wishlists: {
        Row: {
          id: string;
          profile_id: string;
          product_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          product_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["wishlists"]["Insert"]>;
        Relationships: [];
      };
      cart_items: {
        Row: {
          id: string;
          profile_id: string;
          product_id: string;
          quantity: number;
          size: string | null;
          color: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          profile_id: string;
          product_id: string;
          quantity?: number;
          size?: string | null;
          color?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["cart_items"]["Insert"]>;
        Relationships: [];
      };
      orders: {
        Row: {
          id: string;
          customer_id: string;
          order_number: string;
          status: OrderStatus;
          subtotal: number;
          shipping_fee: number;
          discount_amount: number;
          total_amount: number;
          currency: string;
          shipping_address_id: string | null;
          billing_address_id: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          customer_id: string;
          order_number: string;
          status?: OrderStatus;
          subtotal?: number;
          shipping_fee?: number;
          discount_amount?: number;
          total_amount?: number;
          currency?: string;
          shipping_address_id?: string | null;
          billing_address_id?: string | null;
          notes?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["orders"]["Insert"]>;
        Relationships: [];
      };
      order_items: {
        Row: {
          id: string;
          order_id: string;
          product_id: string;
          quantity: number;
          unit_price: number;
          line_total: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          product_id: string;
          quantity: number;
          unit_price: number;
          line_total: number;
        };
        Update: Partial<Database["public"]["Tables"]["order_items"]["Insert"]>;
        Relationships: [];
      };
      payments: {
        Row: {
          id: string;
          order_id: string;
          provider: string;
          provider_reference: string | null;
          status: PaymentStatus;
          amount: number;
          currency: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          provider?: string;
          provider_reference?: string | null;
          status?: PaymentStatus;
          amount: number;
          currency?: string;
        };
        Update: Partial<Database["public"]["Tables"]["payments"]["Insert"]>;
        Relationships: [];
      };
      reviews: {
        Row: {
          id: string;
          product_id: string;
          user_id: string;
          rating: number;
          comment: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          user_id: string;
          rating: number;
          comment?: string | null;
        };
        Update: Partial<Database["public"]["Tables"]["reviews"]["Insert"]>;
        Relationships: [];
      };
    };
  };
}
