/*
  # Update existing menu items with prices

  1. Changes
    - Update sample menu items to have realistic prices
    
  2. Notes
    - Breakfast items: 50-60 rubles
    - Lunch items: 80-95 rubles
*/

UPDATE menu_items SET price = 50 WHERE name = 'Каша овсяная';
UPDATE menu_items SET price = 60 WHERE name = 'Омлет';
UPDATE menu_items SET price = 55 WHERE name = 'Блины';
UPDATE menu_items SET price = 80 WHERE name = 'Борщ';
UPDATE menu_items SET price = 90 WHERE name = 'Котлеты';
UPDATE menu_items SET price = 95 WHERE name = 'Рыба';