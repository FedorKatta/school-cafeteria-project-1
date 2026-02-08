/*
  # Исправление бесконечной рекурсии в политиках profiles

  Проблема: политики для админов используют EXISTS запрос к profiles,
  что создает циклическую зависимость и бесконечную рекурсию.

  Решение: создать security definer функцию для получения роли пользователя
  и использовать её в политиках.

  1. Функция
    - `get_user_role()` - возвращает роль текущего пользователя
    - SECURITY DEFINER позволяет обойти RLS при чтении роли

  2. Новые политики
    - Используют функцию get_user_role() вместо подзапроса
    - Устраняют рекурсию
*/

-- Создаем функцию для получения роли пользователя без рекурсии
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
DECLARE
  user_role TEXT;
BEGIN
  SELECT role INTO user_role
  FROM profiles
  WHERE id = auth.uid();
  
  RETURN COALESCE(user_role, 'student');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Удаляем существующие политики
DROP POLICY IF EXISTS "Admins can view all profiles" ON profiles;
DROP POLICY IF EXISTS "Admins can update any profile" ON profiles;

-- Создаем новые политики без рекурсии
CREATE POLICY "Admins can view all profiles"
  ON profiles
  FOR SELECT
  TO authenticated
  USING (get_user_role() = 'admin' OR auth.uid() = id);

CREATE POLICY "Admins can update any profile"
  ON profiles
  FOR UPDATE
  TO authenticated
  USING (get_user_role() = 'admin' OR auth.uid() = id)
  WITH CHECK (get_user_role() = 'admin' OR auth.uid() = id);
