import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  UtensilsCrossed,
  CreditCard,
  CheckCircle,
  AlertCircle,
  Star,
  Calendar,
  MessageSquare,
  ArrowUpDown,
  Trophy,
  Save,
  Trash2,
  BookmarkPlus,
  X,
  Plus
} from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { notifyOrderPaid, notifyOrderReceived, createNotification } from '../lib/notifications';

interface MenuItemAllergen {
  id: string;
  allergen_id: string;
  allergens?: {
    id: string;
    name: string;
  };
}

interface MenuItem {
  id: string;
  name: string;
  description: string;
  meal_type: string;
  price: number;
  available: boolean;
  date: string;
  stock: number;
  menu_item_allergens?: MenuItemAllergen[];
}

interface Allergen {
  id: string;
  name: string;
  description: string;
  severity_level: string;
}

interface StudentAllergen {
  id: string;
  allergen_id: string;
  severity: string;
  notes: string;
  allergens?: Allergen;
}

interface Subscription {
  id: string;
  student_id: string;
  start_date: string;
  end_date: string;
  duration_days: number;
  price: number;
  status: 'active' | 'expired' | 'cancelled';
  created_at: string;
  updated_at: string;
}


interface Preference {
  id: string;
  preference: string;
}

interface Review {
  id: string;
  menu_item_id: string;
  student_id: string;
  rating: number;
  comment: string;
}

interface SingleMealPayment {
  id: string;
  meal_type: string;
  payment_date: string;
  used: boolean;
}

interface StudentOrder {
  id: string;
  menu_item_id: string;
  meal_type: string;
  order_date: string;
  status: string;
  created_at?: string;
  menu_items?: MenuItem;
}

interface OrderHistory {
  payment_id: string;
  payment_date: string;
  total_amount: number;
  orders: StudentOrder[];
  created_at: string;
}

interface SavedMenu {
  id: string;
  student_id: string;
  menu_name: string;
  breakfast_item_ids: string[];
  lunch_item_ids: string[];
  created_at: string;
}

function AllergensList({ menuItem, studentAllergenIds }: {
  menuItem: MenuItem;
  studentAllergenIds: string[];
}) {
  if (!menuItem.menu_item_allergens || menuItem.menu_item_allergens.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-1">
      {menuItem.menu_item_allergens.map((mia) => {
        const hasAllergy = studentAllergenIds.includes(mia.allergen_id);
        return (
          <span
            key={mia.id}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs ${
              hasAllergy
                ? 'bg-red-500 text-white font-semibold shadow-md'
                : 'bg-red-100 text-red-700'
            }`}
          >
            <AlertCircle className="w-3 h-3" />
            {mia.allergens?.name}
            {hasAllergy && ' ⚠️'}
          </span>
        );
      })}
    </div>
  );
}

function ReviewItem({ item, existingReview, onSubmit }: {
  item: MenuItem;
  existingReview?: Review;
  onSubmit: (menuItemId: string, rating: number, comment: string) => Promise<void>
}) {
  const [rating, setRating] = useState(existingReview?.rating || 0);
  const [comment, setComment] = useState(existingReview?.comment || '');

  const handleSubmit = async () => {
    if (rating === 0) {
      return;
    }
    await onSubmit(item.id, rating, comment);
  };

  return (
    <div className="bg-white p-3 rounded-lg border border-gray-200">
      <div className="flex items-start justify-between gap-3 mb-2">
        <h3 className="font-semibold text-sm flex-1">{item.name}</h3>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              onClick={() => setRating(star)}
              className={star <= rating ? 'text-yellow-500' : 'text-gray-300'}
            >
              <Star className="w-4 h-4 fill-current" />
            </button>
          ))}
        </div>
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Комментарий (необязательно)"
        className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        rows={1}
      />
      <div className="flex items-center gap-2 mt-2">
        <button
          onClick={handleSubmit}
          className="bg-blue-500 text-white px-3 py-1.5 rounded-lg hover:bg-blue-600 transition text-sm font-medium"
        >
          {existingReview ? 'Обновить' : 'Отправить'}
        </button>
        {existingReview && (
          <span className="text-xs text-green-600 flex items-center gap-1">
            <CheckCircle className="w-3 h-3" />
            Отзыв оставлен
          </span>
        )}
      </div>
    </div>
  );
}

export function StudentDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [studentAllergens, setStudentAllergens] = useState<StudentAllergen[]>([]);
  const [preferences, setPreferences] = useState<Preference[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [singlePayments, setSinglePayments] = useState<SingleMealPayment[]>([]);
  const [paidOrders, setPaidOrders] = useState<StudentOrder[]>([]);
  const [receivedOrders, setReceivedOrders] = useState<StudentOrder[]>([]);
  const [allTodayOrders, setAllTodayOrders] = useState<StudentOrder[]>([]);
  const [existingReviews, setExistingReviews] = useState<Review[]>([]);
  const [activeTab, setActiveTab] = useState<'menu' | 'payment' | 'pickup' | 'allergies' | 'reviews'>('menu');
  const [expandedReceivedDate, setExpandedReceivedDate] = useState<string | null>(null);
  const [selectedSubscriptionDuration, setSelectedSubscriptionDuration] = useState<number>(7);
  const [loading, setLoading] = useState(true);
  const [ratingSortBy, setRatingSortBy] = useState<'reviews-desc' | 'rating-desc' | 'rating-asc' | 'name-asc' | 'name-desc'>('reviews-desc');
  const [breakfastSearchQuery, setBreakfastSearchQuery] = useState('');
  const [lunchSearchQuery, setLunchSearchQuery] = useState('');
  const [breakfastMenuSearchQuery, setBreakfastMenuSearchQuery] = useState('');
  const [lunchMenuSearchQuery, setLunchMenuSearchQuery] = useState('');

  const [selectedAllergenId, setSelectedAllergenId] = useState('');
  const [allergenSeverity, setAllergenSeverity] = useState<'mild' | 'moderate' | 'severe'>('moderate');
  const [allergenNotes, setAllergenNotes] = useState('');
  const [newPreference, setNewPreference] = useState('');
  const [selectedMealType, setSelectedMealType] = useState<'breakfast' | 'lunch' | 'both'>('both');
  const [subscriptionDays, setSubscriptionDays] = useState(30);

  const [todayOrders, setTodayOrders] = useState<StudentOrder[]>([]);
  const [selectedBreakfast, setSelectedBreakfast] = useState<string[]>([]);
  const [selectedLunch, setSelectedLunch] = useState<string[]>([]);

  const [savedMenus, setSavedMenus] = useState<SavedMenu[]>([]);
  const [newMenuName, setNewMenuName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  const [orderHistory, setOrderHistory] = useState<OrderHistory[]>([]);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [topOrders, setTopOrders] = useState<Array<{ item: MenuItem; count: number }>>([]);

  const studentAllergenIds = useMemo(() => {
    return studentAllergens.map(sa => sa.allergen_id);
  }, [studentAllergens]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    await Promise.all([
      loadMenuItems(),
      loadAllergens(),
      loadStudentAllergens(),
      loadPreferences(),
      loadSubscriptions(),
      loadSinglePayments(),
      loadExistingReviews(),
      loadTodayOrders(),
      loadSavedMenus(),
      loadOrderHistory(),
      loadTopOrders(),
      loadPaidOrders(),
      loadReceivedOrders()
    ]);
    setLoading(false);
  };

  const loadMenuItems = async () => {
    const { data, error } = await supabase
      .from('menu_items')
      .select(`
        *,
        menu_item_allergens(
          id,
          allergen_id,
          allergens(id, name)
        )
      `)
      .eq('available', true)
      .order('meal_type', { ascending: true });

    if (!error && data) {
      setMenuItems(data);
    }
  };

  const loadAllergens = async () => {
    const { data, error } = await supabase
      .from('allergens')
      .select('*')
      .order('name', { ascending: true });

    if (!error && data) {
      setAllergens(data);
    }
  };

  const loadStudentAllergens = async () => {
    const { data, error } = await supabase
      .from('student_allergens')
      .select('*, allergens(*)')
      .eq('student_id', user?.id);

    if (!error && data) {
      setStudentAllergens(data);
    }
  };

  const hasAllergyToIngredient = (allergenId: string): boolean => {
    return studentAllergens.some(sa => sa.allergen_id === allergenId);
  };

  const loadSubscriptions = async () => {
    // Update expired subscriptions first
    await supabase.rpc('update_subscription_status');

    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('student_id', user?.id)
      .eq('status', 'active')
      .gte('end_date', new Date().toISOString().split('T')[0]);

    if (!error && data) {
      setSubscriptions(data);
    }
  };

  const loadPaidOrders = async () => {
    const { data, error } = await supabase
      .from('student_orders')
      .select('*, menu_items(*)')
      .eq('student_id', user?.id)
      .eq('status', 'paid')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setPaidOrders(data as StudentOrder[]);
    }
  };

  const loadReceivedOrders = async () => {
    const { data, error } = await supabase
      .from('student_orders')
      .select('*, menu_items(*)')
      .eq('student_id', user?.id)
      .eq('status', 'received')
      .order('order_date', { ascending: false });

    if (!error && data) {
      setReceivedOrders(data as StudentOrder[]);
    }
  };

  const loadPreferences = async () => {
    const { data, error } = await supabase
      .from('student_preferences')
      .select('*')
      .eq('student_id', user?.id);

    if (!error && data) {
      setPreferences(data);
    }
  };

  const loadSinglePayments = async () => {
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase
      .from('single_meal_payments')
      .select('*')
      .eq('student_id', user?.id)
      .eq('payment_date', today);

    if (!error && data) {
      setSinglePayments(data);
    }
  };

  const loadExistingReviews = async () => {
    const { data, error } = await supabase
      .from('reviews')
      .select('id, menu_item_id, student_id, rating, comment');

    if (!error && data) {
      setExistingReviews(data);
    }
  };

  const loadTodayOrders = async () => {
    const today = new Date().toISOString().split('T')[0];

    // Загружаем текущие заказы (не оплаченные, не отмененные и не полученные)
    const { data, error } = await supabase
      .from('student_orders')
      .select('*, menu_items(*)')
      .eq('student_id', user?.id)
      .eq('order_date', today)
      .neq('status', 'cancelled')
      .neq('status', 'paid')
      .neq('status', 'received');

    if (!error && data) {
      setTodayOrders(data);
      const breakfastOrders = data.filter(order => order.meal_type === 'breakfast').map(o => o.menu_item_id);
      const lunchOrders = data.filter(order => order.meal_type === 'lunch').map(o => o.menu_item_id);
      setSelectedBreakfast(breakfastOrders);
      setSelectedLunch(lunchOrders);
    }

    // Загружаем ВСЕ заказы за день для проверки использования бесплатных блюд
    const { data: allOrders } = await supabase
      .from('student_orders')
      .select('id, student_id, menu_item_id, meal_type, order_date, status, created_at, menu_items(*)')
      .eq('student_id', user?.id)
      .eq('order_date', today)
      .neq('status', 'cancelled')
      .order('created_at', { ascending: true });

    if (allOrders) {
      setAllTodayOrders(allOrders);
    }
  };

  const loadOrderHistory = async () => {
    const { data: orders, error: ordersError } = await supabase
      .from('student_orders')
      .select('*, menu_items(*), created_at')
      .eq('student_id', user?.id)
      .eq('status', 'paid')
      .order('created_at', { ascending: false })
      .limit(100);

    if (!ordersError && orders) {
      const groupedByPayment = new Map<string, StudentOrder[]>();

      orders.forEach(order => {
        const createdTime = new Date(order.created_at).getTime();
        let foundGroup = false;

        for (const [key, group] of groupedByPayment.entries()) {
          const groupTime = new Date(group[0].created_at).getTime();
          if (Math.abs(createdTime - groupTime) < 5000) {
            group.push(order);
            foundGroup = true;
            break;
          }
        }

        if (!foundGroup) {
          groupedByPayment.set(order.created_at, [order]);
        }
      });

      const history: OrderHistory[] = [];
      groupedByPayment.forEach((ordersList) => {
        const totalAmount = ordersList.reduce((sum, order) => {
          return sum + (order.menu_items?.price || 0);
        }, 0);

        const firstOrder = ordersList[0];
        history.push({
          payment_id: firstOrder.id,
          payment_date: firstOrder.order_date,
          created_at: firstOrder.created_at,
          total_amount: totalAmount,
          orders: ordersList
        });
      });

      history.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      setOrderHistory(history);
    }
  };

  const loadTopOrders = async () => {
    const { data, error } = await supabase
      .from('student_orders')
      .select('menu_item_id, menu_items(*)')
      .eq('status', 'paid');

    if (!error && data) {
      const orderCounts = new Map<string, { item: MenuItem; count: number }>();

      data.forEach((order: any) => {
        if (order.menu_items) {
          const existing = orderCounts.get(order.menu_item_id);
          if (existing) {
            existing.count += 1;
          } else {
            orderCounts.set(order.menu_item_id, {
              item: order.menu_items,
              count: 1
            });
          }
        }
      });

      const sorted = Array.from(orderCounts.values())
        .sort((a, b) => b.count - a.count)
        .slice(0, 3);

      setTopOrders(sorted);
    }
  };

  const addItemToOrder = async (mealType: 'breakfast' | 'lunch', menuItemId: string) => {
    const today = new Date().toISOString().split('T')[0];
    const selectedItems = mealType === 'breakfast' ? selectedBreakfast : selectedLunch;

    if (selectedItems.includes(menuItemId)) {
      return;
    }

    const { error } = await supabase
      .from('student_orders')
      .insert({
        student_id: user?.id,
        menu_item_id: menuItemId,
        meal_type: mealType,
        order_date: today,
        status: 'pending'
      });

    if (error) {
      alert(error.message || 'Не удалось добавить блюдо в заказ');
      return;
    }

    const menuItem = menuItems.find(m => m.id === menuItemId);
    if (menuItem && user?.email) {
      const { data: cooks } = await supabase
        .from('profiles')
        .select('id')
        .eq('role', 'cook')
        .limit(1);

      if (cooks && cooks.length > 0) {
        await createNotification(
          cooks[0].id,
          'Новый заказ',
          `Ученик ${user.email} заказал "${menuItem.name}"`,
          'order'
        );
      }
    }

    await loadTodayOrders();
  };

  const removeItemFromOrder = async (mealType: 'breakfast' | 'lunch', menuItemId: string) => {
    const order = todayOrders.find(
      o => o.meal_type === mealType && o.menu_item_id === menuItemId
    );

    if (order) {
      await supabase
        .from('student_orders')
        .delete()
        .eq('id', order.id);

      await loadTodayOrders();
    }
  };

  const isOrderFreeWithSubscription = (order: StudentOrder): boolean => {
    // Проверяем, есть ли активный абонемент
    if (subscriptions.length === 0) return false;

    const today = new Date().toISOString().split('T')[0];

    // Проверяем, что заказ на сегодня
    if (order.order_date !== today) return false;

    // Находим ВСЕ заказы на этот тип еды на сегодня (включая оплаченные и полученные)
    const ordersForMealType = allTodayOrders.filter(o =>
      o.meal_type === order.meal_type &&
      o.order_date === today &&
      o.created_at
    ).sort((a, b) => new Date(a.created_at!).getTime() - new Date(b.created_at!).getTime());

    // Если это первый заказ на этот тип еды, то он бесплатный
    return ordersForMealType[0]?.id === order.id;
  };

  const confirmOrders = async () => {
    const pendingOrders = todayOrders.filter(order => order.status === 'pending');

    for (const order of pendingOrders) {
      await supabase
        .from('student_orders')
        .update({ status: 'confirmed' })
        .eq('id', order.id);
    }

    await loadTodayOrders();
  };

  const cancelOrder = async (orderId: string) => {
    await supabase
      .from('student_orders')
      .update({ status: 'cancelled' })
      .eq('id', orderId);

    await loadTodayOrders();
  };

  const cancelAllOrders = async () => {
    const confirmedOrders = todayOrders.filter(o => o.status === 'confirmed');

    for (const order of confirmedOrders) {
      await supabase
        .from('student_orders')
        .update({ status: 'cancelled' })
        .eq('id', order.id);
    }

    await loadTodayOrders();
  };

  const loadSavedMenus = async () => {
    const { data, error } = await supabase
      .from('saved_menus')
      .select('*')
      .eq('student_id', user?.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setSavedMenus(data);
    }
  };

  const saveCurrentMenu = async () => {
    if (!newMenuName.trim()) return;
    if (selectedBreakfast.length === 0 && selectedLunch.length === 0) return;

    const { error } = await supabase
      .from('saved_menus')
      .insert({
        student_id: user?.id,
        menu_name: newMenuName,
        breakfast_item_ids: selectedBreakfast,
        lunch_item_ids: selectedLunch
      });

    if (!error) {
      setNewMenuName('');
      setShowSaveDialog(false);
      await loadSavedMenus();
    }
  };

  const loadSavedMenu = async (menu: SavedMenu) => {
    const today = new Date().toISOString().split('T')[0];

    for (const order of todayOrders) {
      await supabase
        .from('student_orders')
        .delete()
        .eq('id', order.id);
    }

    const ordersToInsert = [
      ...menu.breakfast_item_ids.map(itemId => ({
        student_id: user?.id,
        menu_item_id: itemId,
        meal_type: 'breakfast' as const,
        order_date: today,
        status: 'pending'
      })),
      ...menu.lunch_item_ids.map(itemId => ({
        student_id: user?.id,
        menu_item_id: itemId,
        meal_type: 'lunch' as const,
        order_date: today,
        status: 'pending'
      }))
    ];

    if (ordersToInsert.length > 0) {
      await supabase
        .from('student_orders')
        .insert(ordersToInsert);
    }

    await loadTodayOrders();
  };

  const deleteSavedMenu = async (menuId: string) => {
    await supabase
      .from('saved_menus')
      .delete()
      .eq('id', menuId);

    await loadSavedMenus();
  };

  const handlePayment = async (itemId: string, amount: number, type: 'one_time' | 'subscription') => {
    const { error } = await supabase
      .from('payments')
      .insert({
        student_id: user?.id,
        amount,
        payment_type: type,
        status: 'completed'
      });

    if (!error) {
    }
  };


  const addStudentAllergen = async () => {
    if (!selectedAllergenId) return;

    const { error } = await supabase
      .from('student_allergens')
      .insert({
        student_id: user?.id,
        allergen_id: selectedAllergenId,
        severity: allergenSeverity,
        notes: allergenNotes
      });

    if (!error) {
      setSelectedAllergenId('');
      setAllergenSeverity('moderate');
      setAllergenNotes('');
      loadStudentAllergens();
    }
  };

  const deleteStudentAllergen = async (id: string) => {
    const { error } = await supabase
      .from('student_allergens')
      .delete()
      .eq('id', id);

    if (!error) {
      loadStudentAllergens();
    }
  };

  const addPreference = async () => {
    if (!newPreference.trim()) return;

    const { error } = await supabase
      .from('student_preferences')
      .insert({
        student_id: user?.id,
        preference: newPreference
      });

    if (!error) {
      setNewPreference('');
      loadPreferences();
    }
  };

  const deletePreference = async (id: string) => {
    const { error } = await supabase
      .from('student_preferences')
      .delete()
      .eq('id', id);

    if (!error) {
      loadPreferences();
    }
  };

  const createSubscription = async () => {
    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + subscriptionDays);

    const price = selectedMealType === 'both' ? 100 * subscriptionDays : 60 * subscriptionDays;

    const { error: paymentError } = await supabase
      .from('payments')
      .insert({
        student_id: user?.id,
        amount: price,
        payment_type: 'subscription',
        status: 'completed'
      });

    if (paymentError) {
      alert('Ошибка при оплате');
      return;
    }

    const { error: subError } = await supabase
      .from('subscriptions')
      .insert({
        student_id: user?.id,
        start_date: startDate.toISOString().split('T')[0],
        end_date: endDate.toISOString().split('T')[0],
        duration_days: subscriptionDays,
        price: price,
        status: 'active'
      });

    if (!subError) {
      if (user?.id) {
        await createNotification(
          user.id,
          'Абонемент активирован',
          `Ваш абонемент на ${subscriptionDays} дней успешно оплачен и активирован`,
          'subscription'
        );
      }
      downloadReceipt(price, selectedMealType, startDate, endDate);
      loadSubscriptions();
    }
  };

  const downloadReceipt = (amount: number, mealType: string, startDate: Date, endDate: Date) => {
    const receiptText = `
ШКОЛЬНАЯ СТОЛОВАЯ
==================
ЧЕК ОБ ОПЛАТЕ

Дата: ${new Date().toLocaleString()}
Номер чека: ${Date.now()}

АБОНЕМЕНТ НА ПИТАНИЕ
Тип: ${mealType === 'both' ? 'Завтрак и обед' : mealType === 'breakfast' ? 'Завтрак' : 'Обед'}
Период: ${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}
Количество дней: ${subscriptionDays}

ИТОГО: ${amount} ₽

Спасибо за покупку!
==================
    `.trim();

    const blob = new Blob([receiptText], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt_${Date.now()}.txt`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const submitReview = async (menuItemId: string, rating: number, comment: string) => {
    const existingReview = existingReviews.find(r => r.menu_item_id === menuItemId);

    if (existingReview) {
      const { error } = await supabase
        .from('reviews')
        .update({
          rating,
          comment
        })
        .eq('id', existingReview.id);

      if (!error) {
        loadExistingReviews();
      }
    } else {
      const { error } = await supabase
        .from('reviews')
        .insert({
          student_id: user?.id,
          menu_item_id: menuItemId,
          rating,
          comment
        });

      if (!error) {
        const menuItem = menuItems.find(m => m.id === menuItemId);
        if (menuItem) {
          const { data: cooks } = await supabase
            .from('profiles')
            .select('id')
            .eq('role', 'cook')
            .limit(1);

          if (cooks && cooks.length > 0) {
            await createNotification(
              cooks[0].id,
              'Новый отзыв',
              `Получен новый отзыв на блюдо "${menuItem.name}" (${rating} звезд)`,
              'review'
            );
          }
        }
        loadExistingReviews();
      }
    }
  };

  const buySingleMeal = async (mealType: 'breakfast' | 'lunch') => {
    const today = new Date().toISOString().split('T')[0];
    const amount = 60;

    const { data: paymentData, error: paymentError } = await supabase
      .from('payments')
      .insert({
        student_id: user?.id,
        amount,
        payment_type: 'one_time',
        status: 'completed'
      })
      .select()
      .single();

    if (paymentError) {
      return;
    }

    const { error } = await supabase
      .from('single_meal_payments')
      .insert({
        student_id: user?.id,
        meal_type: mealType,
        payment_date: today,
        amount,
        used: false
      });

    if (!error) {
      loadSinglePayments();
      generateReceipt(paymentData, mealType);
    }
  };

  const generateReceipt = (payment: any, mealType: string) => {
    const receiptContent = `
═══════════════════════════════════════
          ШКОЛЬНАЯ СТОЛОВАЯ
           ЧЕК №${payment.id.slice(0, 8)}
═══════════════════════════════════════

Дата: ${new Date(payment.created_at).toLocaleString('ru-RU')}
Тип оплаты: Разовая

───────────────────────────────────────
ТОВАРЫ/УСЛУГИ:
───────────────────────────────────────

${mealType === 'breakfast' ? 'Завтрак' : 'Обед'} (1 прием)
                                 60.00 ₽

───────────────────────────────────────
ИТОГО:                          60.00 ₽
───────────────────────────────────────

Статус: ${payment.status === 'completed' ? 'Оплачено' : 'В обработке'}
Способ оплаты: Электронная оплата

═══════════════════════════════════════
        Спасибо за покупку!
         Приятного аппетита!
═══════════════════════════════════════
    `;

    const blob = new Blob([receiptContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `receipt_${payment.id.slice(0, 8)}_${new Date().toISOString().split('T')[0]}.txt`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const breakfastItems = menuItems.filter(item => item.meal_type === 'breakfast');
  const lunchItems = menuItems.filter(item => item.meal_type === 'lunch');

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-gray-600">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-gray-50 to-green-50">
      <div className="max-w-7xl mx-auto p-6">
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-blue-200">
          <div className="flex items-center justify-between">
            <h1 className="text-4xl font-bold text-gray-800 flex items-center gap-3">
              <div className="bg-blue-100 rounded-xl p-3">
                <UtensilsCrossed className="w-10 h-10 text-blue-600" />
              </div>
              Панель ученика
            </h1>
            <NotificationBell />
          </div>
        </div>

        <div className="flex gap-3 mb-6 flex-wrap">
          <button
            onClick={() => setActiveTab('menu')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'menu'
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-blue-300'
            }`}
          >
            Меню
          </button>
          <button
            onClick={() => setActiveTab('payment')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'payment'
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-blue-300'
            }`}
          >
            Оплата
          </button>
          <button
            onClick={() => setActiveTab('pickup')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md relative ${
              activeTab === 'pickup'
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-blue-300'
            }`}
          >
            Отметка получения
            {paidOrders.length > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 rounded-full w-5 h-5 flex items-center justify-center text-white text-xs font-bold shadow-md animate-pulse">
                {paidOrders.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('allergies')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'allergies'
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-blue-300'
            }`}
          >
            Аллергии
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'reviews'
                ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-blue-300'
            }`}
          >
            Отзывы
          </button>
        </div>

        {activeTab === 'menu' && (
          <div className="space-y-8">
            {subscriptions.length > 0 && (
              <div className="bg-gradient-to-br from-violet-100 to-fuchsia-100 rounded-2xl p-6 border-2 border-violet-300 shadow-lg">
                <div className="flex items-start gap-4">
                  <div className="bg-violet-200 rounded-full p-3">
                    <CheckCircle className="w-8 h-8 text-violet-700 flex-shrink-0" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-2xl text-gray-800 mb-2">У вас активен абонемент!</h3>
                    <p className="text-base text-gray-700 mb-3">
                      Вы можете получить <span className="font-bold text-violet-700 bg-violet-200 px-2 py-1 rounded-lg">1 бесплатный завтрак</span> и{' '}
                      <span className="font-bold text-violet-700 bg-violet-200 px-2 py-1 rounded-lg">1 бесплатный обед</span> сегодня.
                    </p>
                    <div className="flex items-center gap-2 text-sm text-gray-700 bg-white/50 rounded-lg p-2 inline-flex">
                      <Calendar className="w-4 h-4 text-violet-600" />
                      <span>
                        Действует до: <span className="font-semibold">{new Date(subscriptions[0].end_date).toLocaleDateString('ru-RU')}</span> (осталось{' '}
                        <span className="font-bold text-violet-700">{Math.ceil((new Date(subscriptions[0].end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))} дней</span>)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl p-6 border-2 border-blue-200 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-blue-100 rounded-xl p-3">
                  <UtensilsCrossed className="w-7 h-7 text-blue-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-800">Мое меню на сегодня</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-gradient-to-br from-amber-50 to-orange-50 rounded-xl p-5 border-2 border-amber-200 shadow-md">
                  <div className="flex items-center gap-2 mb-4 pb-3 border-b-2 border-amber-200">
                    <div className="bg-amber-200 rounded-lg p-2">
                      <Calendar className="w-6 h-6 text-amber-700" />
                    </div>
                    <h3 className="font-bold text-xl text-gray-800">Завтрак</h3>
                  </div>

                  {selectedBreakfast.length > 0 && (
                    <div className="mb-4">
                      <p className="text-sm font-medium text-gray-600 mb-2">Выбранные блюда:</p>
                      <div className="space-y-2">
                        {selectedBreakfast.map((itemId, index) => {
                          const item = menuItems.find(m => m.id === itemId);
                          const order = todayOrders.find(o => o.meal_type === 'breakfast' && o.menu_item_id === itemId);
                          // Проверяем, бесплатен ли этот заказ
                          const isFree = order ? isOrderFreeWithSubscription(order) : false;
                          return item && (
                            <div key={itemId} className={`p-3 rounded-xl border-2 shadow-sm hover:shadow-md transition-all ${isFree ? 'bg-violet-50 border-violet-300' : 'bg-orange-50 border-orange-300'}`}>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                      <h4 className="font-semibold text-gray-800">{item.name}</h4>
                                      {isFree && (
                                        <span className="bg-purple-500 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                                          БЕСПЛАТНО
                                        </span>
                                      )}
                                    </div>
                                    <button
                                      onClick={() => removeItemFromOrder('breakfast', itemId)}
                                      className="text-red-500 hover:text-red-700 transition"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <p className="text-xs text-gray-600 mb-2">{item.description}</p>
                                  <div className="mb-2">
                                    <AllergensList menuItem={item} studentAllergenIds={studentAllergenIds} />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className={`font-semibold text-sm ${isFree ? 'text-purple-600 line-through' : 'text-green-600'}`}>
                                      {item.price} ₽
                                    </span>
                                    {order && (
                                      <span className={`text-xs px-2 py-1 rounded ${
                                        order.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                                        order.status === 'paid' ? 'bg-blue-100 text-blue-700' :
                                        'bg-yellow-100 text-yellow-700'
                                      }`}>
                                        {order.status === 'confirmed' ? 'Подтверждено' :
                                         order.status === 'paid' ? 'Оплачено' : 'Ожидает'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mb-3">
                    <input
                      type="text"
                      placeholder="Поиск по завтракам..."
                      value={breakfastMenuSearchQuery}
                      onChange={(e) => setBreakfastMenuSearchQuery(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                    />
                  </div>

                  <p className="text-sm font-medium text-gray-600 mb-2">Доступные блюда:</p>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {breakfastItems.filter(item =>
                      !selectedBreakfast.includes(item.id) &&
                      (item.name.toLowerCase().includes(breakfastMenuSearchQuery.toLowerCase()) ||
                       item.description.toLowerCase().includes(breakfastMenuSearchQuery.toLowerCase()))
                    ).map((item) => {
                      const outOfStock = item.stock === 0;
                      return (
                        <button
                          key={item.id}
                          onClick={() => !outOfStock && addItemToOrder('breakfast', item.id)}
                          disabled={outOfStock}
                          className={`w-full text-left p-3 border rounded-lg transition group ${
                            outOfStock
                              ? 'bg-gray-100 border-gray-300 opacity-60 cursor-not-allowed'
                              : 'bg-gray-50 hover:bg-orange-50 border-gray-200 hover:border-orange-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h4 className={`font-semibold ${outOfStock ? 'text-gray-500' : 'text-gray-800 group-hover:text-orange-600'} transition`}>
                                  {item.name}
                                </h4>
                                {outOfStock && (
                                  <span className="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full font-medium">
                                    Нет в наличии
                                  </span>
                                )}
                                {!outOfStock && item.stock < 5 && (
                                  <span className="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full font-medium">
                                    Осталось {item.stock} шт
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-600 mt-1">{item.description}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold ${outOfStock ? 'text-gray-400' : 'text-green-600'}`}>
                                {item.price} ₽
                              </span>
                              {!outOfStock && <Plus className="w-5 h-5 text-orange-500" />}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="bg-gradient-to-br from-blue-50 to-cyan-50 rounded-xl p-5 border-2 border-blue-200 shadow-md">
                  <div className="flex items-center gap-2 mb-4 pb-3 border-b-2 border-blue-200">
                    <div className="bg-blue-200 rounded-lg p-2">
                      <Calendar className="w-6 h-6 text-blue-700" />
                    </div>
                    <h3 className="font-bold text-xl text-gray-800">Обед</h3>
                  </div>

                  {selectedLunch.length > 0 && (
                    <div className="mb-4">
                      <p className="text-sm font-medium text-gray-600 mb-2">Выбранные блюда:</p>
                      <div className="space-y-2">
                        {selectedLunch.map((itemId, index) => {
                          const item = menuItems.find(m => m.id === itemId);
                          const order = todayOrders.find(o => o.meal_type === 'lunch' && o.menu_item_id === itemId);
                          // Проверяем, бесплатен ли этот заказ
                          const isFree = order ? isOrderFreeWithSubscription(order) : false;
                          return item && (
                            <div key={itemId} className={`p-3 rounded-xl border-2 shadow-sm hover:shadow-md transition-all ${isFree ? 'bg-violet-50 border-violet-300' : 'bg-blue-50 border-blue-300'}`}>
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex-1">
                                  <div className="flex items-center justify-between mb-1">
                                    <div className="flex items-center gap-2">
                                      <h4 className="font-semibold text-gray-800">{item.name}</h4>
                                      {isFree && (
                                        <span className="bg-purple-500 text-white text-xs px-2 py-0.5 rounded-full font-bold">
                                          БЕСПЛАТНО
                                        </span>
                                      )}
                                    </div>
                                    <button
                                      onClick={() => removeItemFromOrder('lunch', itemId)}
                                      className="text-red-500 hover:text-red-700 transition"
                                    >
                                      <X className="w-4 h-4" />
                                    </button>
                                  </div>
                                  <p className="text-xs text-gray-600 mb-2">{item.description}</p>
                                  <div className="mb-2">
                                    <AllergensList menuItem={item} studentAllergenIds={studentAllergenIds} />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className={`font-semibold text-sm ${isFree ? 'text-purple-600 line-through' : 'text-green-600'}`}>
                                      {item.price} ₽
                                    </span>
                                    {order && (
                                      <span className={`text-xs px-2 py-1 rounded ${
                                        order.status === 'confirmed' ? 'bg-green-100 text-green-700' :
                                        order.status === 'paid' ? 'bg-blue-100 text-blue-700' :
                                        'bg-yellow-100 text-yellow-700'
                                      }`}>
                                        {order.status === 'confirmed' ? 'Подтверждено' :
                                         order.status === 'paid' ? 'Оплачено' : 'Ожидает'}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mb-3">
                    <input
                      type="text"
                      placeholder="Поиск по обедам..."
                      value={lunchMenuSearchQuery}
                      onChange={(e) => setLunchMenuSearchQuery(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                  </div>

                  <p className="text-sm font-medium text-gray-600 mb-2">Доступные блюда:</p>
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {lunchItems.filter(item =>
                      !selectedLunch.includes(item.id) &&
                      (item.name.toLowerCase().includes(lunchMenuSearchQuery.toLowerCase()) ||
                       item.description.toLowerCase().includes(lunchMenuSearchQuery.toLowerCase()))
                    ).map((item) => {
                      const outOfStock = item.stock === 0;
                      return (
                        <button
                          key={item.id}
                          onClick={() => !outOfStock && addItemToOrder('lunch', item.id)}
                          disabled={outOfStock}
                          className={`w-full text-left p-3 border rounded-lg transition group ${
                            outOfStock
                              ? 'bg-gray-100 border-gray-300 opacity-60 cursor-not-allowed'
                              : 'bg-gray-50 hover:bg-blue-50 border-gray-200 hover:border-blue-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2">
                                <h4 className={`font-semibold ${outOfStock ? 'text-gray-500' : 'text-gray-800 group-hover:text-blue-600'} transition`}>
                                  {item.name}
                                </h4>
                                {outOfStock && (
                                  <span className="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full font-medium">
                                    Нет в наличии
                                  </span>
                                )}
                                {!outOfStock && item.stock < 5 && (
                                  <span className="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full font-medium">
                                    Осталось {item.stock} шт
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-gray-600 mt-1">{item.description}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold ${outOfStock ? 'text-gray-400' : 'text-green-600'}`}>
                                {item.price} ₽
                              </span>
                              {!outOfStock && <Plus className="w-5 h-5 text-blue-500" />}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {(selectedBreakfast.length > 0 || selectedLunch.length > 0) && (
                <div className="mt-6 bg-white rounded-lg p-4 border border-gray-200">
                  <div className="flex items-center justify-between mb-3">
                    <button
                      onClick={() => setShowSaveDialog(!showSaveDialog)}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition font-medium"
                    >
                      <Save className="w-4 h-4" />
                      Сохранить это меню
                    </button>
                  </div>

                  {showSaveDialog && (
                    <div className="mb-4 p-3 bg-blue-50 rounded-lg">
                      <input
                        type="text"
                        value={newMenuName}
                        onChange={(e) => setNewMenuName(e.target.value)}
                        placeholder="Название меню (например: Мое любимое меню)"
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent mb-2"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={saveCurrentMenu}
                          className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition font-medium"
                        >
                          Сохранить
                        </button>
                        <button
                          onClick={() => {
                            setShowSaveDialog(false);
                            setNewMenuName('');
                          }}
                          className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition font-medium"
                        >
                          Отмена
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-3 border-t border-gray-200">
                    <div>
                      {(() => {
                        let total = 0;
                        let discountFromSubscription = 0;

                        selectedBreakfast.forEach((id) => {
                          const item = menuItems.find(m => m.id === id);
                          const order = todayOrders.find(o => o.meal_type === 'breakfast' && o.menu_item_id === id);
                          if (item) {
                            total += item.price;
                            // Проверяем, бесплатен ли этот заказ
                            if (order && isOrderFreeWithSubscription(order)) {
                              discountFromSubscription += item.price;
                            }
                          }
                        });

                        selectedLunch.forEach((id) => {
                          const item = menuItems.find(m => m.id === id);
                          const order = todayOrders.find(o => o.meal_type === 'lunch' && o.menu_item_id === id);
                          if (item) {
                            total += item.price;
                            // Проверяем, бесплатен ли этот заказ
                            if (order && isOrderFreeWithSubscription(order)) {
                              discountFromSubscription += item.price;
                            }
                          }
                        });

                        const finalTotal = total - discountFromSubscription;

                        return (
                          <>
                            {discountFromSubscription > 0 && (
                              <>
                                <p className="text-sm text-gray-600">Сумма без скидки:</p>
                                <p className="text-lg text-gray-500 line-through">{total} ₽</p>
                                <p className="text-sm text-purple-600 font-medium mt-1">
                                  Скидка по абонементу: -{discountFromSubscription} ₽
                                </p>
                              </>
                            )}
                            <p className="text-sm text-gray-600 mt-2">Итоговая сумма:</p>
                            <p className="text-2xl font-bold text-green-600">{finalTotal} ₽</p>
                          </>
                        );
                      })()}
                    </div>
                    <div className="flex gap-3">
                      {todayOrders.some(o => o.status === 'pending') && (
                        <button
                          onClick={confirmOrders}
                          className="px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition font-semibold"
                        >
                          Подтвердить заказ
                        </button>
                      )}
                      <button
                        onClick={() => setActiveTab('payment')}
                        className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition font-semibold"
                      >
                        Перейти к оплате
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {savedMenus.length > 0 && (
                <div className="mt-6 bg-gradient-to-br from-teal-50 to-cyan-50 rounded-xl p-5 border-2 border-teal-200 shadow-md">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="bg-teal-200 rounded-lg p-2">
                      <BookmarkPlus className="w-6 h-6 text-teal-700" />
                    </div>
                    <h3 className="font-bold text-xl text-gray-800">Мои сохраненные меню</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {savedMenus.map((menu) => {
                      const breakfastItems = menu.breakfast_item_ids.map(id => menuItems.find(m => m.id === id)).filter(Boolean);
                      const lunchItems = menu.lunch_item_ids.map(id => menuItems.find(m => m.id === id)).filter(Boolean);
                      const totalPrice = [...breakfastItems, ...lunchItems].reduce((sum, item) => sum + (item?.price || 0), 0);

                      return (
                        <div key={menu.id} className="bg-white p-4 rounded-xl border-2 border-teal-200 hover:border-teal-400 hover:shadow-lg transition-all">
                          <div className="flex items-start justify-between mb-2">
                            <h4 className="font-semibold text-gray-800">{menu.menu_name}</h4>
                            <button
                              onClick={() => deleteSavedMenu(menu.id)}
                              className="text-red-500 hover:text-red-700 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <div className="space-y-1 text-sm text-gray-600 mb-3">
                            {breakfastItems.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 font-medium text-orange-600 mb-1">
                                  <Calendar className="w-3 h-3" />
                                  <span>Завтрак:</span>
                                </div>
                                <ul className="ml-5 space-y-1">
                                  {breakfastItems.map((item) => (
                                    <li key={item?.id} className="text-xs">
                                      {item?.name} ({item?.price} ₽)
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            {lunchItems.length > 0 && (
                              <div>
                                <div className="flex items-center gap-2 font-medium text-blue-600 mb-1">
                                  <Calendar className="w-3 h-3" />
                                  <span>Обед:</span>
                                </div>
                                <ul className="ml-5 space-y-1">
                                  {lunchItems.map((item) => (
                                    <li key={item?.id} className="text-xs">
                                      {item?.name} ({item?.price} ₽)
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                            <div className="font-semibold text-green-600 mt-2 pt-2 border-t border-gray-300">
                              Итого: {totalPrice} ₽
                            </div>
                          </div>
                          <button
                            onClick={() => loadSavedMenu(menu)}
                            className="w-full px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition font-medium text-sm"
                          >
                            Выбрать это меню
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {(() => {
              const reviewStats = new Map<string, { sum: number; count: number }>();

              existingReviews.forEach(review => {
                const stats = reviewStats.get(review.menu_item_id) || { sum: 0, count: 0 };
                stats.sum += review.rating;
                stats.count += 1;
                reviewStats.set(review.menu_item_id, stats);
              });

              const topItems = [...menuItems]
                .map(item => ({
                  ...item,
                  avgRating: reviewStats.has(item.id)
                    ? reviewStats.get(item.id)!.sum / reviewStats.get(item.id)!.count
                    : 0,
                  reviewCount: reviewStats.get(item.id)?.count || 0
                }))
                .filter(item => item.reviewCount > 0)
                .sort((a, b) => {
                  if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
                  return b.reviewCount - a.reviewCount;
                })
                .slice(0, 3);

              return topItems.length > 0 && (
                <>
                  <div className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-lg p-6 border border-yellow-200">
                    <h2 className="text-2xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                      <Trophy className="w-6 h-6 text-yellow-500" />
                      Топ-3 лучших блюд
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {topItems.map((item, index) => (
                        <div key={item.id} className="bg-white rounded-lg p-4 border-2 border-yellow-300 shadow-md hover:shadow-lg transition relative">
                          <div className="absolute -top-4 -right-4">
                            <Trophy className={`w-12 h-12 ${
                              index === 0 ? 'text-yellow-500 drop-shadow-lg' :
                              index === 1 ? 'text-gray-400 drop-shadow-md' :
                              'text-orange-600 drop-shadow-md'
                            } fill-current`} />
                          </div>
                          <h3 className="font-semibold text-lg text-gray-800 mb-2 pr-8">{item.name}</h3>
                          <p className="text-gray-600 text-sm mb-3">{item.description}</p>
                          <div className="mb-2">
                            <AllergensList menuItem={item} studentAllergenIds={studentAllergenIds} />
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="flex items-center">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-4 h-4 ${
                                    star <= Math.round(item.avgRating)
                                      ? 'text-yellow-500 fill-current'
                                      : 'text-gray-300'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-sm font-semibold text-gray-700">{item.avgRating.toFixed(1)}</span>
                            <span className="text-sm text-gray-500">
                              ({item.reviewCount} {item.reviewCount === 1 ? 'отзыв' : item.reviewCount < 5 ? 'отзыва' : 'отзывов'})
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {topOrders.length > 0 && (
                    <div className="bg-gradient-to-br from-green-50 to-teal-50 rounded-lg p-6 border border-green-200">
                      <h2 className="text-2xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                        <UtensilsCrossed className="w-6 h-6 text-green-500" />
                        Топ-3 самых заказываемых блюд
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {topOrders.map((orderData, index) => (
                          <div key={orderData.item.id} className="bg-white rounded-lg p-4 border-2 border-green-300 shadow-md hover:shadow-lg transition relative">
                            <div className="absolute -top-4 -right-4 bg-green-500 text-white rounded-full w-12 h-12 flex items-center justify-center font-bold text-xl shadow-lg">
                              {index + 1}
                            </div>
                            <h3 className="font-semibold text-lg text-gray-800 mb-2 pr-8">{orderData.item.name}</h3>
                            <p className="text-gray-600 text-sm mb-3">{orderData.item.description}</p>
                            <div className="mb-2">
                              <AllergensList menuItem={orderData.item} studentAllergenIds={studentAllergenIds} />
                            </div>
                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-200">
                              <span className="text-sm text-gray-600">Заказов:</span>
                              <span className="font-bold text-green-600 text-lg">{orderData.count}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}

            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-semibold text-gray-800">Завтраки</h2>
                <input
                  type="text"
                  placeholder="Поиск завтраков..."
                  value={breakfastSearchQuery}
                  onChange={(e) => setBreakfastSearchQuery(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent w-64"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {breakfastItems.filter(item =>
                  item.name.toLowerCase().includes(breakfastSearchQuery.toLowerCase()) ||
                  item.description.toLowerCase().includes(breakfastSearchQuery.toLowerCase())
                ).map((item) => {
                  const reviewStats = existingReviews
                    .filter(r => r.menu_item_id === item.id)
                    .reduce((acc, r) => ({ sum: acc.sum + r.rating, count: acc.count + 1 }), { sum: 0, count: 0 });
                  const avgRating = reviewStats.count > 0 ? reviewStats.sum / reviewStats.count : 0;

                  return (
                    <div key={item.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <h3 className="font-semibold text-lg text-gray-800">{item.name}</h3>
                      <p className="text-gray-600 text-sm mt-1 mb-2">{item.description}</p>
                      <div className="mb-2">
                        <AllergensList menuItem={item} studentAllergenIds={studentAllergenIds} />
                      </div>
                      {reviewStats.count > 0 && (
                        <div className="flex items-center gap-2 mt-2">
                          <div className="flex items-center">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= Math.round(avgRating)
                                    ? 'text-yellow-500 fill-current'
                                    : 'text-gray-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-sm font-semibold text-gray-700">{avgRating.toFixed(1)}</span>
                          <span className="text-xs text-gray-500">
                            ({reviewStats.count})
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-2xl font-semibold text-gray-800">Обеды</h2>
                <input
                  type="text"
                  placeholder="Поиск обедов..."
                  value={lunchSearchQuery}
                  onChange={(e) => setLunchSearchQuery(e.target.value)}
                  className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent w-64"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {lunchItems.filter(item =>
                  item.name.toLowerCase().includes(lunchSearchQuery.toLowerCase()) ||
                  item.description.toLowerCase().includes(lunchSearchQuery.toLowerCase())
                ).map((item) => {
                  const reviewStats = existingReviews
                    .filter(r => r.menu_item_id === item.id)
                    .reduce((acc, r) => ({ sum: acc.sum + r.rating, count: acc.count + 1 }), { sum: 0, count: 0 });
                  const avgRating = reviewStats.count > 0 ? reviewStats.sum / reviewStats.count : 0;

                  return (
                    <div key={item.id} className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                      <h3 className="font-semibold text-lg text-gray-800">{item.name}</h3>
                      <p className="text-gray-600 text-sm mt-1 mb-2">{item.description}</p>
                      <div className="mb-2">
                        <AllergensList menuItem={item} studentAllergenIds={studentAllergenIds} />
                      </div>
                      {reviewStats.count > 0 && (
                        <div className="flex items-center gap-2 mt-2">
                          <div className="flex items-center">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`w-3.5 h-3.5 ${
                                  star <= Math.round(avgRating)
                                    ? 'text-yellow-500 fill-current'
                                    : 'text-gray-300'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-sm font-semibold text-gray-700">{avgRating.toFixed(1)}</span>
                          <span className="text-xs text-gray-500">
                            ({reviewStats.count})
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'payment' && (
          <div className="space-y-6">
            {todayOrders.filter(o => o.status === 'confirmed').length > 0 ? (
              <div className="bg-white rounded-2xl p-6 border-2 border-emerald-200 shadow-lg">
                <div className="flex items-center gap-3 mb-6">
                  <div className="bg-emerald-100 rounded-xl p-3">
                    <CreditCard className="w-7 h-7 text-emerald-600" />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-800">Подтвержденные заказы на сегодня</h2>
                </div>
                <div className="space-y-3">
                  {todayOrders.filter(o => o.status === 'confirmed').map((order) => {
                    const menuItem = menuItems.find(m => m.id === order.menu_item_id);
                    const isFree = isOrderFreeWithSubscription(order);
                    return menuItem && (
                      <div key={order.id} className={`bg-white p-4 rounded-xl border-2 shadow-md hover:shadow-lg transition-all ${isFree ? 'border-violet-300 bg-violet-50' : 'border-gray-200'}`}>
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="font-semibold text-lg">{menuItem.name}</h3>
                              {isFree && (
                                <span className="bg-purple-500 text-white text-xs px-2 py-1 rounded-full font-bold">
                                  БЕСПЛАТНО
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-gray-600">
                              {order.meal_type === 'breakfast' ? 'Завтрак' : 'Обед'}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">{menuItem.description}</p>
                            {isFree && (
                              <p className="text-xs text-purple-600 mt-2 font-medium">
                                ✓ Включено в абонемент
                              </p>
                            )}
                          </div>
                          <div className="text-right flex flex-col items-end gap-2">
                            <p className={`text-2xl font-bold ${isFree ? 'text-purple-600 line-through' : 'text-green-600'}`}>
                              {menuItem.price} ₽
                            </p>
                            {isFree && (
                              <p className="text-xl font-bold text-green-600">0 ₽</p>
                            )}
                            <button
                              onClick={() => cancelOrder(order.id)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition font-medium text-sm"
                            >
                              <X className="w-4 h-4" />
                              Отменить
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  <div className="bg-white p-6 rounded-lg border-2 border-green-300 shadow-md">
                    <div className="mb-4">
                      {(() => {
                        const confirmedOrders = todayOrders.filter(o => o.status === 'confirmed');
                        const totalBeforeDiscount = confirmedOrders.reduce((sum, order) => {
                          const item = menuItems.find(m => m.id === order.menu_item_id);
                          return sum + (item?.price || 0);
                        }, 0);

                        const discount = confirmedOrders.reduce((sum, order) => {
                          if (isOrderFreeWithSubscription(order)) {
                            const item = menuItems.find(m => m.id === order.menu_item_id);
                            return sum + (item?.price || 0);
                          }
                          return sum;
                        }, 0);

                        const finalTotal = totalBeforeDiscount - discount;

                        return (
                          <>
                            {discount > 0 && (
                              <div className="mb-3 pb-3 border-b border-gray-200">
                                <div className="flex justify-between text-gray-600 mb-1">
                                  <span>Сумма без скидки:</span>
                                  <span className="line-through">{totalBeforeDiscount} ₽</span>
                                </div>
                                <div className="flex justify-between text-purple-600 font-semibold">
                                  <span>Скидка по абонементу:</span>
                                  <span>-{discount} ₽</span>
                                </div>
                              </div>
                            )}
                            <div className="flex items-baseline gap-3">
                              <span className="text-xl font-semibold text-gray-800">Итого к оплате:</span>
                              <span className="text-3xl font-bold text-green-600">{finalTotal} ₽</span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={async () => {
                          const confirmedOrders = todayOrders.filter(o => o.status === 'confirmed');
                          const totalAmount = confirmedOrders.reduce((sum, order) => {
                            // Если заказ бесплатный по абонементу, не учитываем его цену
                            if (isOrderFreeWithSubscription(order)) {
                              return sum;
                            }
                            const item = menuItems.find(m => m.id === order.menu_item_id);
                            return sum + (item?.price || 0);
                          }, 0);

                          if (totalAmount > 0) {
                            await supabase.from('payments').insert({
                              student_id: user?.id,
                              amount: totalAmount,
                              payment_type: 'one_time',
                              status: 'completed'
                            });
                          }

                          for (const order of confirmedOrders) {
                            await supabase
                              .from('student_orders')
                              .update({ status: 'paid' })
                              .eq('id', order.id);
                          }

                          if (user?.id && totalAmount > 0) {
                            await notifyOrderPaid(user.id, totalAmount);
                          }

                          setSelectedBreakfast([]);
                          setSelectedLunch([]);
                          await loadTodayOrders();
                          await loadOrderHistory();
                          await loadTopOrders();
                          await loadPaidOrders();
                        }}
                        className="bg-green-500 text-white py-4 rounded-lg hover:bg-green-600 transition font-semibold flex items-center justify-center gap-2 text-lg shadow-md"
                      >
                        <CreditCard className="w-6 h-6" />
                        Подтвердить оплату
                      </button>
                      <button
                        onClick={cancelAllOrders}
                        className="bg-red-500 text-white py-4 rounded-lg hover:bg-red-600 transition font-semibold flex items-center justify-center gap-2 text-lg shadow-md"
                      >
                        <X className="w-6 h-6" />
                        Отменить заказ
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-gray-50 rounded-lg p-8 border border-gray-200 text-center">
                <CreditCard className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h2 className="text-xl font-semibold text-gray-800 mb-2">Нет заказов для оплаты</h2>
                <p className="text-gray-600 mb-4">
                  Перейдите во вкладку "Меню", выберите блюда и подтвердите заказ, чтобы перейти к оплате.
                </p>
                <button
                  onClick={() => setActiveTab('menu')}
                  className="px-6 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition font-semibold"
                >
                  Перейти к меню
                </button>
              </div>
            )}

            {orderHistory.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-500" />
                  История заказов
                </h3>
                <div className="space-y-3">
                  {orderHistory.map((history) => (
                    <div key={history.payment_id} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                      <button
                        onClick={() => setExpandedOrderId(expandedOrderId === history.payment_id ? null : history.payment_id)}
                        className="w-full p-4 flex items-center justify-between hover:bg-gray-50 transition"
                      >
                        <div className="flex-1 text-left">
                          <div className="flex items-center gap-3">
                            <Calendar className="w-5 h-5 text-blue-500" />
                            <div>
                              <p className="font-semibold text-gray-800">
                                Оплата {new Date(history.created_at).toLocaleDateString('ru-RU')}
                              </p>
                              <p className="text-sm text-gray-600">
                                {new Date(history.created_at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })} - Заказ на {new Date(history.payment_date).toLocaleDateString('ru-RU')}
                              </p>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="font-bold text-green-600 text-lg">{history.total_amount} ₽</p>
                            <p className="text-xs text-gray-500">{history.orders.length} {history.orders.length === 1 ? 'блюдо' : history.orders.length < 5 ? 'блюда' : 'блюд'}</p>
                          </div>
                          <div className={`transform transition-transform ${expandedOrderId === history.payment_id ? 'rotate-180' : ''}`}>
                            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </div>
                        </div>
                      </button>

                      {expandedOrderId === history.payment_id && (
                        <div className="border-t border-gray-200 p-4 bg-gray-50">
                          <h4 className="text-sm font-semibold text-gray-700 mb-3">Детали заказа:</h4>
                          <div className="space-y-2">
                            {history.orders.map((order) => {
                              const menuItem = order.menu_items;
                              return menuItem && (
                                <div key={order.id} className="bg-white p-3 rounded-lg border border-gray-200">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                      <h5 className="font-semibold text-gray-800">{menuItem.name}</h5>
                                      <p className="text-xs text-gray-600 mt-1">{menuItem.description}</p>
                                      <div className="flex items-center gap-2 mt-2">
                                        <span className={`text-xs px-2 py-1 rounded ${
                                          order.meal_type === 'breakfast'
                                            ? 'bg-orange-100 text-orange-700'
                                            : 'bg-blue-100 text-blue-700'
                                        }`}>
                                          {order.meal_type === 'breakfast' ? 'Завтрак' : 'Обед'}
                                        </span>
                                      </div>
                                    </div>
                                    <div className="text-right ml-3">
                                      <p className="font-bold text-green-600">{menuItem.price} ₽</p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-gradient-to-br from-purple-50 to-pink-50 rounded-lg p-6 border border-purple-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Calendar className="w-6 h-6 text-purple-500" />
                Абонемент на питание
              </h2>

              {subscriptions.length > 0 ? (
                <div className="mb-6">
                  <div className="bg-white rounded-lg p-4 border-2 border-purple-300 shadow-md">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CheckCircle className="w-5 h-5 text-green-500" />
                          <h3 className="font-semibold text-lg text-gray-800">Активный абонемент</h3>
                        </div>
                        <div className="space-y-1 text-sm text-gray-700">
                          <p>
                            <span className="font-medium">Период:</span>{' '}
                            {new Date(subscriptions[0].start_date).toLocaleDateString('ru-RU')} -{' '}
                            {new Date(subscriptions[0].end_date).toLocaleDateString('ru-RU')}
                          </p>
                          <p>
                            <span className="font-medium">Осталось дней:</span>{' '}
                            {Math.ceil((new Date(subscriptions[0].end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))}
                          </p>
                          <p className="text-green-600 font-medium mt-2">
                            ✓ 1 бесплатный завтрак и 1 бесплатный обед каждый день
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-purple-600">{subscriptions[0].price} ₽</p>
                        <p className="text-xs text-gray-500">{subscriptions[0].duration_days} дней</p>
                      </div>
                    </div>
                  </div>
                  <p className="text-sm text-gray-600 mt-3 bg-blue-50 p-3 rounded-lg border border-blue-200">
                    <AlertCircle className="w-4 h-4 inline mr-1 text-blue-500" />
                    С абонементом вы можете брать 1 блюдо на завтрак и 1 блюдо на обед бесплатно каждый день. Дополнительные блюда оплачиваются отдельно.
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-gray-700 mb-4">
                    Купите абонемент и получайте 1 бесплатное блюдо на завтрак и 1 на обед каждый день!
                  </p>

                  <div className="bg-white rounded-lg p-5 border border-gray-200 mb-4">
                    <h3 className="font-semibold text-gray-800 mb-4">Выберите длительность абонемента:</h3>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                      <button
                        onClick={() => setSelectedSubscriptionDuration(7)}
                        className={`p-4 rounded-lg border-2 transition ${
                          selectedSubscriptionDuration === 7
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-300 hover:border-purple-300'
                        }`}
                      >
                        <div className="text-center">
                          <p className="text-lg font-bold text-gray-800">7 дней</p>
                          <p className="text-2xl font-bold text-purple-600 mt-2">420 ₽</p>
                          <p className="text-xs text-gray-500 mt-1">60 ₽/день</p>
                        </div>
                      </button>

                      <button
                        onClick={() => setSelectedSubscriptionDuration(14)}
                        className={`p-4 rounded-lg border-2 transition ${
                          selectedSubscriptionDuration === 14
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-300 hover:border-purple-300'
                        }`}
                      >
                        <div className="text-center">
                          <div className="relative">
                            <p className="text-lg font-bold text-gray-800">14 дней</p>
                            <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">-10%</span>
                          </div>
                          <p className="text-2xl font-bold text-purple-600 mt-2">756 ₽</p>
                          <p className="text-xs text-gray-500 mt-1">54 ₽/день</p>
                        </div>
                      </button>

                      <button
                        onClick={() => setSelectedSubscriptionDuration(30)}
                        className={`p-4 rounded-lg border-2 transition ${
                          selectedSubscriptionDuration === 30
                            ? 'border-purple-500 bg-purple-50'
                            : 'border-gray-300 hover:border-purple-300'
                        }`}
                      >
                        <div className="text-center">
                          <div className="relative">
                            <p className="text-lg font-bold text-gray-800">30 дней</p>
                            <span className="absolute -top-2 -right-2 bg-green-500 text-white text-xs px-2 py-0.5 rounded-full">-20%</span>
                          </div>
                          <p className="text-2xl font-bold text-purple-600 mt-2">1440 ₽</p>
                          <p className="text-xs text-gray-500 mt-1">48 ₽/день</p>
                        </div>
                      </button>
                    </div>

                    <div className="bg-purple-50 p-4 rounded-lg border border-purple-200 mb-4">
                      <h4 className="font-semibold text-gray-800 mb-2">Что включено:</h4>
                      <ul className="space-y-2 text-sm text-gray-700">
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                          <span>1 бесплатное блюдо на завтрак каждый день</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                          <span>1 бесплатное блюдо на обед каждый день</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                          <span>Возможность заказывать дополнительные блюда по обычной цене</span>
                        </li>
                        <li className="flex items-start gap-2">
                          <CheckCircle className="w-4 h-4 text-green-500 mt-0.5 flex-shrink-0" />
                          <span>Действует на любые блюда из меню</span>
                        </li>
                      </ul>
                    </div>

                    <button
                      onClick={async () => {
                        const prices: {[key: number]: number} = {
                          7: 420,
                          14: 756,
                          30: 1440
                        };

                        const price = prices[selectedSubscriptionDuration];
                        const startDate = new Date();
                        const endDate = new Date();
                        endDate.setDate(endDate.getDate() + selectedSubscriptionDuration - 1);

                        const { error: subError } = await supabase
                          .from('subscriptions')
                          .insert({
                            student_id: user?.id,
                            start_date: startDate.toISOString().split('T')[0],
                            end_date: endDate.toISOString().split('T')[0],
                            duration_days: selectedSubscriptionDuration,
                            price: price,
                            status: 'active'
                          });

                        if (!subError) {
                          await supabase.from('payments').insert({
                            student_id: user?.id,
                            amount: price,
                            payment_type: 'subscription',
                            status: 'completed'
                          });

                          await loadSubscriptions();
                        }
                      }}
                      className="w-full bg-purple-500 text-white py-4 rounded-lg hover:bg-purple-600 transition font-semibold flex items-center justify-center gap-2 text-lg shadow-md"
                    >
                      <CreditCard className="w-6 h-6" />
                      Купить абонемент на {selectedSubscriptionDuration} дней за{' '}
                      {selectedSubscriptionDuration === 7 ? '420' : selectedSubscriptionDuration === 14 ? '756' : '1440'} ₽
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {activeTab === 'pickup' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 border-2 border-green-200 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-green-100 rounded-xl p-3">
                  <UtensilsCrossed className="w-7 h-7 text-green-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-800">Отметка получения заказов</h2>
              </div>

              {paidOrders.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-gray-600">У вас нет оплаченных заказов для получения</p>
                </div>
              ) : (
                (() => {
                  const ordersByDate = new Map<string, StudentOrder[]>();
                  paidOrders.forEach(order => {
                    const date = order.order_date;
                    if (!ordersByDate.has(date)) {
                      ordersByDate.set(date, []);
                    }
                    ordersByDate.get(date)?.push(order);
                  });

                  const sortedDates = Array.from(ordersByDate.keys()).sort((a, b) =>
                    new Date(a).getTime() - new Date(b).getTime()
                  );

                  return (
                    <div className="space-y-4">
                      {sortedDates.map(date => {
                        const orders = ordersByDate.get(date) || [];
                        const breakfastOrders = orders.filter(o => o.meal_type === 'breakfast');
                        const lunchOrders = orders.filter(o => o.meal_type === 'lunch');

                        return (
                          <div key={date} className="bg-white p-5 rounded-lg border-2 border-gray-200 shadow-sm">
                            <div className="flex items-start justify-between gap-4 mb-4">
                              <div className="flex-1">
                                <h3 className="font-bold text-xl text-gray-800 mb-3">
                                  {new Date(date).toLocaleDateString('ru-RU', {
                                    weekday: 'long',
                                    year: 'numeric',
                                    month: 'long',
                                    day: 'numeric'
                                  })}
                                </h3>

                                {breakfastOrders.length > 0 && (
                                  <div className="mb-3">
                                    <h4 className="font-semibold text-orange-600 mb-2 flex items-center gap-2">
                                      <Calendar className="w-4 h-4" />
                                      Завтрак
                                    </h4>
                                    <div className="space-y-1 ml-6">
                                      {breakfastOrders.map(order => {
                                        const menuItem = order.menu_items || menuItems.find(m => m.id === order.menu_item_id);
                                        return menuItem && (
                                          <div key={order.id} className="text-sm">
                                            <span className="font-medium">{menuItem.name}</span>
                                            <span className="text-gray-500 text-xs ml-2">({menuItem.price} ₽)</span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}

                                {lunchOrders.length > 0 && (
                                  <div>
                                    <h4 className="font-semibold text-blue-600 mb-2 flex items-center gap-2">
                                      <Calendar className="w-4 h-4" />
                                      Обед
                                    </h4>
                                    <div className="space-y-1 ml-6">
                                      {lunchOrders.map(order => {
                                        const menuItem = order.menu_items || menuItems.find(m => m.id === order.menu_item_id);
                                        return menuItem && (
                                          <div key={order.id} className="text-sm">
                                            <span className="font-medium">{menuItem.name}</span>
                                            <span className="text-gray-500 text-xs ml-2">({menuItem.price} ₽)</span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                )}
                              </div>

                              <button
                                onClick={async () => {
                                  for (const order of orders) {
                                    await supabase
                                      .from('student_orders')
                                      .update({ status: 'received' })
                                      .eq('id', order.id);

                                    if (user?.id) {
                                      const menuItem = menuItems.find(m => m.id === order.menu_item_id);
                                      if (menuItem) {
                                        await notifyOrderReceived(user.id, menuItem.name);
                                      }
                                    }
                                  }
                                  await loadPaidOrders();
                                  await loadReceivedOrders();
                                  await loadTodayOrders();
                                  await loadMenuItems();
                                }}
                                className="flex items-center gap-2 px-6 py-3 bg-green-500 text-white rounded-lg hover:bg-green-600 transition font-semibold shadow-md whitespace-nowrap"
                              >
                                <CheckCircle className="w-5 h-5" />
                                Подтвердить получение
                              </button>
                            </div>

                            <div className="pt-3 border-t border-gray-200">
                              <p className="text-sm text-gray-600">
                                Всего блюд: <span className="font-semibold text-gray-800">{orders.length}</span>
                                <span className="mx-2">•</span>
                                Итого: <span className="font-semibold text-green-600">
                                  {orders.reduce((sum, order) => {
                                    const menuItem = order.menu_items || menuItems.find(m => m.id === order.menu_item_id);
                                    return sum + (menuItem?.price || 0);
                                  }, 0)} ₽
                                </span>
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()
              )}

              {paidOrders.length > 0 && (
                <div className="mt-4 bg-blue-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-700">
                    Всего дат с заказами: <span className="font-bold text-blue-600">{new Set(paidOrders.map(o => o.order_date)).size}</span>
                    <span className="mx-2">•</span>
                    Всего блюд к получению: <span className="font-bold text-blue-600">{paidOrders.length}</span>
                  </p>
                </div>
              )}
            </div>

            {receivedOrders.length > 0 && (
              <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
                <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  История полученных заказов
                </h2>

                <div className="space-y-3">
                  {(() => {
                    const ordersByDate = new Map<string, StudentOrder[]>();
                    receivedOrders.forEach(order => {
                      const date = order.order_date;
                      if (!ordersByDate.has(date)) {
                        ordersByDate.set(date, []);
                      }
                      ordersByDate.get(date)?.push(order);
                    });

                    const sortedDates = Array.from(ordersByDate.keys()).sort((a, b) =>
                      new Date(b).getTime() - new Date(a).getTime()
                    );

                    return sortedDates.map(date => {
                      const orders = ordersByDate.get(date) || [];
                      const breakfastOrders = orders.filter(o => o.meal_type === 'breakfast');
                      const lunchOrders = orders.filter(o => o.meal_type === 'lunch');
                      const isExpanded = expandedReceivedDate === date;

                      return (
                        <div key={date} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                          <button
                            onClick={() => setExpandedReceivedDate(isExpanded ? null : date)}
                            className="w-full p-4 flex items-center justify-between hover:bg-gray-50 transition"
                          >
                            <div className="flex-1 text-left">
                              <div className="flex items-center gap-3">
                                <CheckCircle className="w-5 h-5 text-green-500" />
                                <div>
                                  <p className="font-semibold text-gray-800">
                                    {new Date(date).toLocaleDateString('ru-RU', {
                                      weekday: 'long',
                                      year: 'numeric',
                                      month: 'long',
                                      day: 'numeric'
                                    })}
                                  </p>
                                  <p className="text-sm text-gray-600">
                                    {orders.length} {orders.length === 1 ? 'блюдо' : orders.length < 5 ? 'блюда' : 'блюд'} получено
                                  </p>
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-4">
                              <div className="text-right">
                                <p className="font-bold text-green-600 text-lg">
                                  {orders.reduce((sum, order) => {
                                    const menuItem = order.menu_items || menuItems.find(m => m.id === order.menu_item_id);
                                    return sum + (menuItem?.price || 0);
                                  }, 0)} ₽
                                </p>
                              </div>
                              <div className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`}>
                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                              </div>
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="border-t border-gray-200 p-4 bg-gray-50">
                              <h4 className="text-sm font-semibold text-gray-700 mb-3">Детали заказа:</h4>

                              {breakfastOrders.length > 0 && (
                                <div className="mb-4">
                                  <h5 className="font-semibold text-orange-600 mb-2 flex items-center gap-2">
                                    <Calendar className="w-4 h-4" />
                                    Завтрак
                                  </h5>
                                  <div className="space-y-2 ml-6">
                                    {breakfastOrders.map(order => {
                                      const menuItem = order.menu_items || menuItems.find(m => m.id === order.menu_item_id);
                                      return menuItem && (
                                        <div key={order.id} className="bg-white p-3 rounded-lg border border-gray-200">
                                          <div className="flex items-start justify-between">
                                            <div className="flex-1">
                                              <h6 className="font-semibold text-gray-800">{menuItem.name}</h6>
                                              <p className="text-xs text-gray-600 mt-1">{menuItem.description}</p>
                                              <div className="mt-2">
                                                <AllergensList menuItem={menuItem} studentAllergenIds={studentAllergenIds} />
                                              </div>
                                            </div>
                                            <div className="text-right ml-3">
                                              <p className="font-bold text-green-600">{menuItem.price} ₽</p>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {lunchOrders.length > 0 && (
                                <div>
                                  <h5 className="font-semibold text-blue-600 mb-2 flex items-center gap-2">
                                    <Calendar className="w-4 h-4" />
                                    Обед
                                  </h5>
                                  <div className="space-y-2 ml-6">
                                    {lunchOrders.map(order => {
                                      const menuItem = order.menu_items || menuItems.find(m => m.id === order.menu_item_id);
                                      return menuItem && (
                                        <div key={order.id} className="bg-white p-3 rounded-lg border border-gray-200">
                                          <div className="flex items-start justify-between">
                                            <div className="flex-1">
                                              <h6 className="font-semibold text-gray-800">{menuItem.name}</h6>
                                              <p className="text-xs text-gray-600 mt-1">{menuItem.description}</p>
                                              <div className="mt-2">
                                                <AllergensList menuItem={menuItem} studentAllergenIds={studentAllergenIds} />
                                              </div>
                                            </div>
                                            <div className="text-right ml-3">
                                              <p className="font-bold text-green-600">{menuItem.price} ₽</p>
                                            </div>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    });
                  })()}
                </div>

                <div className="mt-4 bg-green-50 p-4 rounded-lg">
                  <p className="text-sm text-gray-700">
                    Всего получено заказов: <span className="font-bold text-green-600">{receivedOrders.length}</span>
                    <span className="mx-2">•</span>
                    Уникальных дат: <span className="font-bold text-green-600">{new Set(receivedOrders.map(o => o.order_date)).size}</span>
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'allergies' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 border-2 border-red-200 shadow-lg">
              <div className="flex items-center gap-3 mb-6">
                <div className="bg-red-100 rounded-xl p-3">
                  <AlertCircle className="w-7 h-7 text-red-600" />
                </div>
                <h2 className="text-2xl font-bold text-gray-800">Мои аллергии</h2>
              </div>

              <div className="space-y-4">
                <div className="bg-gradient-to-br from-red-50 to-orange-50 p-5 rounded-xl border-2 border-red-200 shadow-md">
                  <h3 className="font-bold text-lg text-gray-800 mb-4">Добавить аллергию</h3>
                  <div className="space-y-3">
                    <select
                      value={selectedAllergenId}
                      onChange={(e) => setSelectedAllergenId(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">Выберите аллерген...</option>
                      {allergens
                        .filter(allergen => !studentAllergens.some(sa => sa.allergen_id === allergen.id))
                        .map((allergen) => (
                          <option key={allergen.id} value={allergen.id}>
                            {allergen.name}
                            {allergen.description ? ` - ${allergen.description}` : ''}
                          </option>
                        ))}
                    </select>

                    <select
                      value={allergenSeverity}
                      onChange={(e) => setAllergenSeverity(e.target.value as any)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="mild">Легкая реакция</option>
                      <option value="moderate">Средняя реакция</option>
                      <option value="severe">Тяжелая реакция</option>
                    </select>

                    <input
                      type="text"
                      value={allergenNotes}
                      onChange={(e) => setAllergenNotes(e.target.value)}
                      placeholder="Примечания (необязательно)..."
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />

                    <button
                      onClick={addStudentAllergen}
                      disabled={!selectedAllergenId}
                      className="w-full bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600 transition disabled:bg-gray-300 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      Добавить аллергию
                    </button>
                  </div>
                </div>

                {studentAllergens.length > 0 ? (
                  <div className="space-y-3">
                    <h3 className="font-semibold text-gray-700">Ваши аллергии:</h3>
                    {studentAllergens.map((studentAllergen) => (
                      <div key={studentAllergen.id} className="bg-white rounded-lg p-4 border border-gray-200">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <h4 className="font-semibold text-gray-800">{studentAllergen.allergens?.name}</h4>
                              <span className={`text-xs px-2 py-1 rounded ${
                                studentAllergen.severity === 'severe' ? 'bg-red-100 text-red-700' :
                                studentAllergen.severity === 'moderate' ? 'bg-yellow-100 text-yellow-700' :
                                'bg-green-100 text-green-700'
                              }`}>
                                {studentAllergen.severity === 'severe' ? 'Тяжелая' :
                                 studentAllergen.severity === 'moderate' ? 'Средняя' : 'Легкая'}
                              </span>
                            </div>
                            {studentAllergen.allergens?.description && (
                              <p className="text-sm text-gray-600 mb-1">{studentAllergen.allergens.description}</p>
                            )}
                            {studentAllergen.notes && (
                              <p className="text-sm text-gray-500 italic">Примечание: {studentAllergen.notes}</p>
                            )}
                          </div>
                          <button
                            onClick={() => deleteStudentAllergen(studentAllergen.id)}
                            className="text-red-500 hover:text-red-700 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>У вас пока нет добавленных аллергий</p>
                  </div>
                )}
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Пищевые предпочтения</h2>
              <div className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newPreference}
                    onChange={(e) => setNewPreference(e.target.value)}
                    placeholder="Например: Вегетарианство"
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <button
                    onClick={addPreference}
                    className="bg-blue-500 text-white px-6 py-2 rounded-lg hover:bg-blue-600 transition"
                  >
                    Добавить
                  </button>
                </div>

                {preferences.length > 0 ? (
                  <div className="space-y-2">
                    {preferences.map((pref) => (
                      <div key={pref.id} className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-200">
                        <span className="font-medium">{pref.preference}</span>
                        <button
                          onClick={() => deletePreference(pref.id)}
                          className="text-red-500 hover:text-red-700 transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    <p>У вас пока нет добавленных предпочтений</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-xl p-6 shadow-lg">
              <div className="flex items-center justify-between">
                <div className="text-white">
                  <h2 className="text-2xl font-bold mb-2">Поделитесь своим мнением</h2>
                  <p className="text-blue-100">Помогите нам улучшить качество блюд в столовой</p>
                </div>
                <button
                  onClick={() => navigate('/create-review')}
                  className="bg-white hover:bg-gray-50 text-blue-600 font-semibold py-3 px-6 rounded-lg transition flex items-center gap-2 shadow-md"
                >
                  <MessageSquare className="w-5 h-5" />
                  Оставить отзыв
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 border-2 border-yellow-200 shadow-lg">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <div className="bg-yellow-100 rounded-xl p-3">
                    <Star className="w-7 h-7 text-yellow-600" />
                  </div>
                  <h2 className="text-2xl font-bold text-gray-800">Рейтинг блюд</h2>
                </div>

                <div className="flex items-center gap-2">
                  <ArrowUpDown className="w-4 h-4 text-gray-500" />
                  <select
                    value={ratingSortBy}
                    onChange={(e) => setRatingSortBy(e.target.value as typeof ratingSortBy)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="reviews-desc">По количеству отзывов</option>
                    <option value="rating-desc">Высокий рейтинг</option>
                    <option value="rating-asc">Низкий рейтинг</option>
                    <option value="name-asc">По названию (А-Я)</option>
                    <option value="name-desc">По названию (Я-А)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(() => {
                  const reviewStats = new Map<string, { total: number; sum: number; count: number }>();

                  existingReviews.forEach(review => {
                    const stats = reviewStats.get(review.menu_item_id) || { total: 0, sum: 0, count: 0 };
                    stats.sum += review.rating;
                    stats.count += 1;
                    reviewStats.set(review.menu_item_id, stats);
                  });

                  const sortedItems = [...menuItems].sort((a, b) => {
                    const statsA = reviewStats.get(a.id);
                    const statsB = reviewStats.get(b.id);
                    const countA = statsA?.count || 0;
                    const countB = statsB?.count || 0;
                    const avgA = statsA ? statsA.sum / statsA.count : 0;
                    const avgB = statsB ? statsB.sum / statsB.count : 0;

                    switch (ratingSortBy) {
                      case 'reviews-desc':
                        return countB - countA;
                      case 'rating-desc':
                        if (avgB !== avgA) return avgB - avgA;
                        return countB - countA;
                      case 'rating-asc':
                        if (avgA !== avgB) return avgA - avgB;
                        return countA - countB;
                      case 'name-asc':
                        return a.name.localeCompare(b.name);
                      case 'name-desc':
                        return b.name.localeCompare(a.name);
                      default:
                        return countB - countA;
                    }
                  });

                  return sortedItems.map((item) => {
                    const stats = reviewStats.get(item.id);
                    const averageRating = stats ? stats.sum / stats.count : 0;
                    const reviewCount = stats?.count || 0;

                    return (
                      <button
                        key={item.id}
                        onClick={() => navigate(`/menu-item/${item.id}/reviews`)}
                        className="bg-white p-4 rounded-lg border border-gray-200 hover:border-blue-400 hover:shadow-md transition text-left"
                      >
                        <h3 className="font-semibold text-gray-800 mb-2">{item.name}</h3>
                        <div className="flex items-center gap-2 mb-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-4 h-4 ${
                                star <= Math.round(averageRating)
                                  ? 'text-yellow-500 fill-current'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                        <div className="text-sm text-gray-600">
                          {averageRating > 0 ? (
                            <>
                              <span className="font-semibold">{averageRating.toFixed(1)}</span>
                              {' '}({reviewCount} {reviewCount === 1 ? 'отзыв' : reviewCount < 5 ? 'отзыва' : 'отзывов'})
                            </>
                          ) : (
                            <span className="text-gray-400">Нет отзывов</span>
                          )}
                        </div>
                      </button>
                    );
                  });
                })()}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
