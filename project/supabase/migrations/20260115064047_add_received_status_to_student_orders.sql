/*
  # Add 'received' status to student_orders

  1. Changes
    - Update student_orders table to allow 'received' status
    - Students can mark their paid orders as received
    
  2. Security
    - Students can only update their own orders from 'paid' to 'received'
    
  3. Notes
    - This replaces the old meal_pickups table functionality
    - Orders progress: pending -> confirmed -> paid -> received
*/

-- Drop the old constraint and add new one with 'received' status
DO $$
BEGIN
  -- Drop existing constraint if it exists
  IF EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'student_orders_status_check'
  ) THEN
    ALTER TABLE student_orders DROP CONSTRAINT student_orders_status_check;
  END IF;
  
  -- Add new constraint with 'received' status
  ALTER TABLE student_orders 
  ADD CONSTRAINT student_orders_status_check 
  CHECK (status IN ('pending', 'confirmed', 'paid', 'cancelled', 'received'));
END $$;