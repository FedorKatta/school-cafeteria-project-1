/*
  # Update saved menus to support multiple items

  1. Changes
    - Drop the old saved_menus table
    - Create new saved_menus table with arrays for breakfast and lunch items
    - breakfast_item_ids (uuid array) - multiple breakfast items
    - lunch_item_ids (uuid array) - multiple lunch items
    
  2. Security
    - Keep existing RLS policies
    
  3. Notes
    - Students can now select multiple items for breakfast and lunch
    - At least one item must be selected
*/

DROP TABLE IF EXISTS saved_menus;

CREATE TABLE IF NOT EXISTS saved_menus (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  menu_name text NOT NULL,
  breakfast_item_ids uuid[] DEFAULT '{}',
  lunch_item_ids uuid[] DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CONSTRAINT at_least_one_meal CHECK (
    array_length(breakfast_item_ids, 1) > 0 OR 
    array_length(lunch_item_ids, 1) > 0
  )
);

ALTER TABLE saved_menus ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own saved menus"
  ON saved_menus FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Students can create own saved menus"
  ON saved_menus FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own saved menus"
  ON saved_menus FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can delete own saved menus"
  ON saved_menus FOR DELETE
  TO authenticated
  USING (student_id = auth.uid());