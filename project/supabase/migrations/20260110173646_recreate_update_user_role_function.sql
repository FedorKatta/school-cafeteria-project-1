/*
  # Recreate function to update user roles securely

  1. Function
    - Drop existing `update_user_role` function
    - Create new `update_user_role` - securely updates a user's role
      - Takes target_user_id and new_role as parameters
      - Only admins can update roles
      - Returns success/error status

  2. Security
    - Function runs with SECURITY DEFINER (elevated privileges)
    - Only authenticated users with 'admin' role can execute
*/

-- Drop existing function if it exists
DROP FUNCTION IF EXISTS update_user_role(uuid, text);

-- Create function to update user role
CREATE OR REPLACE FUNCTION update_user_role(
  target_user_id uuid,
  new_role text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  calling_user_role text;
BEGIN
  -- Get the role of the user making the request
  SELECT role INTO calling_user_role
  FROM profiles
  WHERE id = auth.uid();

  -- Check if the calling user is an admin
  IF calling_user_role != 'admin' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Только администраторы могут изменять роли'
    );
  END IF;

  -- Validate the new role
  IF new_role NOT IN ('student', 'cook', 'admin') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Недопустимая роль'
    );
  END IF;

  -- Update the user's role
  UPDATE profiles
  SET role = new_role,
      updated_at = now()
  WHERE id = target_user_id;

  -- Check if the update was successful
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Пользователь не найден'
    );
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Роль успешно обновлена'
  );
END;
$$;