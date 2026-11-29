/** Response shapes for the parts of the Toolshop REST API this suite uses. */

export interface LoginResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  sub_categories?: Category[];
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  is_location_offer: boolean;
  is_rental: boolean;
  in_stock: boolean;
  co2_rating?: string;
  category: Pick<Category, 'id' | 'name' | 'slug'>;
  brand: Pick<Brand, 'id' | 'name'>;
}

export interface Paginated<T> {
  current_page: number;
  data: T[];
  from: number | null;
  last_page: number;
  per_page: number;
  to: number | null;
  total: number;
}

export interface User {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

export interface CartItem {
  id: string;
  quantity: number;
  cart_id: string;
  product_id: string;
  product: Product;
}

export interface Cart {
  id: string;
  cart_items: CartItem[];
}

export interface ValidationError {
  message: string;
  errors: Record<string, string[]>;
}

/** /users/register returns field errors at the top level: `{ field: [messages] }`. */
export type FieldErrors = Record<string, string[]>;

export interface RegisterRequest {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  dob?: string;
  phone?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    postal_code?: string;
  };
}

export type ProductSort = 'name,asc' | 'name,desc' | 'price,asc' | 'price,desc';

export interface ProductQuery {
  page?: number;
  sort?: ProductSort;
  by_category?: string;
  by_brand?: string;
  /** e.g. `price,10,20` */
  between?: string;
}

export interface InvoiceLine {
  id: string;
  invoice_id: string;
  product_id: string;
  unit_price: number;
  quantity: number;
  discount_percentage: number | null;
  discounted_price: number | null;
}

export interface Invoice {
  id: string;
  user_id: string;
  invoice_number: string;
  invoice_date: string;
  status: string;
  total: number;
  subtotal: number | null;
  additional_discount_percentage: number | null;
  additional_discount_amount: number | null;
  invoicelines: InvoiceLine[];
}

export type PaymentMethod =
  'bank-transfer' | 'cash-on-delivery' | 'credit-card' | 'buy-now-pay-later' | 'gift-card';
