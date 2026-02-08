import { supabase } from './supabase';

export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: string,
  relatedId?: string
) {
  try {
    const { error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        title,
        message,
        type,
        related_id: relatedId
      });

    if (error) {
      console.error('Error creating notification:', error);
    }
  } catch (err) {
    console.error('Error creating notification:', err);
  }
}

export async function notifyOrderConfirmed(studentId: string, menuItemName: string) {
  await createNotification(
    studentId,
    'Заказ подтвержден',
    `Ваш заказ "${menuItemName}" был подтвержден поваром`,
    'order'
  );
}

export async function notifyOrderPaid(studentId: string, amount: number) {
  await createNotification(
    studentId,
    'Оплата принята',
    `Ваша оплата на сумму ${amount} ₽ была успешно обработана`,
    'payment'
  );
}

export async function notifyNewOrder(cookId: string, studentEmail: string, menuItemName: string) {
  await createNotification(
    cookId,
    'Новый заказ',
    `Ученик ${studentEmail} заказал "${menuItemName}"`,
    'order'
  );
}

export async function notifyLowStock(cookId: string, menuItemName: string, stock: number) {
  await createNotification(
    cookId,
    'Низкий запас',
    `Блюдо "${menuItemName}" почти закончилось (осталось: ${stock})`,
    'stock'
  );
}

export async function notifyNewReview(cookId: string, menuItemName: string, rating: number) {
  await createNotification(
    cookId,
    'Новый отзыв',
    `Получен новый отзыв на блюдо "${menuItemName}" (${rating} звезд)`,
    'review'
  );
}

export async function notifySubscriptionExpiring(studentId: string, daysLeft: number) {
  await createNotification(
    studentId,
    'Абонемент истекает',
    `Ваш абонемент истекает через ${daysLeft} дней`,
    'subscription'
  );
}

export async function notifyOrderReceived(studentId: string, menuItemName: string) {
  await createNotification(
    studentId,
    'Заказ получен',
    `Вы получили блюдо "${menuItemName}"`,
    'order'
  );
}
