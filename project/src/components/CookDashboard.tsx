import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { ChefHat, CheckCircle, Package, ShoppingCart, UtensilsCrossed, Star, AlertCircle, ArrowUpDown } from 'lucide-react';
import { NotificationBell } from './NotificationBell';
import { notifyLowStock } from '../lib/notifications';

interface MealPickup {
  id: string;
  order_date: string;
  meal_type: string;
  status: string;
  profiles: { email: string };
  menu_items: { name: string };
}

interface InventoryItem {
  id: string;
  item_name: string;
  quantity: number;
  unit: string;
  last_updated: string;
}

interface PurchaseRequest {
  id: string;
  item_name: string;
  quantity: number;
  unit: string;
  status: string;
  notes: string;
  created_at: string;
}

interface Allergen {
  id: string;
  name: string;
  description: string;
  severity_level: string;
}

interface MenuItemAllergen {
  id: string;
  allergen_id: string;
  allergens?: Allergen;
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

interface Review {
  id: string;
  menu_item_id: string;
  rating: number;
  comment: string;
  created_at: string;
}

interface StudentAllergy {
  id: string;
  allergen_id: string;
  severity: string;
  notes: string;
  student_id: string;
  allergens: { name: string; description: string };
  profiles: { name: string; email: string };
}

interface StudentPreference {
  id: string;
  preference: string;
  student_id: string;
  profiles: { name: string; email: string };
}

interface IngredientUsage {
  id: string;
  item_name: string;
  quantity: number;
  unit: string;
  usage_date: string;
  notes: string;
  created_at: string;
}

export function CookDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'pickups' | 'inventory' | 'requests' | 'menu' | 'reviews' | 'allergies'>('pickups');
  const [pickups, setPickups] = useState<MealPickup[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [allergies, setAllergies] = useState<StudentAllergy[]>([]);
  const [preferences, setPreferences] = useState<StudentPreference[]>([]);
  const [ingredientUsages, setIngredientUsages] = useState<IngredientUsage[]>([]);
  const [allergens, setAllergens] = useState<Allergen[]>([]);
  const [loading, setLoading] = useState(true);
  const [ratingSortBy, setRatingSortBy] = useState<'reviews-desc' | 'rating-desc' | 'rating-asc' | 'name-asc' | 'name-desc'>('reviews-desc');

  const [newItem, setNewItem] = useState('');
  const [newQuantity, setNewQuantity] = useState('');
  const [newUnit, setNewUnit] = useState('кг');

  const [requestItem, setRequestItem] = useState('');
  const [requestQuantity, setRequestQuantity] = useState('');
  const [requestUnit, setRequestUnit] = useState('кг');
  const [requestNotes, setRequestNotes] = useState('');

  const [usageItem, setUsageItem] = useState('');
  const [usageQuantity, setUsageQuantity] = useState('');
  const [usageUnit, setUsageUnit] = useState('кг');
  const [usageDate, setUsageDate] = useState(new Date().toISOString().split('T')[0]);
  const [usageNotes, setUsageNotes] = useState('');
  const [usageError, setUsageError] = useState('');
  const [usageSuccess, setUsageSuccess] = useState('');

  const [newMealName, setNewMealName] = useState('');
  const [newMealDescription, setNewMealDescription] = useState('');
  const [newMealType, setNewMealType] = useState<'breakfast' | 'lunch'>('breakfast');
  const [newMealPrice, setNewMealPrice] = useState('');
  const [newMealDate, setNewMealDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);

  const [editingMeal, setEditingMeal] = useState<MenuItem | null>(null);
  const [menuSearchQuery, setMenuSearchQuery] = useState('');
  const [dishStockSearchQuery, setDishStockSearchQuery] = useState('');
  const [dishStockSortBy, setDishStockSortBy] = useState<'name-asc' | 'name-desc' | 'stock-asc' | 'stock-desc' | 'date-asc' | 'date-desc'>('name-asc');
  const [inventorySearchQuery, setInventorySearchQuery] = useState('');
  const [inventorySortBy, setInventorySortBy] = useState<'name-asc' | 'name-desc' | 'quantity-asc' | 'quantity-desc'>('name-asc');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    await Promise.all([
      loadPickups(),
      loadInventory(),
      loadRequests(),
      loadAllergens(),
      loadMenuItems(),
      loadReviews(),
      loadAllergiesAndPreferences(),
      loadIngredientUsages()
    ]);
    setLoading(false);
  };

  const loadPickups = async () => {
    const today = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase
      .from('student_orders')
      .select(`
        id,
        order_date,
        meal_type,
        status,
        profiles!student_id(email),
        menu_items!menu_item_id(name)
      `)
      .eq('order_date', today)
      .eq('status', 'received')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setPickups(data as any);
    }
  };

  const loadInventory = async () => {
    const { data, error } = await supabase
      .from('inventory')
      .select('*')
      .order('item_name', { ascending: true });

    if (!error && data) {
      setInventory(data);
    }
  };

  const loadRequests = async () => {
    const { data, error } = await supabase
      .from('purchase_requests')
      .select('*')
      .eq('cook_id', user?.id)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setRequests(data);
    }
  };

  const loadIngredientUsages = async () => {
    const { data, error } = await supabase
      .from('ingredient_usage')
      .select('*')
      .eq('cook_id', user?.id)
      .order('usage_date', { ascending: false });

    if (!error && data) {
      setIngredientUsages(data);
    }
  };

  const addIngredientUsage = async () => {
    setUsageError('');
    setUsageSuccess('');

    if (!usageItem.trim() || !usageQuantity) {
      setUsageError('Заполните все обязательные поля');
      return;
    }

    const usageQty = parseFloat(usageQuantity);

    if (usageQty <= 0) {
      setUsageError('Количество должно быть больше нуля');
      return;
    }

    const { data: inventoryItem, error: fetchError } = await supabase
      .from('inventory')
      .select('*')
      .ilike('item_name', usageItem.trim())
      .eq('unit', usageUnit)
      .maybeSingle();

    if (fetchError) {
      setUsageError('Ошибка при проверке наличия продукта на складе');
      return;
    }

    if (!inventoryItem) {
      setUsageError(`Продукт "${usageItem}" не найден на складе в единицах "${usageUnit}"`);
      return;
    }

    const key = `${inventoryItem.item_name.toLowerCase()}_${inventoryItem.unit}`;
    const balance = calculateStockBalance().get(key);
    const currentBalance = balance ? balance.quantity : inventoryItem.quantity;

    if (currentBalance < usageQty) {
      setUsageError(`Недостаточно продукта на складе. Доступно: ${currentBalance.toFixed(2)} ${usageUnit}`);
      return;
    }

    const { error } = await supabase
      .from('ingredient_usage')
      .insert({
        cook_id: user?.id,
        item_name: inventoryItem.item_name,
        quantity: usageQty,
        unit: usageUnit,
        usage_date: usageDate,
        notes: usageNotes.trim()
      });

    if (error) {
      setUsageError('Ошибка при сохранении расхода продукта');
      return;
    }

    setUsageSuccess(`Расход продукта "${inventoryItem.item_name}" успешно записан`);
    setUsageItem('');
    setUsageQuantity('');
    setUsageNotes('');
    loadIngredientUsages();
    loadInventory();
  };

  const deleteIngredientUsage = async (id: string) => {
    const { error } = await supabase
      .from('ingredient_usage')
      .delete()
      .eq('id', id);

    if (!error) {
      loadIngredientUsages();
    }
  };

  const calculateStockBalance = () => {
    const balanceMap = new Map<string, { quantity: number; unit: string }>();

    inventory.forEach((item) => {
      const key = `${item.item_name.toLowerCase()}_${item.unit}`;
      balanceMap.set(key, {
        quantity: item.quantity,
        unit: item.unit
      });
    });

    ingredientUsages.forEach((usage) => {
      const key = `${usage.item_name.toLowerCase()}_${usage.unit}`;
      const current = balanceMap.get(key);
      if (current) {
        balanceMap.set(key, {
          quantity: current.quantity - usage.quantity,
          unit: usage.unit
        });
      }
    });

    return balanceMap;
  };

  const addInventoryItem = async () => {
    if (!newItem.trim() || !newQuantity) return;

    const { data: existingItem, error: fetchError } = await supabase
      .from('inventory')
      .select('*')
      .ilike('item_name', newItem.trim())
      .eq('unit', newUnit)
      .maybeSingle();

    if (!fetchError) {
      if (existingItem) {
        await supabase
          .from('inventory')
          .update({
            quantity: existingItem.quantity + parseFloat(newQuantity),
            last_updated: new Date().toISOString()
          })
          .eq('id', existingItem.id);

      } else {
        const { error } = await supabase
          .from('inventory')
          .insert({
            item_name: newItem.trim(),
            quantity: parseFloat(newQuantity),
            unit: newUnit,
            last_updated: new Date().toISOString()
          });

        if (error) {
          return;
        }
      }

      setNewItem('');
      setNewQuantity('');
      loadInventory();
    }
  };

  const updateInventory = async (id: string, newQuantity: number) => {
    const { error } = await supabase
      .from('inventory')
      .update({
        quantity: newQuantity,
        last_updated: new Date().toISOString()
      })
      .eq('id', id);

    if (!error) {
      loadInventory();
    }
  };

  const updateMenuItemStock = async (id: string, newStock: number) => {
    const { error } = await supabase
      .from('menu_items')
      .update({ stock: newStock })
      .eq('id', id);

    if (!error) {
      if (newStock > 0 && newStock <= 3 && user?.id) {
        const menuItem = menuItems.find(m => m.id === id);
        if (menuItem) {
          await notifyLowStock(user.id, menuItem.name, newStock);
        }
      }
      loadMenuItems();
    }
  };

  const deleteInventoryItem = async (id: string) => {
    const { error } = await supabase
      .from('inventory')
      .delete()
      .eq('id', id);

    if (!error) {
      loadInventory();
    }
  };

  const createPurchaseRequest = async () => {
    if (!requestItem.trim() || !requestQuantity) return;

    const { error } = await supabase
      .from('purchase_requests')
      .insert({
        cook_id: user?.id,
        item_name: requestItem.trim(),
        quantity: parseFloat(requestQuantity),
        unit: requestUnit,
        notes: requestNotes.trim(),
        status: 'pending'
      });

    if (!error) {
      setRequestItem('');
      setRequestQuantity('');
      setRequestNotes('');
      loadRequests();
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

  const loadMenuItems = async () => {
    const { data, error } = await supabase
      .from('menu_items')
      .select(`
        *,
        menu_item_allergens(
          id,
          allergen_id,
          allergens(*)
        )
      `)
      .order('date', { ascending: false });

    if (!error && data) {
      setMenuItems(data);
    }
  };

  const addMenuItem = async () => {
    if (!newMealName.trim() || !newMealDescription.trim() || !newMealPrice.trim()) return;

    const { data: menuItem, error } = await supabase
      .from('menu_items')
      .insert({
        name: newMealName,
        description: newMealDescription,
        meal_type: newMealType,
        price: parseFloat(newMealPrice),
        date: newMealDate,
        available: true
      })
      .select()
      .single();

    if (!error && menuItem) {
      if (selectedAllergens.length > 0) {
        const allergenInserts = selectedAllergens.map(allergenId => ({
          menu_item_id: menuItem.id,
          allergen_id: allergenId
        }));

        await supabase
          .from('menu_item_allergens')
          .insert(allergenInserts);
      }

      setNewMealName('');
      setNewMealDescription('');
      setSelectedAllergens([]);
      setNewMealPrice('');
      setNewMealDate(new Date().toISOString().split('T')[0]);
      loadMenuItems();
    }
  };

  const updateMenuItem = async () => {
    if (!editingMeal || !editingMeal.name.trim() || !editingMeal.description.trim()) return;

    const { error } = await supabase
      .from('menu_items')
      .update({
        name: editingMeal.name,
        description: editingMeal.description,
        meal_type: editingMeal.meal_type,
        price: editingMeal.price,
        date: editingMeal.date
      })
      .eq('id', editingMeal.id);

    if (!error) {
      setEditingMeal(null);
      loadMenuItems();
    }
  };

  const addAllergenToMenuItem = async (menuItemId: string, allergenId: string) => {
    const { error } = await supabase
      .from('menu_item_allergens')
      .insert({
        menu_item_id: menuItemId,
        allergen_id: allergenId
      });

    if (!error) {
      loadMenuItems();
    }
  };

  const removeAllergenFromMenuItem = async (menuItemAllergenId: string) => {
    const { error } = await supabase
      .from('menu_item_allergens')
      .delete()
      .eq('id', menuItemAllergenId);

    if (!error) {
      loadMenuItems();
    }
  };

  const startEditingMeal = (meal: MenuItem) => {
    setEditingMeal({ ...meal });
  };

  const cancelEditingMeal = () => {
    setEditingMeal(null);
  };

  const toggleMealAvailability = async (id: string, currentStatus: boolean) => {
    const { error } = await supabase
      .from('menu_items')
      .update({ available: !currentStatus })
      .eq('id', id);

    if (!error) {
      loadMenuItems();
    }
  };

  const deleteMeal = async (id: string) => {
    const { error } = await supabase
      .from('menu_items')
      .delete()
      .eq('id', id);

    if (!error) {
      loadMenuItems();
    }
  };

  const loadReviews = async () => {
    const { data, error } = await supabase
      .from('reviews')
      .select('id, menu_item_id, rating, comment, created_at')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setReviews(data);
    }
  };

  const loadAllergiesAndPreferences = async () => {
    const [allergiesRes, preferencesRes] = await Promise.all([
      supabase
        .from('student_allergens')
        .select(`
          id,
          severity,
          notes,
          student_id,
          allergen_id,
          allergens(name, description),
          profiles!student_id(name, email)
        `)
        .order('created_at', { ascending: false }),
      supabase
        .from('student_preferences')
        .select(`
          id,
          preference,
          student_id,
          profiles!student_id(name, email)
        `)
        .order('preference', { ascending: true })
    ]);

    if (!allergiesRes.error && allergiesRes.data) {
      setAllergies(allergiesRes.data as any);
    }
    if (!preferencesRes.error && preferencesRes.data) {
      setPreferences(preferencesRes.data as any);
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
    <div className="min-h-screen bg-white">
      <div className="max-w-7xl mx-auto p-6">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
            <ChefHat className="w-8 h-8 text-green-500" />
            Панель повара
          </h1>
          <NotificationBell />
        </div>

        <div className="flex gap-2 mb-6 flex-wrap">
          <button
            onClick={() => setActiveTab('menu')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'menu'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Управление меню
          </button>
          <button
            onClick={() => setActiveTab('pickups')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'pickups'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Выдача питания
          </button>
          <button
            onClick={() => setActiveTab('inventory')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'inventory'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Остатки
          </button>
          <button
            onClick={() => setActiveTab('requests')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'requests'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Заявки на закупку
          </button>
          <button
            onClick={() => setActiveTab('reviews')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'reviews'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Отзывы
          </button>
          <button
            onClick={() => setActiveTab('allergies')}
            className={`px-4 py-2 rounded-lg font-medium transition ${
              activeTab === 'allergies'
                ? 'bg-green-500 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            Аллергии и предпочтения
          </button>
        </div>

        {activeTab === 'menu' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-green-500" />
                Управление меню
              </h2>

              <div className="mb-6 bg-white p-6 rounded-lg border border-gray-200">
                <h3 className="font-semibold mb-4 text-lg">Добавить новое блюдо</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Название блюда
                    </label>
                    <input
                      type="text"
                      value={newMealName}
                      onChange={(e) => setNewMealName(e.target.value)}
                      placeholder="Например: Каша гречневая"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Описание
                    </label>
                    <textarea
                      value={newMealDescription}
                      onChange={(e) => setNewMealDescription(e.target.value)}
                      placeholder="Состав блюда, калорийность и т.д."
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      rows={3}
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Аллергены (опционально)
                    </label>
                    <div className="space-y-2">
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                        {allergens.map((allergen) => (
                          <label key={allergen.id} className="flex items-center gap-2 p-2 bg-white border border-gray-200 rounded cursor-pointer hover:bg-gray-50">
                            <input
                              type="checkbox"
                              checked={selectedAllergens.includes(allergen.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedAllergens([...selectedAllergens, allergen.id]);
                                } else {
                                  setSelectedAllergens(selectedAllergens.filter(id => id !== allergen.id));
                                }
                              }}
                              className="rounded text-green-500 focus:ring-green-500"
                            />
                            <span className="text-sm">{allergen.name}</span>
                          </label>
                        ))}
                      </div>
                      {selectedAllergens.length > 0 && (
                        <p className="text-xs text-gray-600">
                          Выбрано: {selectedAllergens.length} {selectedAllergens.length === 1 ? 'аллерген' : 'аллергена'}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Цена (₽)
                    </label>
                    <input
                      type="number"
                      value={newMealPrice}
                      onChange={(e) => setNewMealPrice(e.target.value)}
                      placeholder="50"
                      min="0"
                      step="0.01"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Тип питания
                      </label>
                      <select
                        value={newMealType}
                        onChange={(e) => setNewMealType(e.target.value as 'breakfast' | 'lunch')}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      >
                        <option value="breakfast">Завтрак</option>
                        <option value="lunch">Обед</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Дата
                      </label>
                      <input
                        type="date"
                        value={newMealDate}
                        onChange={(e) => setNewMealDate(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                    </div>
                  </div>

                  <button
                    onClick={addMenuItem}
                    className="w-full bg-green-500 text-white py-3 rounded-lg hover:bg-green-600 transition font-semibold"
                  >
                    Добавить блюдо
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-lg">Текущее меню</h3>
                  <input
                    type="text"
                    placeholder="Поиск блюд..."
                    value={menuSearchQuery}
                    onChange={(e) => setMenuSearchQuery(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent w-64"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {menuItems.filter(item =>
                    item.name.toLowerCase().includes(menuSearchQuery.toLowerCase()) ||
                    item.description.toLowerCase().includes(menuSearchQuery.toLowerCase())
                  ).map((item) => (
                    <div key={item.id} className="bg-white p-4 rounded-lg border border-gray-200">
                      {editingMeal?.id === item.id ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={editingMeal.name}
                            onChange={(e) => setEditingMeal({ ...editingMeal, name: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                            placeholder="Название блюда"
                          />
                          <textarea
                            value={editingMeal.description}
                            onChange={(e) => setEditingMeal({ ...editingMeal, description: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                            rows={2}
                            placeholder="Описание"
                          />
                          <input
                            type="number"
                            value={editingMeal.price}
                            onChange={(e) => setEditingMeal({ ...editingMeal, price: parseFloat(e.target.value) || 0 })}
                            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                            placeholder="Цена (₽)"
                            min="0"
                            step="0.01"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <select
                              value={editingMeal.meal_type}
                              onChange={(e) => setEditingMeal({ ...editingMeal, meal_type: e.target.value })}
                              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                            >
                              <option value="breakfast">Завтрак</option>
                              <option value="lunch">Обед</option>
                            </select>
                            <input
                              type="date"
                              value={editingMeal.date}
                              onChange={(e) => setEditingMeal({ ...editingMeal, date: e.target.value })}
                              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500"
                            />
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={updateMenuItem}
                              className="flex-1 bg-green-500 text-white py-2 rounded-lg hover:bg-green-600 font-medium"
                            >
                              Сохранить
                            </button>
                            <button
                              onClick={cancelEditingMeal}
                              className="flex-1 bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 font-medium"
                            >
                              Отмена
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1">
                              <h4 className="font-semibold text-lg">{item.name}</h4>
                              <p className="text-sm text-gray-600 mt-1">{item.description}</p>

                              {item.menu_item_allergens && item.menu_item_allergens.length > 0 && (
                                <div className="mt-2">
                                  <p className="text-xs text-gray-500 mb-1">Аллергены:</p>
                                  <div className="flex flex-wrap gap-1">
                                    {item.menu_item_allergens.map((mia) => (
                                      <span key={mia.id} className="inline-flex items-center gap-1 bg-red-100 text-red-700 px-2 py-1 rounded text-xs">
                                        <AlertCircle className="w-3 h-3" />
                                        {mia.allergens?.name}
                                        <button
                                          onClick={() => removeAllergenFromMenuItem(mia.id)}
                                          className="ml-1 hover:text-red-900"
                                        >
                                          ×
                                        </button>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              <div className="mt-2">
                                <select
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      addAllergenToMenuItem(item.id, e.target.value);
                                      e.target.value = '';
                                    }
                                  }}
                                  className="text-xs px-2 py-1 border border-gray-300 rounded"
                                  defaultValue=""
                                >
                                  <option value="" disabled>+ Добавить аллерген</option>
                                  {allergens
                                    .filter(a => !item.menu_item_allergens?.some(mia => mia.allergen_id === a.id))
                                    .map(allergen => (
                                      <option key={allergen.id} value={allergen.id}>
                                        {allergen.name}
                                      </option>
                                    ))}
                                </select>
                              </div>
                            </div>
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                              item.available ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                            }`}>
                              {item.available ? 'Доступно' : 'Недоступно'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between mt-3">
                            <div className="text-sm text-gray-600">
                              <span>{item.meal_type === 'breakfast' ? 'Завтрак' : 'Обед'}</span>
                              <span className="mx-2">•</span>
                              <span>{new Date(item.date).toLocaleDateString()}</span>
                              <span className="mx-2">•</span>
                              <span className="font-semibold text-green-600">{item.price} ₽</span>
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2 mt-3">
                            <button
                              onClick={() => startEditingMeal(item)}
                              className="py-2 bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition font-medium text-sm"
                            >
                              Изменить
                            </button>
                            <button
                              onClick={() => toggleMealAvailability(item.id, item.available)}
                              className={`py-2 rounded-lg font-medium transition text-sm ${
                                item.available
                                  ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                                  : 'bg-green-100 text-green-700 hover:bg-green-200'
                              }`}
                            >
                              {item.available ? 'Скрыть' : 'Показать'}
                            </button>
                            <button
                              onClick={() => deleteMeal(item.id)}
                              className="py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition font-medium text-sm"
                            >
                              Удалить
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'pickups' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-500" />
                Учет выданного питания (сегодня)
              </h2>

              {pickups.length === 0 ? (
                <p className="text-gray-600">Сегодня питание еще не выдавалось</p>
              ) : (
                (() => {
                  const groupedPickups = new Map<string, { student_email: string; meal_type: string; dishes: string[] }>();

                  pickups.forEach((pickup) => {
                    const key = `${pickup.profiles?.email}_${pickup.meal_type}`;
                    if (!groupedPickups.has(key)) {
                      groupedPickups.set(key, {
                        student_email: pickup.profiles?.email || 'Неизвестно',
                        meal_type: pickup.meal_type,
                        dishes: []
                      });
                    }
                    groupedPickups.get(key)?.dishes.push(pickup.menu_items?.name || 'Неизвестно');
                  });

                  return (
                    <div className="space-y-2">
                      {Array.from(groupedPickups.values()).map((group, index) => (
                        <div key={index} className="bg-white p-4 rounded-lg border border-gray-200">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{group.student_email}</p>
                              <p className="text-sm text-gray-600">
                                {group.meal_type === 'breakfast' ? 'Завтрак' : 'Обед'}: {group.dishes.join(', ')}
                              </p>
                            </div>
                            <span className="text-green-600 font-medium">Выдано</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()
              )}

              <div className="mt-6 bg-blue-50 p-4 rounded-lg">
                {(() => {
                  const uniqueMeals = new Set<string>();
                  pickups.forEach((pickup) => {
                    uniqueMeals.add(`${pickup.profiles?.email}_${pickup.meal_type}`);
                  });

                  const totalMeals = uniqueMeals.size;
                  const breakfastCount = Array.from(uniqueMeals).filter(key => key.endsWith('_breakfast')).length;
                  const lunchCount = Array.from(uniqueMeals).filter(key => key.endsWith('_lunch')).length;

                  return (
                    <>
                      <p className="text-gray-700">
                        Всего выдано сегодня: <span className="font-bold text-blue-600">{totalMeals}</span>
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        Завтраков: {breakfastCount} | Обедов: {lunchCount}
                      </p>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'inventory' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-green-500" />
                Остатки готовых блюд
              </h2>

              <div className="flex gap-3 mb-4 flex-wrap">
                <input
                  type="text"
                  placeholder="Поиск блюд..."
                  value={dishStockSearchQuery}
                  onChange={(e) => setDishStockSearchQuery(e.target.value)}
                  className="flex-1 min-w-[200px] px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
                <div className="flex items-center gap-2">
                  <ArrowUpDown className="w-4 h-4 text-gray-500" />
                  <select
                    value={dishStockSortBy}
                    onChange={(e) => setDishStockSortBy(e.target.value as typeof dishStockSortBy)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
                  >
                    <option value="name-asc">По названию (А-Я)</option>
                    <option value="name-desc">По названию (Я-А)</option>
                    <option value="stock-asc">Меньше остатков</option>
                    <option value="stock-desc">Больше остатков</option>
                    <option value="date-asc">Старые даты</option>
                    <option value="date-desc">Новые даты</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3">
                {(() => {
                  const filteredAndSortedItems = menuItems
                    .filter(item =>
                      item.name.toLowerCase().includes(dishStockSearchQuery.toLowerCase()) ||
                      item.description.toLowerCase().includes(dishStockSearchQuery.toLowerCase())
                    )
                    .sort((a, b) => {
                      switch (dishStockSortBy) {
                        case 'name-asc':
                          return a.name.localeCompare(b.name);
                        case 'name-desc':
                          return b.name.localeCompare(a.name);
                        case 'stock-asc':
                          return a.stock - b.stock;
                        case 'stock-desc':
                          return b.stock - a.stock;
                        case 'date-asc':
                          return new Date(a.date).getTime() - new Date(b.date).getTime();
                        case 'date-desc':
                          return new Date(b.date).getTime() - new Date(a.date).getTime();
                        default:
                          return 0;
                      }
                    });

                  if (filteredAndSortedItems.length === 0) {
                    return <p className="text-gray-500 text-center py-4">
                      {menuItems.length === 0 ? 'Нет блюд в меню' : 'Ничего не найдено'}
                    </p>;
                  }

                  return filteredAndSortedItems.map((item) => (
                    <div key={item.id} className="bg-white p-4 rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-lg">{item.name}</p>
                          <p className="text-sm text-gray-600">
                            {item.meal_type === 'breakfast' ? 'Завтрак' : 'Обед'} • {new Date(item.date).toLocaleDateString()}
                          </p>
                          {item.price > 0 && (
                            <p className="text-sm text-gray-500 mt-1">Цена: {item.price} ₽</p>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateMenuItemStock(item.id, Math.max(0, item.stock - 1))}
                              className="bg-red-100 text-red-600 w-8 h-8 rounded-lg hover:bg-red-200 transition font-semibold"
                            >
                              -
                            </button>
                            <span className={`font-bold text-lg px-3 min-w-[80px] text-center ${
                              item.stock === 0 ? 'text-red-600' : item.stock < 5 ? 'text-orange-600' : 'text-gray-800'
                            }`}>
                              {item.stock} шт
                            </span>
                            <button
                              onClick={() => updateMenuItemStock(item.id, item.stock + 1)}
                              className="bg-green-100 text-green-600 w-8 h-8 rounded-lg hover:bg-green-200 transition font-semibold"
                            >
                              +
                            </button>
                          </div>
                          <div className="flex gap-2">
                            <button
                              onClick={() => updateMenuItemStock(item.id, item.stock + 5)}
                              className="bg-blue-100 text-blue-600 px-3 py-1 rounded-lg hover:bg-blue-200 transition text-sm font-medium"
                            >
                              +5
                            </button>
                            <button
                              onClick={() => updateMenuItemStock(item.id, item.stock + 10)}
                              className="bg-blue-100 text-blue-600 px-3 py-1 rounded-lg hover:bg-blue-200 transition text-sm font-medium"
                            >
                              +10
                            </button>
                          </div>
                        </div>
                      </div>
                      {item.stock === 0 && (
                        <div className="mt-2 text-sm text-red-600 bg-red-50 px-3 py-1 rounded flex items-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          Блюдо отсутствует в наличии и недоступно для заказа
                        </div>
                      )}
                      {item.stock > 0 && item.stock < 5 && (
                        <div className="mt-2 text-sm text-orange-600 bg-orange-50 px-3 py-1 rounded flex items-center gap-2">
                          <AlertCircle className="w-4 h-4" />
                          Низкий уровень запаса
                        </div>
                      )}
                    </div>
                  ));
                })()}
              </div>
            </div>

            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <Package className="w-5 h-5 text-green-500" />
                Склад продуктов
              </h2>

              <div className="mb-6 bg-white p-4 rounded-lg border border-gray-200">
                <h3 className="font-semibold mb-3">Добавить продукт на склад</h3>
                <div className="flex gap-2 flex-wrap">
                  <input
                    type="text"
                    value={newItem}
                    onChange={(e) => setNewItem(e.target.value)}
                    placeholder="Название продукта"
                    className="flex-1 min-w-[200px] px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                  <input
                    type="number"
                    value={newQuantity}
                    onChange={(e) => setNewQuantity(e.target.value)}
                    placeholder="Количество"
                    className="w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  />
                  <select
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                  >
                    <option value="кг">кг</option>
                    <option value="л">л</option>
                    <option value="шт">шт</option>
                  </select>
                  <button
                    onClick={addInventoryItem}
                    className="bg-green-500 text-white px-6 py-2 rounded-lg hover:bg-green-600 transition"
                  >
                    Добавить
                  </button>
                </div>
              </div>

              <div className="flex gap-3 mb-4 flex-wrap">
                <input
                  type="text"
                  placeholder="Поиск продуктов..."
                  value={inventorySearchQuery}
                  onChange={(e) => setInventorySearchQuery(e.target.value)}
                  className="flex-1 min-w-[200px] px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                />
                <div className="flex items-center gap-2">
                  <ArrowUpDown className="w-4 h-4 text-gray-500" />
                  <select
                    value={inventorySortBy}
                    onChange={(e) => setInventorySortBy(e.target.value as typeof inventorySortBy)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
                  >
                    <option value="name-asc">По названию (А-Я)</option>
                    <option value="name-desc">По названию (Я-А)</option>
                    <option value="quantity-asc">Меньше остатков</option>
                    <option value="quantity-desc">Больше остатков</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2">
                {(() => {
                  const filteredAndSortedInventory = inventory
                    .filter(item =>
                      item.item_name.toLowerCase().includes(inventorySearchQuery.toLowerCase())
                    )
                    .sort((a, b) => {
                      switch (inventorySortBy) {
                        case 'name-asc':
                          return a.item_name.localeCompare(b.item_name);
                        case 'name-desc':
                          return b.item_name.localeCompare(a.item_name);
                        case 'quantity-asc':
                          return a.quantity - b.quantity;
                        case 'quantity-desc':
                          return b.quantity - a.quantity;
                        default:
                          return 0;
                      }
                    });

                  if (filteredAndSortedInventory.length === 0) {
                    return <p className="text-gray-500 text-center py-4">
                      {inventory.length === 0 ? 'Склад пуст' : 'Ничего не найдено'}
                    </p>;
                  }

                  return filteredAndSortedInventory.map((item) => {
                  const key = `${item.item_name.toLowerCase()}_${item.unit}`;
                  const balance = calculateStockBalance().get(key);
                  const calculatedBalance = balance ? balance.quantity : item.quantity;

                  return (
                    <div key={item.id} className="bg-white p-4 rounded-lg border border-gray-200">
                      <div className="flex items-center justify-between">
                        <div className="flex-1">
                          <p className="font-medium text-lg">{item.item_name}</p>
                          <p className="text-sm text-gray-600">
                            Обновлено: {new Date(item.last_updated).toLocaleString()}
                          </p>
                          {calculatedBalance !== item.quantity && (
                            <p className="text-sm text-blue-600 mt-1">
                              Расчетный остаток: {calculatedBalance.toFixed(2)} {item.unit}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => updateInventory(item.id, Math.max(0, item.quantity - 1))}
                              className="bg-red-100 text-red-600 w-8 h-8 rounded-lg hover:bg-red-200 transition"
                            >
                              -
                            </button>
                            <span className={`font-bold text-lg px-3 ${
                              item.quantity < 10 ? 'text-red-600' : 'text-gray-800'
                            }`}>
                              {item.quantity} {item.unit}
                            </span>
                            <button
                              onClick={() => updateInventory(item.id, item.quantity + 1)}
                              className="bg-green-100 text-green-600 w-8 h-8 rounded-lg hover:bg-green-200 transition"
                            >
                              +
                            </button>
                          </div>
                          <button
                            onClick={() => deleteInventoryItem(item.id)}
                            className="text-red-500 hover:text-red-700 text-sm"
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                      {item.quantity < 10 && (
                        <div className="mt-2 text-sm text-red-600 bg-red-50 px-3 py-1 rounded">
                          Низкий уровень запаса!
                        </div>
                      )}
                    </div>
                  );
                  });
                })()}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'requests' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-green-500" />
                Заявки на закупку и расход продуктов
              </h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <h3 className="font-semibold mb-3">Записать расход продукта</h3>
                  <div className="space-y-3">
                    {usageError && (
                      <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
                        {usageError}
                      </div>
                    )}
                    {usageSuccess && (
                      <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">
                        {usageSuccess}
                      </div>
                    )}
                    <div className="flex gap-2 flex-wrap">
                      <input
                        type="text"
                        value={usageItem}
                        onChange={(e) => setUsageItem(e.target.value)}
                        placeholder="Название продукта"
                        className="flex-1 min-w-[150px] px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <input
                        type="number"
                        value={usageQuantity}
                        onChange={(e) => setUsageQuantity(e.target.value)}
                        placeholder="Количество"
                        className="w-28 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <select
                        value={usageUnit}
                        onChange={(e) => setUsageUnit(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      >
                        <option value="кг">кг</option>
                        <option value="л">л</option>
                        <option value="шт">шт</option>
                      </select>
                    </div>
                    <input
                      type="date"
                      value={usageDate}
                      onChange={(e) => setUsageDate(e.target.value)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                    />
                    <textarea
                      value={usageNotes}
                      onChange={(e) => setUsageNotes(e.target.value)}
                      placeholder="Примечания (необязательно)"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      rows={2}
                    />
                    <button
                      onClick={addIngredientUsage}
                      className="w-full bg-orange-500 text-white py-3 rounded-lg hover:bg-orange-600 transition font-semibold"
                    >
                      Записать расход
                    </button>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-lg border border-gray-200">
                  <h3 className="font-semibold mb-3">Создать заявку на закупку</h3>
                  <div className="space-y-3">
                    <div className="flex gap-2 flex-wrap">
                      <input
                        type="text"
                        value={requestItem}
                        onChange={(e) => setRequestItem(e.target.value)}
                        placeholder="Название продукта"
                        className="flex-1 min-w-[150px] px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <input
                        type="number"
                        value={requestQuantity}
                        onChange={(e) => setRequestQuantity(e.target.value)}
                        placeholder="Количество"
                        className="w-28 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      />
                      <select
                        value={requestUnit}
                        onChange={(e) => setRequestUnit(e.target.value)}
                        className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      >
                        <option value="кг">кг</option>
                        <option value="л">л</option>
                        <option value="шт">шт</option>
                      </select>
                    </div>
                    <textarea
                      value={requestNotes}
                      onChange={(e) => setRequestNotes(e.target.value)}
                      placeholder="Примечания (необязательно)"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                      rows={2}
                    />
                    <button
                      onClick={createPurchaseRequest}
                      className="w-full bg-green-500 text-white py-3 rounded-lg hover:bg-green-600 transition font-semibold"
                    >
                      Отправить заявку
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-lg p-4 border border-gray-200 mb-6">
                <h3 className="font-semibold mb-3 text-lg">История расхода продуктов</h3>
                {ingredientUsages.length === 0 ? (
                  <p className="text-gray-600">История расхода продуктов пуста</p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {ingredientUsages.map((usage) => (
                      <div key={usage.id} className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-medium">{usage.item_name}</p>
                            <p className="text-sm text-gray-600">
                              Количество: {usage.quantity} {usage.unit}
                            </p>
                            <p className="text-sm text-gray-600">
                              Дата: {new Date(usage.usage_date).toLocaleDateString('ru-RU')}
                            </p>
                            {usage.notes && (
                              <p className="text-xs text-gray-500 mt-1">{usage.notes}</p>
                            )}
                          </div>
                          <button
                            onClick={() => deleteIngredientUsage(usage.id)}
                            className="text-red-500 hover:text-red-700 text-sm"
                          >
                            Удалить
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-lg p-4 border border-gray-200">
                <h3 className="font-semibold mb-3 text-lg">Заявки на закупку</h3>
                {requests.length === 0 ? (
                  <p className="text-gray-600">Заявок пока нет</p>
                ) : (
                  <div className="space-y-2">
                    {requests.map((request) => (
                      <div key={request.id} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <p className="font-medium text-lg">{request.item_name}</p>
                            <p className="text-gray-600">
                              Количество: {request.quantity} {request.unit}
                            </p>
                            {request.notes && (
                              <p className="text-sm text-gray-500 mt-1">{request.notes}</p>
                            )}
                            <p className="text-xs text-gray-400 mt-2">
                              Создана: {new Date(request.created_at).toLocaleString()}
                            </p>
                          </div>
                          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                            request.status === 'approved' ? 'bg-green-100 text-green-700' :
                            request.status === 'rejected' ? 'bg-red-100 text-red-700' :
                            'bg-yellow-100 text-yellow-700'
                          }`}>
                            {request.status === 'approved' ? 'Одобрена' :
                             request.status === 'rejected' ? 'Отклонена' : 'На рассмотрении'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'reviews' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-semibold text-gray-800 flex items-center gap-2">
                  <Star className="w-5 h-5 text-yellow-500" />
                  Рейтинг блюд
                </h2>

                <div className="flex items-center gap-2">
                  <ArrowUpDown className="w-4 h-4 text-gray-500" />
                  <select
                    value={ratingSortBy}
                    onChange={(e) => setRatingSortBy(e.target.value as typeof ratingSortBy)}
                    className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500 bg-white"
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

                  reviews.forEach(review => {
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
                        className="bg-white p-4 rounded-lg border border-gray-200 hover:border-green-400 hover:shadow-md transition text-left"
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

        {activeTab === 'allergies' && (
          <div className="space-y-6">
            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-red-500" />
                Аллергии студентов
              </h2>

              {allergies.length === 0 ? (
                <p className="text-gray-600">Информация об аллергиях отсутствует</p>
              ) : (
                <div className="space-y-3">
                  {allergies.map((allergy) => (
                    <div key={allergy.id} className="bg-white p-4 rounded-lg border-l-4 border-red-500">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-semibold text-lg">{allergy.profiles?.name || 'Без имени'}</h3>
                          <p className="text-sm text-gray-600">{allergy.profiles?.email}</p>
                          <div className="mt-2">
                            <span className="inline-flex items-center gap-2 bg-red-100 text-red-800 px-3 py-1 rounded-lg">
                              <AlertCircle className="w-4 h-4" />
                              {allergy.allergens?.name || 'Неизвестный аллерген'}
                            </span>
                            {allergy.notes && (
                              <p className="text-xs text-gray-600 mt-2">{allergy.notes}</p>
                            )}
                          </div>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                          allergy.severity === 'severe' ? 'bg-red-100 text-red-700' :
                          allergy.severity === 'moderate' ? 'bg-orange-100 text-orange-700' :
                          'bg-yellow-100 text-yellow-700'
                        }`}>
                          {allergy.severity === 'severe' ? 'Тяжелая' :
                           allergy.severity === 'moderate' ? 'Средняя' : 'Легкая'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-gray-50 rounded-lg p-6 border border-gray-200">
              <h2 className="text-xl font-semibold text-gray-800 mb-4 flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-blue-500" />
                Предпочтения студентов
              </h2>

              {preferences.length === 0 ? (
                <p className="text-gray-600">Предпочтения не указаны</p>
              ) : (
                <div className="space-y-3">
                  {preferences.map((pref) => (
                    <div key={pref.id} className="bg-white p-4 rounded-lg border-l-4 border-blue-500">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h3 className="font-semibold text-lg">{pref.profiles?.name || 'Без имени'}</h3>
                          <p className="text-sm text-gray-600">{pref.profiles?.email}</p>
                          <div className="mt-2">
                            <span className="inline-flex items-center gap-2 bg-blue-100 text-blue-800 px-3 py-1 rounded-lg">
                              {pref.preference}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-6 bg-blue-50 p-4 rounded-lg">
                <h3 className="font-semibold text-gray-800 mb-2">Сводка</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white p-3 rounded-lg">
                    <p className="text-sm text-gray-600">Всего аллергий</p>
                    <p className="text-2xl font-bold text-red-600">{allergies.length}</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg">
                    <p className="text-sm text-gray-600">Всего предпочтений</p>
                    <p className="text-2xl font-bold text-blue-600">{preferences.length}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
