export type UserRole =
  | 'super_admin'
  | 'restaurant_owner'
  | 'restaurant_manager'
  | 'waiter'
  | 'kitchen_staff';

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled';

export type TableStatus = 'available' | 'occupied' | 'order_pending' | 'service_required';

export type ServiceRequestType = 'water_bottle' | 'table_cleaning' | 'call_waiter' | 'request_bill';
export type ServiceRequestStatus = 'new' | 'acknowledged' | 'in_progress' | 'completed' | 'cancelled';

export type SupportedLanguage = 'en' | 'mr' | 'hi';

export interface AuthUser {
  id: number;
  restaurantId: number | null;
  roleId: number;
  role: UserRole;
  roleDisplayName: string;
  fullName: string;
  email: string;
  phone?: string;
  restaurantName?: string;
  restaurantSlug?: string;
  subscriptionStatus?: string;
  permissions: string[];
}

export interface Category {
  id: number;
  restaurant_id?: number;
  name: string;
  name_hi?: string;
  name_mr?: string;
  description?: string;
  image_url?: string;
  display_order: number;
  is_active: number | boolean;
  item_count?: number;
}

export interface FoodItem {
  id: number;
  restaurant_id?: number;
  category_id: number;
  category_name?: string;
  name: string;
  name_hi?: string;
  name_mr?: string;
  description?: string;
  description_hi?: string;
  description_mr?: string;
  price: number;
  is_veg: number | boolean;
  is_available: number | boolean;
  is_featured: number | boolean;
  is_popular: number | boolean;
  prep_time_minutes: number;
  stock_quantity: number | null;
  image_url?: string;
  display_order: number;
}

export interface RestaurantTable {
  id: number;
  restaurant_id: number;
  table_number: string;
  table_name: string;
  seating_capacity: number;
  floor_section: string;
  status: TableStatus;
  is_active: number | boolean;
  qr_token?: string;
  qr_url?: string;
  last_scanned_at?: string;
  active_orders_count?: number;
  active_requests_count?: number;
}

export interface OrderItem {
  id?: number;
  food_item_id: number;
  item_name_snapshot: string;
  item_price_snapshot: number;
  is_veg_snapshot: number | boolean;
  quantity: number;
  line_total: number;
  special_note?: string;
}

export interface OrderStatusHistory {
  id: number;
  from_status: string | null;
  to_status: OrderStatus;
  note?: string;
  changed_by_name?: string;
  created_at: string;
}

export interface Order {
  id: number;
  restaurant_id: number;
  table_id: number;
  table_number: string;
  table_name?: string;
  floor_section?: string;
  order_number: string;
  customer_name?: string;
  customer_phone?: string;
  language: SupportedLanguage;
  status: OrderStatus;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  service_charge_amount: number;
  total_amount: number;
  special_instructions?: string;
  rejection_reason?: string;
  estimated_prep_minutes?: number;
  waiting_minutes?: number;
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  statusHistory?: OrderStatusHistory[];
}

export interface ServiceRequest {
  id: number;
  restaurant_id: number;
  table_id: number;
  table_number?: string;
  table_name?: string;
  floor_section?: string;
  request_type: ServiceRequestType;
  status: ServiceRequestStatus;
  customer_note?: string;
  assigned_staff_id?: number | null;
  assigned_staff_name?: string;
  cooldown_until?: string;
  cooldown_remaining_seconds?: number;
  created_at: string;
}

export interface PublicRestaurantInfo {
  id: number;
  name: string;
  slug: string;
  logoUrl?: string;
  description?: string;
  address?: string;
  city?: string;
  phone?: string;
  currency: string;
  currencySymbol: string;
  welcomeMessage: string;
  welcomeMessageHi?: string;
  welcomeMessageMr?: string;
  coverImageUrl?: string;
  taxName: string;
  taxRate: number;
  serviceChargeRate: number;
  defaultLanguage: SupportedLanguage;
  enabledLanguages: SupportedLanguage[];
  estimatedPrepMinutes: number;
  serviceRequestCooldownSeconds: number;
  openingHours: Record<string, string>;
}

export interface PublicTableInfo {
  id: number;
  tableNumber: string;
  tableName: string;
  seatingCapacity: number;
  floorSection: string;
  status: TableStatus;
  token: string;
}

export interface CartItem {
  foodItem: FoodItem;
  quantity: number;
  specialNote?: string;
}

export interface SubscriptionPlan {
  id: number;
  name: string;
  slug: string;
  description?: string;
  monthly_price: number;
  yearly_price: number;
  max_tables: number;
  max_menu_items: number;
  max_staff: number;
  features: string[];
  trial_days: number;
  is_active: number | boolean;
}
