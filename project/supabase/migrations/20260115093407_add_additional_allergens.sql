/*
  # Add additional common allergens

  1. Changes
    - Add more allergens that are common in school cafeterias
    
  2. New Allergens
    - Кукуруза (Corn)
    - Грибы (Mushrooms)
    - Бананы (Bananas)
    - Киви (Kiwi)
    - Персики (Peaches)
    - Авокадо (Avocado)
    - Мак (Poppy seeds)
    - Картофель (Potatoes)
    - Специи (Spices)
    - Красители (Food dyes)
*/

INSERT INTO allergens (name, description, severity_level) VALUES
  ('Кукуруза', 'Кукуруза и кукурузные продукты', 'low'),
  ('Грибы', 'Все виды грибов', 'low'),
  ('Бананы', 'Бананы и продукты с бананом', 'low'),
  ('Киви', 'Киви и продукты с киви', 'low'),
  ('Персики', 'Персики, нектарины, абрикосы и другие косточковые', 'low'),
  ('Авокадо', 'Авокадо и продукты с авокадо', 'low'),
  ('Мак', 'Семена мака', 'low'),
  ('Картофель', 'Картофель и картофельный крахмал', 'low'),
  ('Специи', 'Острые специи и пряности (перец, карри и др.)', 'medium'),
  ('Красители', 'Искусственные красители и консерванты', 'medium')
ON CONFLICT (name) DO NOTHING;