-- Fix sync issues: ensure invoices has issued_at, salary_payments has status

-- Make sure invoices has issued_at column
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS issued_at timestamptz DEFAULT now();

-- Update existing invoices that might have null issued_at
UPDATE invoices SET issued_at = created_at WHERE issued_at IS NULL;

-- Make sure salary_payments has status column
ALTER TABLE salary_payments ADD COLUMN IF NOT EXISTS status text DEFAULT 'paid';

-- Add repair_id to invoices table
alter table invoices 
add column if not exists repair_id uuid references repairs(id) on delete set null;

-- Reload schema cache
NOTIFY pgrst, 'reload schema';

