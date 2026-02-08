/*
  # Remove unique constraint from student_orders to allow multiple items per meal

  1. Changes
    - Drop the unique index `student_orders_unique_meal_date`
    - This allows students to order multiple items for the same meal type on the same date
    
  2. Notes
    - Students can now select multiple breakfast items and multiple lunch items
    - Each item is stored as a separate order record
*/

DROP INDEX IF EXISTS student_orders_unique_meal_date;