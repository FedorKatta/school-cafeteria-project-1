/*
  # Create cook applications system

  1. New Tables
    - `cook_applications`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to profiles)
      - `status` (text: 'pending', 'approved', 'rejected')
      - `motivation` (text, optional - why they want to be a cook)
      - `created_at` (timestamptz)
      - `reviewed_at` (timestamptz, nullable)
      - `reviewed_by` (uuid, foreign key to profiles, nullable)

  2. Security
    - Enable RLS on `cook_applications` table
    - Add policy for users to create their own applications
    - Add policy for users to read their own applications
    - Add policy for admins to read all applications
    - Add policy for admins to update applications

  3. Important Notes
    - Users can only have one pending application at a time
    - When an application is approved, the user's role should be updated to 'cook'
    - Admins can see all applications and their statuses
*/

CREATE TABLE IF NOT EXISTS cook_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  motivation text,
  created_at timestamptz DEFAULT now(),
  reviewed_at timestamptz,
  reviewed_by uuid REFERENCES profiles(id),
  UNIQUE(user_id, status)
);

CREATE INDEX IF NOT EXISTS idx_cook_applications_user_id ON cook_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_cook_applications_status ON cook_applications(status);

ALTER TABLE cook_applications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can create their own applications"
  ON cook_applications
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can read their own applications"
  ON cook_applications
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Admins can read all applications"
  ON cook_applications
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update applications"
  ON cook_applications
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );
