export type AllocationMode = 'auto' | 'single' | 'custom';

export interface Family {
  id: string;
  name: string;
  invite_code: string;
  telegram_chat_id?: string | null;
  period_start_day?: number | null;
  created_at?: string;
}

export interface FamilyMember {
  id: string;
  family_id: string;
  user_id: string;
  role: string;
  display_name?: string | null;
}

export interface Bucket {
  id: string;
  family_id: string;
  user_id?: string | null;
  name: string;
  percentage: number;
  color?: string | null;
}

export interface IncomeAllocation {
  id: string;
  income_id: string;
  bucket_id: string;
  amount: number;
}

export interface Income {
  id: string;
  family_id: string;
  user_id: string;
  amount: number;
  source: string;
  date: string;
  notes?: string | null;
  receipt_url?: string | null;
  allocation_mode?: AllocationMode | null;
  target_bucket_id?: string | null;
  created_at?: string;
}

export interface Expense {
  id: string;
  family_id: string;
  user_id: string;
  bucket_id: string;
  amount: number;
  description: string;
  date: string;
  receipt_url?: string | null;
  created_at?: string;
}
