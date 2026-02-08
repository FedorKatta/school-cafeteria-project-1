/*
  # Исправление RLS политик для menu_items

  Проблема: политики используют подзапросы к profiles, что может вызывать
  конфликты и проблемы с производительностью.

  Решение: использовать функцию get_user_role() для всех политик.

  1. Обновленные политики
    - Используют get_user_role() вместо подзапросов к profiles
    - Более эффективные и надежные
    - Избегают потенциальных проблем с рекурсией
*/

-- Удаляем все существующие политики для menu_items
DROP POLICY IF EXISTS "Students can view available menu items" ON menu_items;
DROP POLICY IF EXISTS "Cooks and admins can view all menu items" ON menu_items;
DROP POLICY IF EXISTS "Cooks can insert menu items" ON menu_items;
DROP POLICY IF EXISTS "Cooks can update menu items" ON menu_items;
DROP POLICY IF EXISTS "Cooks can delete menu items" ON menu_items;
DROP POLICY IF EXISTS "Admins can manage menu items" ON menu_items;

-- Создаем новые политики с использованием get_user_role()
CREATE POLICY "Students can view available menu items"
  ON menu_items
  FOR SELECT
  TO authenticated
  USING (available = true AND get_user_role() = 'student');

CREATE POLICY "Cooks and admins can view all menu items"
  ON menu_items
  FOR SELECT
  TO authenticated
  USING (get_user_role() IN ('cook', 'admin'));

CREATE POLICY "Cooks can insert menu items"
  ON menu_items
  FOR INSERT
  TO authenticated
  WITH CHECK (get_user_role() IN ('cook', 'admin'));

CREATE POLICY "Cooks can update menu items"
  ON menu_items
  FOR UPDATE
  TO authenticated
  USING (get_user_role() IN ('cook', 'admin'))
  WITH CHECK (get_user_role() IN ('cook', 'admin'));

CREATE POLICY "Cooks can delete menu items"
  ON menu_items
  FOR DELETE
  TO authenticated
  USING (get_user_role() IN ('cook', 'admin'));
