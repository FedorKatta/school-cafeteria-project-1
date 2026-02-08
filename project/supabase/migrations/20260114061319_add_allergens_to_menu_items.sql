/*
  # Add allergens field to menu_items table

  1. Changes
    - Add `allergens` column to `menu_items` table
      - Type: text array (text[])
      - Nullable: yes (allergens are optional)
      - Default: empty array
    
  2. Notes
    - Allergens are stored as an array of strings for easy querying
    - Examples: ['Глютен', 'Молоко', 'Яйца', 'Орехи']
    - This allows students to see which dishes contain allergens they're allergic to
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'menu_items' AND column_name = 'allergens'
  ) THEN
    ALTER TABLE menu_items ADD COLUMN allergens text[] DEFAULT '{}';
  END IF;
END $$;