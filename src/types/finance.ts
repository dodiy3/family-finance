export interface Bucket {
  id: string;
  user_id: string;
  name: string;
  percentage: number;
  color: string;
  created_at: string;
}

export interface Income {
  id: string;
  user_id: string;
  title: string;
  amount: number;
  income_date: string;
  notes: string | null;
  created_at: string;
}

export interface IncomeAllocation {
  id: string;
  user_id: string;
  income_id: string;
  bucket_id: string;
  percentage_applied: number;
  allocated_amount: number;
}

export interface Expense {
  id: string;
  user_id: string;
  bucket_id: string;
  title: string;
  amount: number;
  expense_date: string;
  notes: string | null;
  created_at: string;
}

export interface BucketSummary extends Bucket {
  totalAllocated: number;
  totalSpent: number;
  balance: number;
}
