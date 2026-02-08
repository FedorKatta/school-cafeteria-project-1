/*
  # Create student preferences table

  1. New Table
    - `student_preferences` - stores dietary preferences for students
      - `id` (uuid, primary key)
      - `student_id` (uuid, foreign key to profiles)
      - `preference` (text) - dietary preference description
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS
    - Students can view and manage their own preferences
    - Cooks can view all preferences (for meal planning)
    - Admins can view all preferences
*/

-- Create preferences table
CREATE TABLE IF NOT EXISTS student_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  preference text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE student_preferences ENABLE ROW LEVEL SECURITY;

-- Allow everyone authenticated to read preferences (cooks need this for planning)
CREATE POLICY "Anyone can read preferences"
  ON student_preferences FOR SELECT
  TO authenticated
  USING (true);

-- Students can insert their own preferences
CREATE POLICY "Students can insert own preferences"
  ON student_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = student_id);

-- Students can delete their own preferences
CREATE POLICY "Students can delete own preferences"
  ON student_preferences FOR DELETE
  TO authenticated
  USING (auth.uid() = student_id);