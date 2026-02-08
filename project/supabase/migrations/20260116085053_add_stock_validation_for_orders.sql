/*
  # Валидация остатков блюд при создании заказа

  Добавление проверки на уровне базы данных для предотвращения заказа блюд
  с нулевым остатком.

  1. Функция валидации
    - `check_menu_item_stock()` - проверяет наличие stock > 0 перед созданием заказа
    - Возвращает ошибку, если stock = 0

  2. Триггер
    - Срабатывает BEFORE INSERT на таблице student_orders
    - Блокирует создание заказа для блюд с нулевым остатком

  Важные примечания:
    - Защита на уровне БД предотвращает обход клиентской валидации
    - Пользователь получит понятное сообщение об ошибке
*/

-- Создаем функцию для проверки наличия stock
CREATE OR REPLACE FUNCTION check_menu_item_stock()
RETURNS TRIGGER AS $$
DECLARE
  current_stock INTEGER;
BEGIN
  -- Получаем текущий stock для блюда
  SELECT stock INTO current_stock
  FROM menu_items
  WHERE id = NEW.menu_item_id;

  -- Если stock = 0, блокируем создание заказа
  IF current_stock IS NULL THEN
    RAISE EXCEPTION 'Блюдо не найдено';
  END IF;

  IF current_stock = 0 THEN
    RAISE EXCEPTION 'Блюдо закончилось. Выберите другое блюдо.';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Создаем триггер для проверки stock при создании заказа
DROP TRIGGER IF EXISTS trigger_check_stock_before_order ON student_orders;

CREATE TRIGGER trigger_check_stock_before_order
  BEFORE INSERT ON student_orders
  FOR EACH ROW
  EXECUTE FUNCTION check_menu_item_stock();
