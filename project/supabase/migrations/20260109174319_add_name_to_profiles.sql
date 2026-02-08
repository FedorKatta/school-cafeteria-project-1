/*
  # Add name field to profiles table

  1. Changes
    - Add `name` column to `profiles` table
      - Type: text
      - Default: empty string
      - Not null after default is set

  2. Notes
    - Existing profiles will have empty name by default
    - Name will be required for new registrations
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'name'
  ) THEN
    ALTER TABLE profiles ADD COLUMN name text DEFAULT '' NOT NULL;
  END IF;
END $$;
