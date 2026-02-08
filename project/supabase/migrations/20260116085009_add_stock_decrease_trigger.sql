/*
  # Автоматическое уменьшение остатков блюд при подтверждении получения

  Создание триггера для автоматического уменьшения stock в menu_items
  когда заказ переходит в статус 'received'.

  1. Функция
    - `decrease_menu_item_stock()` - уменьшает stock на 1 при подтверждении получения
    - Проверяет, что предыдущий статус не был 'received' (чтобы избежать повторного уменьшения)
    - Проверяет, что stock > 0 перед уменьшением

  2. Триггер
    - Срабатывает AFTER UPDATE на таблице student_orders
    - Активируется только при изменении статуса на 'received'

  Важные примечания:
    - Триггер предотвращает повторное уменьшение при повторном обновлении записи
    - Если stock уже 0, блюдо не уменьшается (избегаем отрицательных значений)
*/

-- Создаем функцию для уменьшения остатков
CREATE OR REPLACE FUNCTION decrease_menu_item_stock()
RETURNS TRIGGER AS $$
BEGIN
  -- Проверяем, что статус изменился на 'received' и раньше не был 'received'
  IF NEW.status = 'received' AND OLD.status != 'received' THEN
    -- Уменьшаем stock только если он больше 0
    UPDATE menu_items
    SET stock = GREATEST(stock - 1, 0)
    WHERE id = NEW.menu_item_id
    AND stock > 0;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Создаем триггер
DROP TRIGGER IF EXISTS trigger_decrease_stock ON student_orders;

CREATE TRIGGER trigger_decrease_stock
  AFTER UPDATE ON student_orders
  FOR EACH ROW
  WHEN (NEW.status = 'received' AND OLD.status != 'received')
  EXECUTE FUNCTION decrease_menu_item_stock();
