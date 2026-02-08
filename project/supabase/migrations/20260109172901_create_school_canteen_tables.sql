/*
  # Create school canteen system tables

  1. New Tables
    - `menu_items` - breakfast and lunch menu items
      - `id` (uuid, primary key)
      - `name` (text, not null) - dish name
      - `description` (text)
      - `meal_type` (text) - 'breakfast' or 'lunch'
      - `price` (numeric, not null)
      - `available` (boolean, default true)
      - `date` (date) - date when this item is available
      - `created_at` (timestamptz)
    
    - `payments` - student payments
      - `id` (uuid, primary key)
      - `student_id` (uuid, references profiles)
      - `amount` (numeric, not null)
      - `payment_type` (text) - 'one_time' or 'subscription'
      - `status` (text) - 'pending', 'completed', 'failed'
      - `created_at` (timestamptz)
    
    - `subscriptions` - meal subscriptions
      - `id` (uuid, primary key)
      - `student_id` (uuid, references profiles)
      - `meal_type` (text) - 'breakfast', 'lunch', or 'both'
      - `start_date` (date)
      - `end_date` (date)
      - `active` (boolean, default true)
      - `created_at` (timestamptz)
    
    - `meal_pickups` - record of meals picked up
      - `id` (uuid, primary key)
      - `student_id` (uuid, references profiles)
      - `menu_item_id` (uuid, references menu_items)
      - `meal_type` (text) - 'breakfast' or 'lunch'
      - `pickup_date` (date)
      - `created_at` (timestamptz)
    
    - `allergies` - student allergies and preferences
      - `id` (uuid, primary key)
      - `student_id` (uuid, references profiles)
      - `allergy_name` (text, not null)
      - `severity` (text) - 'mild', 'moderate', 'severe'
      - `created_at` (timestamptz)
    
    - `reviews` - dish reviews
      - `id` (uuid, primary key)
      - `student_id` (uuid, references profiles)
      - `menu_item_id` (uuid, references menu_items)
      - `rating` (integer) - 1 to 5
      - `comment` (text)
      - `created_at` (timestamptz)
    
    - `inventory` - product and dish inventory
      - `id` (uuid, primary key)
      - `item_name` (text, not null)
      - `quantity` (numeric, not null)
      - `unit` (text) - 'kg', 'liters', 'pieces'
      - `last_updated` (timestamptz)
    
    - `purchase_requests` - purchase requests from cooks
      - `id` (uuid, primary key)
      - `cook_id` (uuid, references profiles)
      - `item_name` (text, not null)
      - `quantity` (numeric, not null)
      - `unit` (text)
      - `status` (text) - 'pending', 'approved', 'rejected'
      - `notes` (text)
      - `created_at` (timestamptz)
      - `reviewed_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add appropriate policies for each role
*/

-- Menu Items Table
CREATE TABLE IF NOT EXISTS menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch')),
  price numeric NOT NULL DEFAULT 0,
  available boolean DEFAULT true,
  date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE menu_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view available menu items"
  ON menu_items FOR SELECT
  TO authenticated
  USING (available = true);

CREATE POLICY "Admins can manage menu items"
  ON menu_items FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Payments Table
CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  amount numeric NOT NULL,
  payment_type text NOT NULL CHECK (payment_type IN ('one_time', 'subscription')),
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own payments"
  ON payments FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Students can create own payments"
  ON payments FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Admins can view all payments"
  ON payments FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Subscriptions Table
CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'both')),
  start_date date NOT NULL DEFAULT CURRENT_DATE,
  end_date date NOT NULL,
  active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own subscriptions"
  ON subscriptions FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Students can create own subscriptions"
  ON subscriptions FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own subscriptions"
  ON subscriptions FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Admins can view all subscriptions"
  ON subscriptions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Meal Pickups Table
CREATE TABLE IF NOT EXISTS meal_pickups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES menu_items(id) ON DELETE CASCADE,
  meal_type text NOT NULL CHECK (meal_type IN ('breakfast', 'lunch')),
  pickup_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE meal_pickups ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own pickups"
  ON meal_pickups FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Students can create own pickups"
  ON meal_pickups FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Cooks can view all pickups"
  ON meal_pickups FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

CREATE POLICY "Cooks can create pickups"
  ON meal_pickups FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

-- Allergies Table
CREATE TABLE IF NOT EXISTS allergies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  allergy_name text NOT NULL,
  severity text CHECK (severity IN ('mild', 'moderate', 'severe')),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE allergies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Students can view own allergies"
  ON allergies FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "Students can manage own allergies"
  ON allergies FOR ALL
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Cooks can view all allergies"
  ON allergies FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

-- Reviews Table
CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES menu_items(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view reviews"
  ON reviews FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Students can create reviews"
  ON reviews FOR INSERT
  TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can update own reviews"
  ON reviews FOR UPDATE
  TO authenticated
  USING (student_id = auth.uid())
  WITH CHECK (student_id = auth.uid());

CREATE POLICY "Students can delete own reviews"
  ON reviews FOR DELETE
  TO authenticated
  USING (student_id = auth.uid());

-- Inventory Table
CREATE TABLE IF NOT EXISTS inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_name text NOT NULL,
  quantity numeric NOT NULL DEFAULT 0,
  unit text NOT NULL,
  last_updated timestamptz DEFAULT now()
);

ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cooks and admins can view inventory"
  ON inventory FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

CREATE POLICY "Cooks can update inventory"
  ON inventory FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role IN ('cook', 'admin')
    )
  );

-- Purchase Requests Table
CREATE TABLE IF NOT EXISTS purchase_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cook_id uuid REFERENCES profiles(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  quantity numeric NOT NULL,
  unit text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  notes text,
  created_at timestamptz DEFAULT now(),
  reviewed_at timestamptz
);

ALTER TABLE purchase_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cooks can view own requests"
  ON purchase_requests FOR SELECT
  TO authenticated
  USING (
    cook_id = auth.uid() OR
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

CREATE POLICY "Cooks can create requests"
  ON purchase_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    cook_id = auth.uid() AND
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'cook'
    )
  );

CREATE POLICY "Admins can update requests"
  ON purchase_requests FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE profiles.id = auth.uid()
      AND profiles.role = 'admin'
    )
  );

-- Insert some sample menu items
INSERT INTO menu_items (name, description, meal_type, price, date) VALUES
  ('Каша овсяная', 'Овсяная каша на молоке с маслом', 'breakfast', 50, CURRENT_DATE),
  ('Омлет', 'Омлет с сыром и зеленью', 'breakfast', 60, CURRENT_DATE),
  ('Блины', 'Блины со сметаной или вареньем', 'breakfast', 55, CURRENT_DATE),
  ('Борщ', 'Борщ со сметаной и хлебом', 'lunch', 80, CURRENT_DATE),
  ('Котлеты', 'Котлеты с гречкой и овощами', 'lunch', 90, CURRENT_DATE),
  ('Рыба', 'Запеченная рыба с картофельным пюре', 'lunch', 95, CURRENT_DATE)
ON CONFLICT DO NOTHING;
