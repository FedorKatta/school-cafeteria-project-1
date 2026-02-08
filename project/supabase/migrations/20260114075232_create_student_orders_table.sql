/*
  # Create student orders table for individual meal selections

  1. New Tables
    - `student_orders`
      - `id` (uuid, primary key)
      - `student_id` (uuid, references profiles)
      - `menu_item_id` (uuid, references menu_items)
      - `meal_type` (text) - 'breakfast' or 'lunch'
      - `order_date` (date) - the date this meal is ordered for
      - `status` (text) - 'pending', 'confirmed', 'paid', 'cancelled'
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
  2. Security
    - Enable RLS on student_orders table
    - Students can view, create, update, and delete their own orders
    - Cooks and admins can view all orders
    
  3. Notes
    - Students can select different menu items for breakfast and lunch
    - Orders must be confirmed before payment
    - Each order is for a specific date
*/

CREATE TABLE IF NOT EXISTS student_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  menu_item_id uuid REFERENCES menu_items(id) ON DELETE CASCADE NOT NULL,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch')),
  order_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'paid', 'cancelled')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE student_orders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own orders"
  ON student_orders FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Students can create own orders"
  ON student_orders FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own orders"
  ON student_orders FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can delete own orders"
  ON student_orders FOR DELETE
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Cooks and admins can view all orders"
  ON student_orders FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

-- Create unique constraint to prevent duplicate orders for same meal type and date
CREATE UNIQUE INDEX IF NOT EXISTS student_orders_unique_meal_date 
  ON student_orders(student_id, meal_type, order_date) 
  WHERE status != 'cancelled';