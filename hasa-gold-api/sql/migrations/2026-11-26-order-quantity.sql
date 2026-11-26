-- Add quantity support to orders (default 1 for existing rows)
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS quantity integer NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_quantity_check'
  ) THEN
    ALTER TABLE orders
      ADD CONSTRAINT orders_quantity_check CHECK (quantity >= 1 AND quantity <= 20);
  END IF;
END $$;
