/*
  # Исправление триггера уменьшения остатков с SECURITY DEFINER

  Проблема: триггер может не работать из-за ограничений RLS при обновлении menu_items.
  
  Решение: пересоздать функцию с флагом SECURITY DEFINER, чтобы она могла обновлять
  menu_items независимо от прав текущего пользователя.

  1. Функция
    - `decrease_menu_item_stock()` - уменьшает stock с правами владельца функции
    - SECURITY DEFINER обходит проверки RLS
    - Добавлено логирование для отладки

  2. Триггер
    - Пересоздается с новой функцией
*/

-- Удаляем старую функцию и триггер
DROP TRIGGER IF EXISTS trigger_decrease_stock ON student_orders;
DROP FUNCTION IF EXISTS decrease_menu_item_stock();

-- Создаем новую функцию с SECURITY DEFINER
CREATE OR REPLACE FUNCTION decrease_menu_item_stock()
RETURNS TRIGGER 
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Проверяем, что статус изменился на 'received' и раньше не был 'received'
  IF NEW.status = 'received' AND (OLD.status IS NULL OR OLD.status != 'received') THEN
    -- Уменьшаем stock
    UPDATE menu_items
    SET stock = GREATEST(stock - 1, 0)
    WHERE id = NEW.menu_item_id;
    
    -- Логируем для отладки (можно убрать потом)
    RAISE NOTICE 'Stock decreased for menu_item_id: %, old status: %, new status: %', 
      NEW.menu_item_id, OLD.status, NEW.status;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Создаем триггер заново
CREATE TRIGGER trigger_decrease_stock
  AFTER UPDATE ON student_orders
  FOR EACH ROW
  WHEN (NEW.status = 'received')
  EXECUTE FUNCTION decrease_menu_item_stock();
