/*
  # Add cook permissions for menu management

  1. Changes
    - Add policy for cooks to view all menu items (not just available)
    - Add policy for cooks to insert menu items
    - Add policy for cooks to update menu items
    - Add policy for cooks to delete menu items

  2. Security
    - Cooks can fully manage menu items
    - Admins retain full access
    - Students can only view available items
*/

-- Drop the existing restrictive view policy for menu items
DROP POLICY IF EXISTS "Anyone can view available menu items" ON menu_items;

-- Create new policies for menu_items
CREATE POLICY "Students can view available menu items"
  ON menu_items FOR SELECT
  TO authenticated
  USING (
    available = true AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'student'
    )
  );

CREATE POLICY "Cooks and admins can view all menu items"
  ON menu_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

CREATE POLICY "Cooks can insert menu items"
  ON menu_items FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

CREATE POLICY "Cooks can update menu items"
  ON menu_items FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

CREATE POLICY "Cooks can delete menu items"
  ON menu_items FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );