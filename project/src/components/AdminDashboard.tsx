import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Shield, TrendingUp, ShoppingCart, FileText, Coins, Users, MessageSquare, Trash2, Star, Search, ArrowUpDown, ChefHat, CheckCircle, XCircle, UtensilsCrossed } from 'lucide-react';
import { NotificationBell } from './NotificationBell';

interface PurchaseRequest {
  id: string;
  item_name: string;
  quantity: number;
  unit: string;
  status: string;
  notes: string;
  created_at: string;
  profiles: { email: string };
}

interface Stats {
  totalPayments: number;
  totalStudents: number;
  activeSubscriptions: number;
  totalPickups: number;
  pendingRequests: number;
}

interface User {
  id: string;
  email: string;
  role: string;
  name: string;
  created_at: string;
}

interface Review {
  id: string;
  rating: number;
  comment: string;
  created_at: string;
  menu_items: { name: string };
  profiles: { email: string; name: string };
}

interface CookApplication {
  id: string;
  user_id: string;
  status: string;
  motivation: string;
  created_at: string;
  reviewed_at: string | null;
  profiles: { email: string; name: string };
}

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<'stats' | 'requests' | 'reports' | 'users' | 'reviews' | 'cook_applications'>('stats');
  const [stats, setStats] = useState<Stats>({
    totalPayments: 0,
    totalStudents: 0,
    activeSubscriptions: 0,
    totalPickups: 0,
    pendingRequests: 0
  });
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [pickups, setPickups] = useState<any[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [cookApplications, setCookApplications] = useState<CookApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [reviewsSortBy, setReviewsSortBy] = useState<'date' | 'rating'>('date');
  const [reviewsSortOrder, setReviewsSortOrder] = useState<'asc' | 'desc'>('desc');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    await Promise.all([
      loadStats(),
      loadRequests(),
      loadPayments(),
      loadPickups(),
      loadUsers(),
      loadReviews(),
      loadCookApplications()
    ]);
    setLoading(false);
  };

  const loadStats = async () => {
    const [paymentsRes, studentsRes, subsRes, pickupsRes, requestsRes] = await Promise.all([
      supabase.from('payments').select('amount', { count: 'exact' }),
      supabase.from('profiles').select('id', { count: 'exact' }).eq('role', 'student'),
      supabase.from('subscriptions').select('id', { count: 'exact' }).eq('status', 'active'),
      supabase.from('student_orders').select('id', { count: 'exact' }).eq('status', 'received'),
      supabase.from('purchase_requests').select('id', { count: 'exact' }).eq('status', 'pending')
    ]);

    const totalPaymentsAmount = paymentsRes.data?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;

    setStats({
      totalPayments: totalPaymentsAmount,
      totalStudents: studentsRes.count || 0,
      activeSubscriptions: subsRes.count || 0,
      totalPickups: pickupsRes.count || 0,
      pendingRequests: requestsRes.count || 0
    });
  };

  const loadRequests = async () => {
    const { data, error } = await supabase
      .from('purchase_requests')
      .select(`
        id,
        item_name,
        quantity,
        unit,
        status,
        notes,
        created_at,
        profiles!cook_id(email)
      `)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setRequests(data as any);
    }
  };

  const loadPayments = async () => {
    const { data, error } = await supabase
      .from('payments')
      .select(`
        id,
        amount,
        payment_type,
        created_at,
        profiles!student_id(email)
      `)
      .order('created_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      setPayments(data);
    }
  };

  const loadPickups = async () => {
    const { data, error } = await supabase
      .from('student_orders')
      .select(`
        id,
        order_date,
        meal_type,
        updated_at,
        profiles!student_id(email)
      `)
      .eq('status', 'received')
      .order('updated_at', { ascending: false })
      .limit(50);

    if (!error && data) {
      setPickups(data);
    }
  };

  const updateRequestStatus = async (id: string, status: 'approved' | 'rejected') => {
    const request = requests.find(r => r.id === id);

    if (!request) return;

    const { error } = await supabase
      .from('purchase_requests')
      .update({
        status,
        reviewed_at: new Date().toISOString()
      })
      .eq('id', id);

    if (!error) {
      if (status === 'approved') {
        const { data: existingItems, error: fetchError } = await supabase
          .from('inventory')
          .select('*')
          .ilike('item_name', request.item_name.trim())
          .eq('unit', request.unit)
          .maybeSingle();

        if (!fetchError) {
          if (existingItems) {
            await supabase
              .from('inventory')
              .update({
                quantity: existingItems.quantity + request.quantity,
                last_updated: new Date().toISOString()
              })
              .eq('id', existingItems.id);
          } else {
            await supabase
              .from('inventory')
              .insert({
                item_name: request.item_name.trim(),
                quantity: request.quantity,
                unit: request.unit,
                last_updated: new Date().toISOString()
              });
          }
        }
      }

      loadRequests();
      loadStats();
    }
  };

  const exportReport = (type: 'payments' | 'pickups') => {
    let html = '<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"></head><body><table>';

    if (type === 'payments') {
      html += '<tr><th>Email</th><th>Сумма (₽)</th><th>Тип платежа</th><th>Дата</th></tr>';
      payments.forEach(p => {
        const paymentType = p.payment_type === 'subscription' ? 'Абонемент' : 'Разовый платеж';
        const date = new Date(p.created_at).toLocaleString('ru-RU');
        html += `<tr><td>${p.profiles?.email}</td><td>${p.amount}</td><td>${paymentType}</td><td>${date}</td></tr>`;
      });
    } else {
      html += '<tr><th>Email</th><th>Тип питания</th><th>Дата заказа</th><th>Дата получения</th></tr>';
      pickups.forEach(p => {
        const mealType = p.meal_type === 'breakfast' ? 'Завтрак' : 'Обед';
        const orderDate = new Date(p.order_date).toLocaleDateString('ru-RU');
        const receivedDate = new Date(p.updated_at).toLocaleDateString('ru-RU');
        html += `<tr><td>${p.profiles?.email}</td><td>${mealType}</td><td>${orderDate}</td><td>${receivedDate}</td></tr>`;
      });
    }

    html += '</table></body></html>';

    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type === 'payments' ? 'платежи' : 'посещаемость'}_${new Date().toISOString().split('T')[0]}.xls`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const loadUsers = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setUsers(data);
    }
  };

  const updateUserRole = async (userId: string, newRole: 'student' | 'cook' | 'admin') => {
    const { data, error } = await supabase
      .rpc('update_user_role', {
        target_user_id: userId,
        new_role: newRole
      });

    if (!error && data?.success) {
      loadUsers();
      loadStats();
    }
  };

  const loadReviews = async () => {
    const { data, error } = await supabase
      .from('reviews')
      .select(`
        id,
        rating,
        comment,
        created_at,
        menu_items(name),
        profiles!student_id(email, name)
      `)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setReviews(data as any);
    }
  };

  const deleteReview = async (reviewId: string) => {
    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId);

    if (!error) {
      loadReviews();
    }
  };

  const filterUsers = (users: User[]) => {
    if (!userSearchQuery.trim()) return users;

    const query = userSearchQuery.toLowerCase();
    return users.filter(user =>
      user.email.toLowerCase().includes(query) ||
      user.name?.toLowerCase().includes(query) ||
      user.role.toLowerCase().includes(query)
    );
  };

  const sortReviews = (reviews: Review[]) => {
    const sorted = [...reviews];

    sorted.sort((a, b) => {
      if (reviewsSortBy === 'date') {
        const dateA = new Date(a.created_at).getTime();
        const dateB = new Date(b.created_at).getTime();
        return reviewsSortOrder === 'asc' ? dateA - dateB : dateB - dateA;
      } else {
        return reviewsSortOrder === 'asc' ? a.rating - b.rating : b.rating - a.rating;
      }
    });

    return sorted;
  };

  const loadCookApplications = async () => {
    const { data, error } = await supabase
      .from('cook_applications')
      .select(`
        id,
        user_id,
        status,
        motivation,
        created_at,
        reviewed_at,
        profiles!user_id(email, name)
      `)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setCookApplications(data as any);
    }
  };

  const updateCookApplicationStatus = async (applicationId: string, userId: string, newStatus: 'approved' | 'rejected') => {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) return;

    const { error: updateError } = await supabase
      .from('cook_applications')
      .update({
        status: newStatus,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.id
      })
      .eq('id', applicationId);

    if (!updateError && newStatus === 'approved') {
      const { error: roleError } = await supabase
        .rpc('update_user_role', {
          target_user_id: userId,
          new_role: 'cook'
        });

      if (!roleError) {
        loadCookApplications();
        loadUsers();
        loadStats();
      }
    } else if (!updateError) {
      loadCookApplications();
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-gray-600">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-7xl mx-auto p-6">
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6 border-2 border-gray-200">
          <div className="flex items-center justify-between">
            <h1 className="text-4xl font-bold text-gray-800 flex items-center gap-3">
              <div className="bg-red-100 rounded-xl p-3">
                <Shield className="w-10 h-10 text-red-600" />
              </div>
              Панель администратора
            </h1>
            <NotificationBell />
          </div>
        </div>

        <div className="flex gap-3 mb-6 flex-wrap">
          <button
            onClick={() => setActiveTab('stats')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'stats'
                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-red-300'
            }`}
          >
            Статистика
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'requests'
                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-red-300'
            }`}
          >
            Заявки на закупки
          </button>
          <button
            onClick={() => setActiveTab('cook_applications')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md flex items-center gap-2 ${
              activeTab === 'cook_applications'
                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-red-300'
            }`}
          >
            <ChefHat className="w-5 h-5" />
            Заявки поваров
            {cookApplications.filter(a => a.status === 'pending').length > 0 && (
              <span className="bg-yellow-500 text-white text-xs font-bold px-2.5 py-1 rounded-full shadow-md animate-pulse">
                {cookApplications.filter(a => a.status === 'pending').length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'reports'
                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-red-300'
            }`}
          >
            Отчеты
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'users'
                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-red-300'
            }`}
          >
            Пользователи
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-5 py-3 rounded-xl font-semibold transition-all shadow-md ${
              activeTab === 'reviews'
                ? 'bg-gradient-to-r from-red-500 to-red-600 text-white shadow-lg scale-105'
                : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200 hover:border-red-300'
            }`}
          >
            Отзывы
          </button>
        </div>

        {activeTab === 'stats' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-xl p-6 border-2 border-emerald-200 shadow-md hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-emerald-700 text-sm font-semibold uppercase tracking-wide">Общая выручка</p>
                    <p className="text-4xl font-bold text-emerald-900 mt-3">
                      {stats.totalPayments.toLocaleString()} ₽
                    </p>
                  </div>
                  <div className="bg-emerald-200 rounded-full p-3">
                    <Coins className="w-10 h-10 text-emerald-700" />
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-xl p-6 border-2 border-blue-200 shadow-md hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-blue-700 text-sm font-semibold uppercase tracking-wide">Всего учеников</p>
                    <p className="text-4xl font-bold text-blue-900 mt-3">{stats.totalStudents}</p>
                  </div>
                  <div className="bg-blue-200 rounded-full p-3">
                    <Users className="w-10 h-10 text-blue-700" />
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-xl p-6 border-2 border-amber-200 shadow-md hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-amber-700 text-sm font-semibold uppercase tracking-wide">Активные абонементы</p>
                    <p className="text-4xl font-bold text-amber-900 mt-3">{stats.activeSubscriptions}</p>
                  </div>
                  <div className="bg-amber-200 rounded-full p-3">
                    <TrendingUp className="w-10 h-10 text-amber-700" />
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-xl p-6 border-2 border-orange-200 shadow-md hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-orange-700 text-sm font-semibold uppercase tracking-wide">Выдано питания</p>
                    <p className="text-4xl font-bold text-orange-900 mt-3">{stats.totalPickups}</p>
                  </div>
                  <div className="bg-orange-200 rounded-full p-3">
                    <UtensilsCrossed className="w-10 h-10 text-orange-700" />
                  </div>
                </div>
              </div>

              <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-xl p-6 border-2 border-red-200 shadow-md hover:shadow-lg transition-shadow">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-red-700 text-sm font-semibold uppercase tracking-wide">Заявок на рассмотрении</p>
                    <p className="text-4xl font-bold text-red-900 mt-3">{stats.pendingRequests}</p>
                  </div>
                  <div className="bg-red-200 rounded-full p-3">
                    <ShoppingCart className="w-10 h-10 text-red-700" />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 border-2 border-gray-200 shadow-md">
              <div className="flex items-center gap-3 mb-5">
                <div className="bg-emerald-100 rounded-full p-2">
                  <Coins className="w-6 h-6 text-emerald-700" />
                </div>
                <h2 className="text-xl font-bold text-gray-800">Последние платежи</h2>
              </div>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {payments.slice(0, 10).map((payment) => (
                  <div key={payment.id} className="bg-white p-4 rounded-lg border-2 border-gray-200 hover:border-emerald-300 transition-colors shadow-sm">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-semibold text-gray-800">{payment.profiles?.email}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                            payment.payment_type === 'subscription'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}>
                            {payment.payment_type === 'subscription' ? 'Абонемент' : 'Разовый платеж'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xl font-bold text-emerald-600">{payment.amount} ₽</p>
                        <p className="text-xs text-gray-500 mt-1">
                          {new Date(payment.created_at).toLocaleDateString('ru-RU')}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-xl p-6 border-2 border-gray-200 shadow-md">
              <div className="flex items-center gap-3 mb-5">
                <div className="bg-orange-100 rounded-full p-2">
                  <UtensilsCrossed className="w-6 h-6 text-orange-700" />
                </div>
                <h2 className="text-xl font-bold text-gray-800">Посещаемость</h2>
              </div>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {pickups.length === 0 ? (
                  <div className="bg-white p-8 rounded-lg border-2 border-gray-200 text-center text-gray-500">
                    Пока нет полученных заказов
                  </div>
                ) : (
                  pickups.slice(0, 10).map((pickup) => (
                    <div key={pickup.id} className="bg-white p-4 rounded-lg border-2 border-gray-200 hover:border-orange-300 transition-colors shadow-sm">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-gray-800">{pickup.profiles?.email}</p>
                          <div className="flex items-center gap-2 mt-1">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              pickup.meal_type === 'breakfast'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-orange-100 text-orange-700'
                            }`}>
                              {pickup.meal_type === 'breakfast' ? 'Завтрак' : 'Обед'}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm font-medium text-gray-600">
                          {new Date(pickup.order_date).toLocaleDateString('ru-RU')}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'requests' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-red-500" />
                Активные заявки на закупки
              </h2>

              <div className="space-y-3">
                {requests.filter(r => r.status === 'pending').length === 0 ? (
                  <div className="bg-white p-8 rounded-lg border border-gray-200 text-center text-gray-500">
                    Нет активных заявок
                  </div>
                ) : (
                  requests.filter(r => r.status === 'pending').map((request) => (
                    <div key={request.id} className="bg-white p-4 rounded-lg border border-gray-200 shadow-sm">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <p className="font-semibold text-lg">{request.item_name}</p>
                            <span className="px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">
                              На рассмотрении
                            </span>
                          </div>
                          <p className="text-gray-600">
                            Количество: <span className="font-medium">{request.quantity} {request.unit}</span>
                          </p>
                          <p className="text-sm text-gray-500">От: {request.profiles?.email}</p>
                          {request.notes && (
                            <p className="text-sm text-gray-600 mt-1 italic">{request.notes}</p>
                          )}
                          <p className="text-xs text-gray-400 mt-2">
                            Создана: {new Date(request.created_at).toLocaleString('ru-RU')}
                          </p>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => updateRequestStatus(request.id, 'approved')}
                            className="bg-green-500 text-white px-4 py-2 rounded-lg hover:bg-green-600 transition text-sm font-medium"
                          >
                            Одобрить
                          </button>
                          <button
                            onClick={() => updateRequestStatus(request.id, 'rejected')}
                            className="bg-red-500 text-white px-4 py-2 rounded-lg hover:bg-red-600 transition text-sm font-medium"
                          >
                            Отклонить
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-gray-500" />
                История заявок
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <p className="text-sm font-medium text-green-700">Одобрено</p>
                  <p className="text-3xl font-bold text-green-900">
                    {requests.filter(r => r.status === 'approved').length}
                  </p>
                </div>
                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                  <p className="text-sm font-medium text-red-700">Отклонено</p>
                  <p className="text-3xl font-bold text-red-900">
                    {requests.filter(r => r.status === 'rejected').length}
                  </p>
                </div>
              </div>

              <div className="space-y-3 max-h-96 overflow-y-auto">
                {requests.filter(r => r.status !== 'pending').length === 0 ? (
                  <div className="bg-white p-8 rounded-lg border border-gray-200 text-center text-gray-500">
                    История пуста
                  </div>
                ) : (
                  requests.filter(r => r.status !== 'pending').map((request) => (
                    <div key={request.id} className="bg-white p-4 rounded-lg border border-gray-200">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <p className="font-semibold text-lg">{request.item_name}</p>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              request.status === 'approved' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {request.status === 'approved' ? 'Одобрена' : 'Отклонена'}
                            </span>
                          </div>
                          <p className="text-gray-600">
                            Количество: <span className="font-medium">{request.quantity} {request.unit}</span>
                          </p>
                          <p className="text-sm text-gray-500">От: {request.profiles?.email}</p>
                          {request.notes && (
                            <p className="text-sm text-gray-600 mt-1 italic">{request.notes}</p>
                          )}
                          <div className="flex gap-3 text-xs text-gray-400 mt-2">
                            <span>Создана: {new Date(request.created_at).toLocaleString('ru-RU')}</span>
                            {request.reviewed_at && (
                              <>
                                <span>•</span>
                                <span>Рассмотрена: {new Date(request.reviewed_at).toLocaleString('ru-RU')}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <FileText className="w-5 h-5 text-red-500" />
                Формирование отчетов
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-lg border border-gray-200">
                  <h3 className="font-semibold text-lg mb-2">Отчет по платежам</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Экспорт данных о всех платежах в формате CSV
                  </p>
                  <button
                    onClick={() => exportReport('payments')}
                    className="w-full bg-blue-500 text-white py-3 rounded-lg hover:bg-blue-600 transition font-medium"
                  >
                    Скачать отчет по платежам
                  </button>
                </div>

                <div className="bg-white p-6 rounded-lg border border-gray-200">
                  <h3 className="font-semibold text-lg mb-2">Отчет по посещаемости</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Экспорт данных о получении питания в формате CSV
                  </p>
                  <button
                    onClick={() => exportReport('pickups')}
                    className="w-full bg-green-500 text-white py-3 rounded-lg hover:bg-green-600 transition font-medium"
                  >
                    Скачать отчет по посещаемости
                  </button>
                </div>
              </div>

              <div className="mt-6 bg-blue-50 p-4 rounded-lg">
                <p className="text-sm text-blue-800">
                  <strong>Совет:</strong> Отчеты содержат последние 50 записей. Для полного анализа
                  используйте прямой доступ к базе данных.
                </p>
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4">Сводка по затратам</h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Всего платежей</p>
                  <p className="text-2xl font-bold text-gray-800">{payments.length}</p>
                </div>
                <div className="bg-white p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Средний чек</p>
                  <p className="text-2xl font-bold text-gray-800">
                    {payments.length > 0 ? Math.round(stats.totalPayments / payments.length) : 0} ₽
                  </p>
                </div>
                <div className="bg-white p-4 rounded-lg">
                  <p className="text-sm text-gray-600">Выдано порций</p>
                  <p className="text-2xl font-bold text-gray-800">{stats.totalPickups}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-red-500" />
                Управление пользователями
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <div className="bg-blue-50 p-4 rounded-lg">
                  <p className="text-sm font-medium text-blue-700">Учеников</p>
                  <p className="text-3xl font-bold text-blue-900">
                    {users.filter(u => u.role === 'student').length}
                  </p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg">
                  <p className="text-sm font-medium text-green-700">Поваров</p>
                  <p className="text-3xl font-bold text-green-900">
                    {users.filter(u => u.role === 'cook').length}
                  </p>
                </div>
                <div className="bg-red-50 p-4 rounded-lg">
                  <p className="text-sm font-medium text-red-700">Администраторов</p>
                  <p className="text-3xl font-bold text-red-900">
                    {users.filter(u => u.role === 'admin').length}
                  </p>
                </div>
              </div>

              <div className="mb-6">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    placeholder="Поиск по email, имени или роли..."
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none transition"
                  />
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-3">Ученики</h3>
                  <div className="space-y-2">
                    {filterUsers(users).filter(u => u.role === 'student').map((user) => (
                      <div key={user.id} className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="font-medium">{user.name || user.email}</p>
                            <p className="text-sm text-gray-600">{user.email}</p>
                            <p className="text-xs text-gray-400 mt-1">
                              Зарегистрирован: {new Date(user.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => updateUserRole(user.id, 'cook')}
                              className="px-3 py-1 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition text-sm font-medium"
                            >
                              Сделать поваром
                            </button>
                            <button
                              onClick={() => updateUserRole(user.id, 'admin')}
                              className="px-3 py-1 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition text-sm font-medium"
                            >
                              Сделать админом
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-3">Повара</h3>
                  <div className="space-y-2">
                    {filterUsers(users).filter(u => u.role === 'cook').map((user) => (
                      <div key={user.id} className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="font-medium">{user.name || user.email}</p>
                            <p className="text-sm text-gray-600">{user.email}</p>
                            <p className="text-xs text-gray-400 mt-1">
                              Зарегистрирован: {new Date(user.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => updateUserRole(user.id, 'student')}
                              className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition text-sm font-medium"
                            >
                              Сделать учеником
                            </button>
                            <button
                              onClick={() => updateUserRole(user.id, 'admin')}
                              className="px-3 py-1 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition text-sm font-medium"
                            >
                              Сделать админом
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-gray-800 mb-3">Администраторы</h3>
                  <div className="space-y-2">
                    {filterUsers(users).filter(u => u.role === 'admin').map((user) => (
                      <div key={user.id} className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between">
                          <div className="flex-1">
                            <p className="font-medium">{user.name || user.email}</p>
                            <p className="text-sm text-gray-600">{user.email}</p>
                            <p className="text-xs text-gray-400 mt-1">
                              Зарегистрирован: {new Date(user.created_at).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => updateUserRole(user.id, 'student')}
                              className="px-3 py-1 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition text-sm font-medium"
                            >
                              Сделать учеником
                            </button>
                            <button
                              onClick={() => updateUserRole(user.id, 'cook')}
                              className="px-3 py-1 bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition text-sm font-medium"
                            >
                              Сделать поваром
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'cook_applications' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <ChefHat className="w-5 h-5 text-red-500" />
                Заявки на роль повара
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                <div className="bg-yellow-50 p-4 rounded-lg border border-yellow-200">
                  <p className="text-sm font-medium text-yellow-700">Ожидают рассмотрения</p>
                  <p className="text-3xl font-bold text-yellow-900">
                    {cookApplications.filter(a => a.status === 'pending').length}
                  </p>
                </div>
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <p className="text-sm font-medium text-green-700">Одобрено</p>
                  <p className="text-3xl font-bold text-green-900">
                    {cookApplications.filter(a => a.status === 'approved').length}
                  </p>
                </div>
                <div className="bg-red-50 p-4 rounded-lg border border-red-200">
                  <p className="text-sm font-medium text-red-700">Отклонено</p>
                  <p className="text-3xl font-bold text-red-900">
                    {cookApplications.filter(a => a.status === 'rejected').length}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {cookApplications.length === 0 ? (
                  <div className="bg-white p-8 rounded-lg border border-gray-200 text-center text-gray-500">
                    Заявок пока нет
                  </div>
                ) : (
                  cookApplications.map((application) => (
                    <div key={application.id} className="bg-white p-4 rounded-lg border border-gray-200">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <ChefHat className="w-5 h-5 text-gray-600" />
                            <div>
                              <p className="font-semibold text-lg">
                                {application.profiles?.name || application.profiles?.email}
                              </p>
                              <p className="text-sm text-gray-600">{application.profiles?.email}</p>
                            </div>
                            <span className={`px-3 py-1 rounded-full text-xs font-medium ml-auto ${
                              application.status === 'approved' ? 'bg-green-100 text-green-700' :
                              application.status === 'rejected' ? 'bg-red-100 text-red-700' :
                              'bg-yellow-100 text-yellow-700'
                            }`}>
                              {application.status === 'approved' ? 'Одобрена' :
                               application.status === 'rejected' ? 'Отклонена' : 'На рассмотрении'}
                            </span>
                          </div>
                          <div className="bg-gray-50 p-3 rounded-lg mb-2">
                            <p className="text-sm font-medium text-gray-700 mb-1">Мотивация:</p>
                            <p className="text-gray-700">{application.motivation}</p>
                          </div>
                          <div className="flex items-center gap-3 text-sm text-gray-500">
                            <span>Подана: {new Date(application.created_at).toLocaleString('ru-RU')}</span>
                            {application.reviewed_at && (
                              <>
                                <span>•</span>
                                <span>Рассмотрена: {new Date(application.reviewed_at).toLocaleString('ru-RU')}</span>
                              </>
                            )}
                          </div>
                        </div>
                        {application.status === 'pending' && (
                          <div className="flex gap-2 flex-shrink-0">
                            <button
                              onClick={() => updateCookApplicationStatus(application.id, application.user_id, 'approved')}
                              className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition text-sm font-medium"
                              title="Одобрить заявку"
                            >
                              <CheckCircle className="w-4 h-4" />
                              Одобрить
                            </button>
                            <button
                              onClick={() => updateCookApplicationStatus(application.id, application.user_id, 'rejected')}
                              className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition text-sm font-medium"
                              title="Отклонить заявку"
                            >
                              <XCircle className="w-4 h-4" />
                              Отклонить
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-red-500" />
                Управление отзывами
              </h2>

              <div className="bg-blue-50 p-4 rounded-lg mb-6">
                <p className="text-sm text-blue-800">
                  <strong>Всего отзывов:</strong> {reviews.length}
                </p>
              </div>

              <div className="mb-6 flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-gray-700">Сортировать:</span>
                  <button
                    onClick={() => setReviewsSortBy('date')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                      reviewsSortBy === 'date'
                        ? 'bg-red-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    По дате
                  </button>
                  <button
                    onClick={() => setReviewsSortBy('rating')}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                      reviewsSortBy === 'rating'
                        ? 'bg-red-500 text-white'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    По рейтингу
                  </button>
                </div>
                <button
                  onClick={() => setReviewsSortOrder(reviewsSortOrder === 'asc' ? 'desc' : 'asc')}
                  className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition text-sm font-medium"
                  title={reviewsSortOrder === 'asc' ? 'По возрастанию' : 'По убыванию'}
                >
                  <ArrowUpDown className="w-4 h-4" />
                  {reviewsSortOrder === 'asc' ? 'По возрастанию' : 'По убыванию'}
                </button>
              </div>

              <div className="space-y-3">
                {reviews.length === 0 ? (
                  <div className="bg-white p-8 rounded-lg border border-gray-200 text-center text-gray-500">
                    Отзывов пока нет
                  </div>
                ) : (
                  sortReviews(reviews).map((review) => (
                    <div key={review.id} className="bg-white p-4 rounded-lg border border-gray-200">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <div className="flex items-center gap-1">
                              {Array.from({ length: 5 }).map((_, i) => (
                                <Star
                                  key={i}
                                  className={`w-4 h-4 ${
                                    i < review.rating
                                      ? 'fill-yellow-400 text-yellow-400'
                                      : 'text-gray-300'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-sm font-medium text-gray-700">
                              {review.rating}/5
                            </span>
                          </div>
                          <p className="font-semibold text-lg mb-1">{review.menu_items?.name}</p>
                          {review.comment && (
                            <p className="text-gray-700 mb-2">{review.comment}</p>
                          )}
                          <div className="flex items-center gap-3 text-sm text-gray-500">
                            <span>
                              Автор: {review.profiles?.name || review.profiles?.email}
                            </span>
                            <span>•</span>
                            <span>
                              {new Date(review.created_at).toLocaleString('ru-RU')}
                            </span>
                          </div>
                        </div>
                        <button
                          onClick={() => deleteReview(review.id)}
                          className="flex items-center gap-2 px-3 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition text-sm font-medium"
                          title="Удалить отзыв"
                        >
                          <Trash2 className="w-4 h-4" />
                          Удалить
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
