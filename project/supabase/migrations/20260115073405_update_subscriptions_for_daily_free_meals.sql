/*
  # Update subscriptions table for daily free meal system

  1. Changes to subscriptions table
    - Add `duration_days` column - subscription duration in days
    - Add `price` column - price paid for subscription
    - Add `status` column - active, expired, cancelled (replaces active boolean)
    - Add `updated_at` column - for tracking changes
    - Remove `meal_type` column - subscription now covers both breakfast and lunch (1 free each per day)

  2. Important Notes
    - New subscription system gives 1 free breakfast and 1 free lunch per day
    - Student can order multiple items per meal type, but only first one is free
    - Subscriptions are purchased for a specific duration (e.g., 7 days, 30 days)
    - Expired subscriptions are kept for history
*/

-- Add new columns if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'duration_days'
  ) THEN
    ALTER TABLE subscriptions ADD COLUMN duration_days integer NOT NULL DEFAULT 7;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'price'
  ) THEN
    ALTER TABLE subscriptions ADD COLUMN price decimal(10, 2) NOT NULL DEFAULT 0;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'status'
  ) THEN
    ALTER TABLE subscriptions ADD COLUMN status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'expired', 'cancelled'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'updated_at'
  ) THEN
    ALTER TABLE subscriptions ADD COLUMN updated_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Drop meal_type column if it exists (no longer needed)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'meal_type'
  ) THEN
    ALTER TABLE subscriptions DROP COLUMN meal_type;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'subscriptions' AND column_name = 'active'
  ) THEN
    -- Migrate active boolean to status text
    UPDATE subscriptions SET status = CASE WHEN active THEN 'active' ELSE 'expired' END WHERE status IS NULL;
    ALTER TABLE subscriptions DROP COLUMN active;
  END IF;
END $$;

-- Create or replace function to automatically expire subscriptions
CREATE OR REPLACE FUNCTION update_subscription_status()
RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
  UPDATE subscriptions
  SET status = 'expired', updated_at = now()
  WHERE status = 'active'
  AND end_date < CURRENT_DATE;
END;
$$;

-- Create indexes if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_subscriptions_student_id') THEN
    CREATE INDEX idx_subscriptions_student_id ON subscriptions(student_id);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_subscriptions_status') THEN
    CREATE INDEX idx_subscriptions_status ON subscriptions(status);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'idx_subscriptions_dates') THEN
    CREATE INDEX idx_subscriptions_dates ON subscriptions(start_date, end_date);
  END IF;
END $$;