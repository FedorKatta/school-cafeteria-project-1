/*
  # Create predefined allergens system

  1. Changes
    - Drop old `allergies` table where students could enter custom allergies
    - Create `allergens` table with predefined list of common allergens
    - Create `student_allergens` junction table for many-to-many relationship
    
  2. New Tables
    - `allergens`
      - `id` (uuid, primary key)
      - `name` (text, unique) - Name of the allergen
      - `description` (text) - Optional description
      - `severity_level` (text) - 'low', 'medium', 'high' - default severity
      - `created_at` (timestamptz)
      
    - `student_allergens`
      - `id` (uuid, primary key)
      - `student_id` (uuid, references profiles)
      - `allergen_id` (uuid, references allergens)
      - `severity` (text) - 'mild', 'moderate', 'severe'
      - `notes` (text) - Optional notes from student
      - `created_at` (timestamptz)
      
  3. Security
    - Enable RLS on both tables
    - Students can view all allergens
    - Students can manage their own allergen associations
    - Admins and cooks can view all student allergens
    
  4. Predefined Allergens
    - Common food allergens will be pre-populated
*/

-- Drop old allergies table
DROP TABLE IF EXISTS allergies CASCADE;

-- Create allergens table with predefined list
CREATE TABLE IF NOT EXISTS allergens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text,
  severity_level text DEFAULT 'medium' CHECK (severity_level IN ('low', 'medium', 'high')),
  created_at timestamptz DEFAULT now()
);

-- Create student_allergens junction table
CREATE TABLE IF NOT EXISTS student_allergens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  allergen_id uuid REFERENCES allergens(id) ON DELETE CASCADE NOT NULL,
  severity text DEFAULT 'moderate' CHECK (severity IN ('mild', 'moderate', 'severe')),
  notes text,
  created_at timestamptz DEFAULT now(),
  UNIQUE(student_id, allergen_id)
);

-- Enable RLS
ALTER TABLE allergens ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_allergens ENABLE ROW LEVEL SECURITY;

-- Allergens policies (read-only for everyone)
CREATE POLICY "Anyone authenticated can view allergens"
  ON allergens FOR SELECT
  TO authenticated
  USING (true);

-- Student allergens policies
CREATE POLICY "Students can view own allergens"
  ON student_allergens FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Students can add own allergens"
  ON student_allergens FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own allergens"
  ON student_allergens FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can delete own allergens"
  ON student_allergens FOR DELETE
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Cooks and admins can view all student allergens"
  ON student_allergens FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

-- Insert predefined allergens
INSERT INTO allergens (name, description, severity_level) VALUES
  ('Молоко', 'Молоко и молочные продукты (лактоза, казеин)', 'medium'),
  ('Яйца', 'Куриные яйца и продукты, содержащие яйца', 'medium'),
  ('Рыба', 'Все виды рыбы и рыбные продукты', 'high'),
  ('Ракообразные', 'Креветки, крабы, раки, лобстеры', 'high'),
  ('Моллюски', 'Устрицы, мидии, кальмары, осьминоги', 'high'),
  ('Орехи', 'Грецкие орехи, миндаль, кешью, фундук и другие', 'high'),
  ('Арахис', 'Арахис и продукты с арахисом', 'high'),
  ('Пшеница', 'Пшеница и продукты, содержащие глютен', 'medium'),
  ('Соя', 'Соевые бобы и соевые продукты', 'medium'),
  ('Глютен', 'Глютен из пшеницы, ржи, ячменя', 'medium'),
  ('Мёд', 'Мёд и продукты пчеловодства', 'low'),
  ('Цитрусовые', 'Апельсины, лимоны, грейпфруты, мандарины', 'low'),
  ('Клубника', 'Клубника и земляника', 'low'),
  ('Томаты', 'Помидоры и томатные продукты', 'low'),
  ('Горчица', 'Горчица и продукты с горчицей', 'medium'),
  ('Сельдерей', 'Сельдерей и корень сельдерея', 'low'),
  ('Кунжут', 'Семена кунжута и кунжутное масло', 'medium'),
  ('Сульфиты', 'Консерванты в сухофруктах, вине', 'medium'),
  ('Люпин', 'Бобовые растения семейства люпиновых', 'low'),
  ('Шоколад', 'Какао и шоколадные изделия', 'low')
ON CONFLICT (name) DO NOTHING;