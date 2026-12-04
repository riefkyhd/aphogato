export type ProjectStatus = "pending" | "selected" | "editing" | "delivered";
export type PhotoStage = "proof" | "final";
export type { PaymentStatus } from "@/lib/calendar/serviceTags";

export interface Project {
  id: string;
  name: string;
  client_name: string | null;
  cloudinary_folder: string;
  cloudinary_account: string;
  storage_provider: string;
  gdrive_folder_id?: string | null;
  gdrive_finals_folder_id?: string | null;
  gdrive_finals_share_url?: string | null;
  gallery_token: string;
  created_at: string;
  status: ProjectStatus;
  max_photo_selection: number;
  face_search_enabled: boolean;
  cover_photo_id: string | null;
  services?: string[];
  payment_status?: import("@/lib/calendar/serviceTags").PaymentStatus;
}

export interface Photo {
  id: string;
  project_id: string;
  filename: string;
  cloudinary_url: string;
  imagekit_file_id?: string | null;
  gdrive_file_id?: string | null;
  stage?: PhotoStage;
  is_selected: boolean;
  created_at: string;
  shot_at?: string | null;
  perceptual_hash?: string | null;
}

export type ShootType =
  | "wedding"
  | "portrait"
  | "event"
  | "commercial"
  | "sport"
  | "other";
export type EventStatus = "scheduled" | "shot" | "editing" | "delivered";
export type ProductionStage =
  | "booked"
  | "shooting"
  | "editing"
  | "review"
  | "delivered";

export interface ServiceProgressEntry {
  done: boolean;
  done_at?: string | null;
}

export type ServiceProgressMap = Record<string, ServiceProgressEntry>;

export interface CalendarEvent {
  id: string;
  title: string;
  client_name: string | null;
  shoot_type: ShootType;
  location: string | null;
  shoot_date: string;
  shoot_time: string | null;
  shoot_end_time: string | null;
  status: EventStatus;
  notes: string | null;
  project_id: string | null;
  google_event_id: string | null;
  synced_at: string | null;
  created_at: string;
  services?: string[];
  payment_status?: import("@/lib/calendar/serviceTags").PaymentStatus;
  production_stage?: ProductionStage | null;
  service_progress?: ServiceProgressMap | null;
  stage_updated_at?: string | null;
}

export interface IncomeEntry {
  id: string;
  event_id: string | null;
  entry_date: string;
  amount: number;
  currency: string;
  exchange_rate_to_idr?: number;
  exchange_rate_date?: string | null;
  original_amount?: number | null;
  client_name: string | null;
  description: string | null;
  notes: string | null;
  created_at: string;
}

export interface ExchangeRateCache {
  base_currency: string;
  target_currency: string;
  rate_to_idr: number;
  fetched_at: string;
}

export interface ExpenseEntry {
  id: string;
  event_id: string | null;
  project_id: string | null;
  entry_date: string;
  amount: number;
  currency: string;
  category: string;
  description: string | null;
  notes: string | null;
  created_at: string;
}

export interface FinanceMonthSummary {
  month: number;
  income: number;
  expenses: number;
  net: number;
}

export interface EventFinanceRollup {
  eventId: string;
  title: string;
  date: string;
  income: number;
  expenses: number;
  net: number;
  marginPercent: number | null;
  expenseCount: number;
}

export type FinanceBreakdown = {
  byCategory: Partial<Record<string, number>>;
  linkedExpenses: number;
  generalExpenses: number;
  eventRollups: EventFinanceRollup[];
};

export interface FinanceSummary {
  year: number;
  totalIncome: number;
  totalExpenses: number;
  net: number;
  months: FinanceMonthSummary[];
  breakdown?: FinanceBreakdown;
}

export interface DeliverableItem {
  id: string;
  project_id: string | null;
  event_id: string | null;
  title: string;
  done: boolean;
  sort_order: number;
  created_at: string;
}

export type ClientSocialPlatform = "instagram" | "threads";

export interface ClientSocialAccount {
  platform: ClientSocialPlatform;
  username: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  notes: string | null;
  social_accounts: ClientSocialAccount[];
  created_at: string;
}

export interface ProjectReference {
  id: string;
  project_id: string;
  filename: string;
  cloudinary_url: string;
  caption: string | null;
  sort_order: number;
  created_at: string;
}

export interface PriceListItem {
  id: string;
  name: string;
  amount: number;
  category: string | null;
  notes: string | null;
  sort_order: number;
  active: boolean;
  created_at: string;
}
