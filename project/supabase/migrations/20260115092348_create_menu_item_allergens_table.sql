/*
  # Create menu item allergens junction table

  1. Changes
    - Remove old `allergens` text array column from menu_items
    - Create `menu_item_allergens` junction table for proper many-to-many relationship
    
  2. New Tables
    - `menu_item_allergens`
      - `id` (uuid, primary key)
      - `menu_item_id` (uuid, references menu_items)
      - `allergen_id` (uuid, references allergens)
      - `created_at` (timestamptz)
      - Unique constraint on (menu_item_id, allergen_id)
      
  3. Security
    - Enable RLS on menu_item_allergens
    - Authenticated users can view all menu item allergens
    - Cooks and admins can manage menu item allergens
    
  4. Notes
    - This allows proper tracking of allergens per menu item
    - Supports easy filtering and matching with student allergens
*/

-- Create menu_item_allergens junction table
CREATE TABLE IF NOT EXISTS menu_item_allergens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  menu_item_id uuid REFERENCES menu_items(id) ON DELETE CASCADE NOT NULL,
  allergen_id uuid REFERENCES allergens(id) ON DELETE CASCADE NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE(menu_item_id, allergen_id)
);

-- Enable RLS
ALTER TABLE menu_item_allergens ENABLE ROW LEVEL SECURITY;

-- Everyone can view menu item allergens
CREATE POLICY "Anyone authenticated can view menu item allergens"
  ON menu_item_allergens FOR SELECT
  TO authenticated
  USING (true);

-- Cooks and admins can add allergens to menu items
CREATE POLICY "Cooks and admins can add allergens to menu items"
  ON menu_item_allergens FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

-- Cooks and admins can remove allergens from menu items
CREATE POLICY "Cooks and admins can delete allergens from menu items"
  ON menu_item_allergens FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

-- Drop old allergens column from menu_items if it exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'menu_items' AND column_name = 'allergens'
  ) THEN
    ALTER TABLE menu_items DROP COLUMN allergens;
  END IF;
END $$;