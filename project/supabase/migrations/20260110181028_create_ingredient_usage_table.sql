/*
  # Create ingredient usage tracking table

  1. New Tables
    - `ingredient_usage`
      - `id` (uuid, primary key)
      - `cook_id` (uuid, references auth.users)
      - `item_name` (text) - name of the ingredient used
      - `quantity` (numeric) - amount used
      - `unit` (text) - unit of measurement (kg, л, шт, etc.)
      - `usage_date` (date) - date when ingredient was used
      - `notes` (text, optional) - additional notes
      - `created_at` (timestamptz) - timestamp of record creation

  2. Security
    - Enable RLS on `ingredient_usage` table
    - Add policy for cooks to insert their own usage records
    - Add policy for cooks to view their own usage records
*/

CREATE TABLE IF NOT EXISTS ingredient_usage (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cook_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  item_name text NOT NULL,
  quantity numeric NOT NULL CHECK (quantity > 0),
  unit text NOT NULL,
  usage_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE ingredient_usage ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cooks can insert own usage records"
  ON ingredient_usage FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = cook_id);

CREATE POLICY "Cooks can view own usage records"
  ON ingredient_usage FOR SELECT
  TO authenticated
  USING (auth.uid() = cook_id);

CREATE POLICY "Cooks can update own usage records"
  ON ingredient_usage FOR UPDATE
  TO authenticated
  USING (auth.uid() = cook_id)
  WITH CHECK (auth.uid() = cook_id);

CREATE POLICY "Cooks can delete own usage records"
  ON ingredient_usage FOR DELETE
  TO authenticated
  USING (auth.uid() = cook_id);

CREATE INDEX IF NOT EXISTS idx_ingredient_usage_cook_id ON ingredient_usage(cook_id);
CREATE INDEX IF NOT EXISTS idx_ingredient_usage_date ON ingredient_usage(usage_date);