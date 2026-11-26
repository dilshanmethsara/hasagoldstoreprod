-- Add optional original_price_pkr for package discounts
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS original_price_pkr numeric(18,2);
