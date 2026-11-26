-- Add multi-item cart support to orders
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]';
