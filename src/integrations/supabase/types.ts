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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          branch_id: string | null
          car_id: string | null
          created_at: string
          customer_email: string | null
          customer_name: string
          customer_phone: string
          id: string
          message: string | null
          preferred_date: string | null
          status: string
          updated_at: string
        }
        Insert: {
          branch_id?: string | null
          car_id?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name: string
          customer_phone: string
          id?: string
          message?: string | null
          preferred_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          branch_id?: string | null
          car_id?: string | null
          created_at?: string
          customer_email?: string | null
          customer_name?: string
          customer_phone?: string
          id?: string
          message?: string | null
          preferred_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance: {
        Row: {
          branch_id: string | null
          check_in: string | null
          check_out: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          hours_worked: number | null
          id: string
          notes: string | null
          status: string
          updated_at: string
          work_date: string
        }
        Insert: {
          branch_id?: string | null
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          hours_worked?: number | null
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string
          work_date?: string
        }
        Update: {
          branch_id?: string | null
          check_in?: string | null
          check_out?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          hours_worked?: number | null
          id?: string
          notes?: string | null
          status?: string
          updated_at?: string
          work_date?: string
        }
        Relationships: []
      }
      auction_purchases: {
        Row: {
          arrival_condition: string | null
          auction_date: string | null
          branch_id: string | null
          buyer_premium: number
          car_id: string | null
          code: string | null
          container_number: string | null
          created_at: string
          created_by: string | null
          current_stage: string
          customs_agent: string | null
          customs_clearance_date: string | null
          customs_fees: number
          delivered_date: string | null
          delivery_cost: number
          estimated_arrival: string | null
          gate_fee: number
          id: string
          insurance_cost: number
          lot_number: string | null
          notes: string | null
          other_fees: number
          payment_date: string | null
          payment_method: string | null
          payment_proof_path: string | null
          payment_status: string
          pickup_date: string | null
          port_arrival_date: string | null
          port_fees: number
          port_name: string | null
          shipping_company: string | null
          shipping_cost: number
          source_id: string | null
          title_received_date: string | null
          tracking_number: string | null
          transport_company: string | null
          transport_cost: number
          updated_at: string
          winning_bid: number
        }
        Insert: {
          arrival_condition?: string | null
          auction_date?: string | null
          branch_id?: string | null
          buyer_premium?: number
          car_id?: string | null
          code?: string | null
          container_number?: string | null
          created_at?: string
          created_by?: string | null
          current_stage?: string
          customs_agent?: string | null
          customs_clearance_date?: string | null
          customs_fees?: number
          delivered_date?: string | null
          delivery_cost?: number
          estimated_arrival?: string | null
          gate_fee?: number
          id?: string
          insurance_cost?: number
          lot_number?: string | null
          notes?: string | null
          other_fees?: number
          payment_date?: string | null
          payment_method?: string | null
          payment_proof_path?: string | null
          payment_status?: string
          pickup_date?: string | null
          port_arrival_date?: string | null
          port_fees?: number
          port_name?: string | null
          shipping_company?: string | null
          shipping_cost?: number
          source_id?: string | null
          title_received_date?: string | null
          tracking_number?: string | null
          transport_company?: string | null
          transport_cost?: number
          updated_at?: string
          winning_bid?: number
        }
        Update: {
          arrival_condition?: string | null
          auction_date?: string | null
          branch_id?: string | null
          buyer_premium?: number
          car_id?: string | null
          code?: string | null
          container_number?: string | null
          created_at?: string
          created_by?: string | null
          current_stage?: string
          customs_agent?: string | null
          customs_clearance_date?: string | null
          customs_fees?: number
          delivered_date?: string | null
          delivery_cost?: number
          estimated_arrival?: string | null
          gate_fee?: number
          id?: string
          insurance_cost?: number
          lot_number?: string | null
          notes?: string | null
          other_fees?: number
          payment_date?: string | null
          payment_method?: string | null
          payment_proof_path?: string | null
          payment_status?: string
          pickup_date?: string | null
          port_arrival_date?: string | null
          port_fees?: number
          port_name?: string | null
          shipping_company?: string | null
          shipping_cost?: number
          source_id?: string | null
          title_received_date?: string | null
          tracking_number?: string | null
          transport_company?: string | null
          transport_cost?: number
          updated_at?: string
          winning_bid?: number
        }
        Relationships: [
          {
            foreignKeyName: "auction_purchases_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auction_purchases_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "auction_sources"
            referencedColumns: ["id"]
          },
        ]
      }
      auction_sources: {
        Row: {
          account_number: string | null
          code: string | null
          contact_email: string | null
          contact_person: string | null
          contact_phone: string | null
          country: string | null
          created_at: string
          id: string
          is_active: boolean
          name: string
          notes: string | null
          rating: number | null
          updated_at: string
          website: string | null
        }
        Insert: {
          account_number?: string | null
          code?: string | null
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          notes?: string | null
          rating?: number | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          account_number?: string | null
          code?: string | null
          contact_email?: string | null
          contact_person?: string | null
          contact_phone?: string | null
          country?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          notes?: string | null
          rating?: number | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      branches: {
        Row: {
          country: string
          created_at: string
          currency: string
          id: string
          name: string
        }
        Insert: {
          country: string
          created_at?: string
          currency?: string
          id?: string
          name: string
        }
        Update: {
          country?: string
          created_at?: string
          currency?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      budgets: {
        Row: {
          amount: number
          branch_id: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          id: string
          notes: string | null
          period: string
          period_start: string
          updated_at: string
        }
        Insert: {
          amount?: number
          branch_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          period: string
          period_start: string
          updated_at?: string
        }
        Update: {
          amount?: number
          branch_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          notes?: string | null
          period?: string
          period_start?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "business_expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      business_expense_categories: {
        Row: {
          created_at: string
          group_name: string
          id: string
          is_default: boolean
          name: string
        }
        Insert: {
          created_at?: string
          group_name?: string
          id?: string
          is_default?: boolean
          name: string
        }
        Update: {
          created_at?: string
          group_name?: string
          id?: string
          is_default?: boolean
          name?: string
        }
        Relationships: []
      }
      business_expenses: {
        Row: {
          amount: number
          branch_id: string | null
          category_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          description: string | null
          expense_date: string
          id: string
          is_recurring: boolean
          next_due_date: string | null
          payment_method: string
          receipt_path: string | null
          receipt_url: string | null
          recurring_frequency: string | null
          sub_category: string | null
          updated_at: string
        }
        Insert: {
          amount?: number
          branch_id?: string | null
          category_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          id?: string
          is_recurring?: boolean
          next_due_date?: string | null
          payment_method?: string
          receipt_path?: string | null
          receipt_url?: string | null
          recurring_frequency?: string | null
          sub_category?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          branch_id?: string | null
          category_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          id?: string
          is_recurring?: boolean
          next_due_date?: string | null
          payment_method?: string
          receipt_path?: string | null
          receipt_url?: string | null
          recurring_frequency?: string | null
          sub_category?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "business_expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      business_settings: {
        Row: {
          address: string | null
          branch_id: string | null
          business_name: string
          created_at: string
          email: string | null
          footer_message: string | null
          id: string
          logo_url: string | null
          phone: string | null
          terms: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          branch_id?: string | null
          business_name?: string
          created_at?: string
          email?: string | null
          footer_message?: string | null
          id?: string
          logo_url?: string | null
          phone?: string | null
          terms?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          branch_id?: string | null
          business_name?: string
          created_at?: string
          email?: string | null
          footer_message?: string | null
          id?: string
          logo_url?: string | null
          phone?: string | null
          terms?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      car_expenses: {
        Row: {
          amount: number
          car_id: string
          category_id: string | null
          created_at: string
          created_by: string | null
          description: string | null
          expense_date: string
          id: string
        }
        Insert: {
          amount?: number
          car_id: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          id?: string
        }
        Update: {
          amount?: number
          car_id?: string
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          expense_date?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "car_expenses_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "car_expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      car_images: {
        Row: {
          car_id: string
          created_at: string
          id: string
          image_url: string
          is_primary: boolean
          storage_path: string | null
        }
        Insert: {
          car_id: string
          created_at?: string
          id?: string
          image_url: string
          is_primary?: boolean
          storage_path?: string | null
        }
        Update: {
          car_id?: string
          created_at?: string
          id?: string
          image_url?: string
          is_primary?: boolean
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "car_images_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
        ]
      }
      cars: {
        Row: {
          arrival_date: string | null
          auction_source: string | null
          branch_id: string
          code: string | null
          color: string | null
          condition: Database["public"]["Enums"]["car_condition"]
          created_at: string
          created_by: string | null
          engine_type: string | null
          id: string
          internal_notes: string | null
          make: string
          mileage: number | null
          minimum_price: number | null
          model: string
          notes: string | null
          purchase_price: number
          selling_price: number | null
          shipping_details: string | null
          status: Database["public"]["Enums"]["car_status"]
          title_type: Database["public"]["Enums"]["title_type"]
          transmission: string | null
          updated_at: string
          vin: string | null
          year: number
        }
        Insert: {
          arrival_date?: string | null
          auction_source?: string | null
          branch_id: string
          code?: string | null
          color?: string | null
          condition?: Database["public"]["Enums"]["car_condition"]
          created_at?: string
          created_by?: string | null
          engine_type?: string | null
          id?: string
          internal_notes?: string | null
          make: string
          mileage?: number | null
          minimum_price?: number | null
          model: string
          notes?: string | null
          purchase_price?: number
          selling_price?: number | null
          shipping_details?: string | null
          status?: Database["public"]["Enums"]["car_status"]
          title_type?: Database["public"]["Enums"]["title_type"]
          transmission?: string | null
          updated_at?: string
          vin?: string | null
          year: number
        }
        Update: {
          arrival_date?: string | null
          auction_source?: string | null
          branch_id?: string
          code?: string | null
          color?: string | null
          condition?: Database["public"]["Enums"]["car_condition"]
          created_at?: string
          created_by?: string | null
          engine_type?: string | null
          id?: string
          internal_notes?: string | null
          make?: string
          mileage?: number | null
          minimum_price?: number | null
          model?: string
          notes?: string | null
          purchase_price?: number
          selling_price?: number | null
          shipping_details?: string | null
          status?: Database["public"]["Enums"]["car_status"]
          title_type?: Database["public"]["Enums"]["title_type"]
          transmission?: string | null
          updated_at?: string
          vin?: string | null
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "cars_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          deleted_at: string | null
          email: string | null
          full_name: string
          id: string
          national_id: string | null
          notes: string | null
          phone: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          full_name: string
          id?: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          deleted_at?: string | null
          email?: string | null
          full_name?: string
          id?: string
          national_id?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      document_categories: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          admin_only: boolean
          branch_id: string | null
          car_id: string | null
          category: string
          category_id: string | null
          code: string | null
          created_at: string
          customer_id: string | null
          description: string | null
          expiry_date: string | null
          id: string
          issue_date: string | null
          issuing_authority: string | null
          mime_type: string | null
          name: string
          size_bytes: number | null
          storage_path: string
          tags: string[]
          uploaded_by: string | null
        }
        Insert: {
          admin_only?: boolean
          branch_id?: string | null
          car_id?: string | null
          category?: string
          category_id?: string | null
          code?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          expiry_date?: string | null
          id?: string
          issue_date?: string | null
          issuing_authority?: string | null
          mime_type?: string | null
          name: string
          size_bytes?: number | null
          storage_path: string
          tags?: string[]
          uploaded_by?: string | null
        }
        Update: {
          admin_only?: boolean
          branch_id?: string | null
          car_id?: string | null
          category?: string
          category_id?: string | null
          code?: string | null
          created_at?: string
          customer_id?: string | null
          description?: string | null
          expiry_date?: string | null
          id?: string
          issue_date?: string | null
          issuing_authority?: string | null
          mime_type?: string | null
          name?: string
          size_bytes?: number | null
          storage_path?: string
          tags?: string[]
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "document_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_documents: {
        Row: {
          branch_id: string | null
          category: string
          created_at: string
          employee_id: string
          expiry_date: string | null
          id: string
          mime_type: string | null
          name: string
          size_bytes: number | null
          storage_path: string
          uploaded_by: string | null
        }
        Insert: {
          branch_id?: string | null
          category?: string
          created_at?: string
          employee_id: string
          expiry_date?: string | null
          id?: string
          mime_type?: string | null
          name: string
          size_bytes?: number | null
          storage_path: string
          uploaded_by?: string | null
        }
        Update: {
          branch_id?: string | null
          category?: string
          created_at?: string
          employee_id?: string
          expiry_date?: string | null
          id?: string
          mime_type?: string | null
          name?: string
          size_bytes?: number | null
          storage_path?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      employees: {
        Row: {
          address: string | null
          avatar_url: string | null
          bank_account: string | null
          bank_name: string | null
          base_salary: number
          branch_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          department: string | null
          email: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          employment_type: string
          full_name: string
          hire_date: string
          id: string
          national_id: string | null
          notes: string | null
          pay_frequency: string
          phone: string | null
          position: string | null
          status: string
          termination_date: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          address?: string | null
          avatar_url?: string | null
          bank_account?: string | null
          bank_name?: string | null
          base_salary?: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_type?: string
          full_name: string
          hire_date?: string
          id?: string
          national_id?: string | null
          notes?: string | null
          pay_frequency?: string
          phone?: string | null
          position?: string | null
          status?: string
          termination_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          address?: string | null
          avatar_url?: string | null
          bank_account?: string | null
          bank_name?: string | null
          base_salary?: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          department?: string | null
          email?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          employment_type?: string
          full_name?: string
          hire_date?: string
          id?: string
          national_id?: string | null
          notes?: string | null
          pay_frequency?: string
          phone?: string | null
          position?: string | null
          status?: string
          termination_date?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          created_at: string
          id: string
          is_default: boolean
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_default?: boolean
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          is_default?: boolean
          name?: string
        }
        Relationships: []
      }
      installment_payments: {
        Row: {
          amount_due: number
          amount_paid: number
          created_at: string
          due_date: string
          id: string
          notes: string | null
          paid_date: string | null
          payment_method: string | null
          payment_number: number
          plan_id: string
          proof_path: string | null
          proof_url: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount_due?: number
          amount_paid?: number
          created_at?: string
          due_date: string
          id?: string
          notes?: string | null
          paid_date?: string | null
          payment_method?: string | null
          payment_number: number
          plan_id: string
          proof_path?: string | null
          proof_url?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount_due?: number
          amount_paid?: number
          created_at?: string
          due_date?: string
          id?: string
          notes?: string | null
          paid_date?: string | null
          payment_method?: string | null
          payment_number?: number
          plan_id?: string
          proof_path?: string | null
          proof_url?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      installment_plans: {
        Row: {
          branch_id: string
          car_id: string
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          down_payment: number
          financed_amount: number
          first_due_date: string
          frequency: string
          id: string
          notes: string | null
          num_installments: number
          sale_id: string
          status: string
          total_price: number
          updated_at: string
        }
        Insert: {
          branch_id: string
          car_id: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          down_payment?: number
          financed_amount?: number
          first_due_date: string
          frequency?: string
          id?: string
          notes?: string | null
          num_installments?: number
          sale_id: string
          status?: string
          total_price?: number
          updated_at?: string
        }
        Update: {
          branch_id?: string
          car_id?: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          down_payment?: number
          financed_amount?: number
          first_due_date?: string
          frequency?: string
          id?: string
          notes?: string | null
          num_installments?: number
          sale_id?: string
          status?: string
          total_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          amount_paid: number
          balance: number
          branch_id: string | null
          car_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          currency: string
          customer_id: string | null
          due_date: string | null
          id: string
          installment_payment_id: string | null
          installment_plan_id: string | null
          issued_at: string
          notes: string | null
          repair_id: string | null
          sale_id: string | null
          snapshot: Json
          status: string
          type: string
          updated_at: string
        }
        Insert: {
          amount?: number
          amount_paid?: number
          balance?: number
          branch_id?: string | null
          car_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          due_date?: string | null
          id?: string
          installment_payment_id?: string | null
          installment_plan_id?: string | null
          issued_at?: string
          notes?: string | null
          repair_id?: string | null
          sale_id?: string | null
          snapshot?: Json
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          amount_paid?: number
          balance?: number
          branch_id?: string | null
          car_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          currency?: string
          customer_id?: string | null
          due_date?: string | null
          id?: string
          installment_payment_id?: string | null
          installment_plan_id?: string | null
          issued_at?: string
          notes?: string | null
          repair_id?: string | null
          sale_id?: string | null
          snapshot?: Json
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      leave_requests: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          branch_id: string | null
          created_at: string
          created_by: string | null
          days: number | null
          decision_notes: string | null
          employee_id: string
          end_date: string
          id: string
          leave_type: string
          reason: string | null
          start_date: string
          status: string
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          days?: number | null
          decision_notes?: string | null
          employee_id: string
          end_date: string
          id?: string
          leave_type?: string
          reason?: string | null
          start_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          branch_id?: string | null
          created_at?: string
          created_by?: string | null
          days?: number | null
          decision_notes?: string | null
          employee_id?: string
          end_date?: string
          id?: string
          leave_type?: string
          reason?: string | null
          start_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      performance_notes: {
        Row: {
          body: string | null
          branch_id: string | null
          category: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          id: string
          note_date: string
          rating: number | null
          title: string
          updated_at: string
        }
        Insert: {
          body?: string | null
          branch_id?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          id?: string
          note_date?: string
          rating?: number | null
          title: string
          updated_at?: string
        }
        Update: {
          body?: string | null
          branch_id?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          id?: string
          note_date?: string
          rating?: number | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          branch_id: string | null
          created_at: string
          default_branch_id: string | null
          email: string | null
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          branch_id?: string | null
          created_at?: string
          default_branch_id?: string | null
          email?: string | null
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          branch_id?: string | null
          created_at?: string
          default_branch_id?: string | null
          email?: string | null
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_default_branch_id_fkey"
            columns: ["default_branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
        ]
      }
      receipts: {
        Row: {
          amount_paid: number
          balance_remaining: number
          branch_id: string | null
          code: string | null
          created_at: string
          id: string
          issued_at: string
          sale_id: string
          snapshot: Json
        }
        Insert: {
          amount_paid?: number
          balance_remaining?: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          id?: string
          issued_at?: string
          sale_id: string
          snapshot?: Json
        }
        Update: {
          amount_paid?: number
          balance_remaining?: number
          branch_id?: string | null
          code?: string | null
          created_at?: string
          id?: string
          issued_at?: string
          sale_id?: string
          snapshot?: Json
        }
        Relationships: [
          {
            foreignKeyName: "receipts_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      repairs: {
        Row: {
          car_id: string
          category: string | null
          code: string | null
          created_at: string
          created_by: string | null
          id: string
          images: Json
          issue_description: string
          labor_cost: number
          mechanic_name: string | null
          notes: string | null
          parts_cost: number
          parts_used: string | null
          repair_date: string
          status: string
          total_cost: number | null
          updated_at: string
        }
        Insert: {
          car_id: string
          category?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          images?: Json
          issue_description: string
          labor_cost?: number
          mechanic_name?: string | null
          notes?: string | null
          parts_cost?: number
          parts_used?: string | null
          repair_date?: string
          status?: string
          total_cost?: number | null
          updated_at?: string
        }
        Update: {
          car_id?: string
          category?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          images?: Json
          issue_description?: string
          labor_cost?: number
          mechanic_name?: string | null
          notes?: string | null
          parts_cost?: number
          parts_used?: string | null
          repair_date?: string
          status?: string
          total_cost?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "repairs_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
        ]
      }
      salary_payments: {
        Row: {
          basic_salary: number
          bonuses: number
          branch_id: string | null
          business_expense_id: string | null
          code: string | null
          created_at: string
          created_by: string | null
          deductions: number
          employee_id: string
          id: string
          net_pay: number
          notes: string | null
          payment_date: string
          payment_method: string
          period_end: string
          period_start: string
          status: string
          updated_at: string
        }
        Insert: {
          basic_salary?: number
          bonuses?: number
          branch_id?: string | null
          business_expense_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          deductions?: number
          employee_id: string
          id?: string
          net_pay?: number
          notes?: string | null
          payment_date?: string
          payment_method?: string
          period_end: string
          period_start: string
          status?: string
          updated_at?: string
        }
        Update: {
          basic_salary?: number
          bonuses?: number
          branch_id?: string | null
          business_expense_id?: string | null
          code?: string | null
          created_at?: string
          created_by?: string | null
          deductions?: number
          employee_id?: string
          id?: string
          net_pay?: number
          notes?: string | null
          payment_date?: string
          payment_method?: string
          period_end?: string
          period_start?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      sales: {
        Row: {
          branch_id: string
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          car_id: string
          code: string | null
          created_at: string
          created_by: string | null
          customer_id: string | null
          discount: number
          final_price: number | null
          id: string
          notes: string | null
          payment_method: Database["public"]["Enums"]["payment_method"]
          sale_date: string
          selling_price: number
          status: string
        }
        Insert: {
          branch_id: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          car_id: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          discount?: number
          final_price?: number | null
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          sale_date?: string
          selling_price: number
          status?: string
        }
        Update: {
          branch_id?: string
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          car_id?: string
          code?: string | null
          created_at?: string
          created_by?: string | null
          customer_id?: string | null
          discount?: number
          final_price?: number | null
          id?: string
          notes?: string | null
          payment_method?: Database["public"]["Enums"]["payment_method"]
          sale_date?: string
          selling_price?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_car_id_fkey"
            columns: ["car_id"]
            isOneToOne: false
            referencedRelation: "cars"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      car_branch_id: { Args: { _car_id: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      user_branch_id: { Args: never; Returns: string }
    }
    Enums: {
      app_role: "admin" | "staff" | "manager"
      car_condition: "new" | "used" | "damaged"
      car_status: "available" | "reserved" | "sold"
      payment_method: "cash" | "transfer" | "installment"
      title_type: "clean" | "salvage" | "rebuilt" | "other"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "staff", "manager"],
      car_condition: ["new", "used", "damaged"],
      car_status: ["available", "reserved", "sold"],
      payment_method: ["cash", "transfer", "installment"],
      title_type: ["clean", "salvage", "rebuilt", "other"],
    },
  },
} as const
