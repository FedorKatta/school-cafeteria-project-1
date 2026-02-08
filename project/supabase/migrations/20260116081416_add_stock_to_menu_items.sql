/*
  # Add stock tracking to menu items
  
  1. Changes
    - Add `stock` column to `menu_items` table
      - Tracks available quantity of each dish
      - Default value is 0 (out of stock)
      - Must be non-negative
    
  2. Purpose
    - Allow cooks to manage dish inventory
    - Prevent students from ordering out-of-stock items
    - Track real-time availability of dishes
    
  3. Notes
    - Stock value of 0 means dish is unavailable for ordering
    - Cooks can increase stock as they prepare dishes
    - Stock decreases when students place orders
*/

-- Add stock column to menu_items
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'menu_items' AND column_name = 'stock'
  ) THEN
    ALTER TABLE menu_items ADD COLUMN stock integer DEFAULT 0 CHECK (stock >= 0);
  END IF;
END $$;
