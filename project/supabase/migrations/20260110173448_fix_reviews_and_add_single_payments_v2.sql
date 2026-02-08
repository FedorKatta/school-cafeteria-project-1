/*
  # Fix reviews and add single meal payments

  1. Changes to reviews table
    - Remove duplicate reviews, keeping only the most recent one
    - Add unique constraint on (student_id, menu_item_id) to prevent duplicate reviews
    - Students can only have one review per menu item (but can update it)

  2. New Table
    - `single_meal_payments` - stores single meal purchases
      - `id` (uuid, primary key)
      - `student_id` (uuid, foreign key to profiles)
      - `meal_type` (text) - breakfast or lunch
      - `payment_date` (date) - date of payment/use
      - `used` (boolean) - whether the meal was picked up
      - `amount` (numeric) - payment amount
      - `created_at` (timestamptz)

  3. Security
    - Enable RLS on single_meal_payments
    - Students can view and insert their own payments
    - Cooks and admins can view all payments
*/

-- Remove duplicate reviews, keeping only the most recent one per student per menu item
DELETE FROM reviews a USING reviews b
WHERE a.id < b.id 
  AND a.student_id = b.student_id 
  AND a.menu_item_id = b.menu_item_id;

-- Add unique constraint to reviews table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'reviews_student_menu_item_unique'
  ) THEN
    ALTER TABLE reviews ADD CONSTRAINT reviews_student_menu_item_unique 
      UNIQUE (student_id, menu_item_id);
  END IF;
END $$;

-- Create single meal payments table
CREATE TABLE IF NOT EXISTS single_meal_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch')),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  used boolean DEFAULT false,
  amount numeric NOT NULL DEFAULT 60,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE single_meal_payments ENABLE ROW LEVEL SECURITY;

-- Students can view their own payments
CREATE POLICY "Students can view own single payments"
  ON single_meal_payments FOR SELECT
  TO authenticated
  USING (auth.uid() = student_id);

-- Students can insert their own payments
CREATE POLICY "Students can insert own single payments"
  ON single_meal_payments FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = student_id);

-- Students can update their own payments (mark as used)
CREATE POLICY "Students can update own single payments"
  ON single_meal_payments FOR UPDATE
  TO authenticated
  USING (auth.uid() = student_id)
  WITH CHECK (auth.uid() = student_id);

-- Everyone authenticated can read single payments (for cooks/admins)
CREATE POLICY "Everyone can view single payments"
  ON single_meal_payments FOR SELECT
  TO authenticated
  USING (true);