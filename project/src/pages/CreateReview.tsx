import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Star, ArrowLeft, Send, ChevronDown } from 'lucide-react';

interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  meal_type: string;
}

interface Review {
  id: string;
  menu_item_id: string;
  rating: number;
  comment: string;
}

export function CreateReview() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [filteredItems, setFilteredItems] = useState<MenuItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMenuItem, setSelectedMenuItem] = useState<string>('');
  const [rating, setRating] = useState(0);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState('');
  const [existingReviews, setExistingReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredItems(menuItems);
    } else {
      const query = searchQuery.toLowerCase();
      setFilteredItems(
        menuItems.filter(
          (item) =>
            (item.name || '').toLowerCase().includes(query) ||
            (item.description || '').toLowerCase().includes(query) ||
            (item.category || '').toLowerCase().includes(query)
        )
      );
    }
  }, [searchQuery, menuItems]);

  useEffect(() => {
    if (selectedMenuItem) {
      const existingReview = existingReviews.find(r => r.menu_item_id === selectedMenuItem);
      if (existingReview) {
        setRating(existingReview.rating);
        setComment(existingReview.comment || '');
      } else {
        setRating(0);
        setComment('');
      }
    }
  }, [selectedMenuItem, existingReviews]);

  async function loadData() {
    try {
      setLoading(true);

      const { data: itemsData, error: itemsError } = await supabase
        .from('menu_items')
        .select('*')
        .eq('available', true)
        .order('name', { ascending: true });

      if (itemsError) throw itemsError;
      setMenuItems(itemsData || []);
      setFilteredItems(itemsData || []);

      const { data: reviewsData, error: reviewsError } = await supabase
        .from('reviews')
        .select('id, menu_item_id, rating, comment')
        .eq('student_id', user?.id);

      if (reviewsError) throw reviewsError;
      setExistingReviews(reviewsData || []);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!selectedMenuItem || rating === 0) {
      return;
    }

    try {
      setSubmitting(true);

      const existingReview = existingReviews.find(r => r.menu_item_id === selectedMenuItem);

      if (existingReview) {
        const { error } = await supabase
          .from('reviews')
          .update({
            rating,
            comment
          })
          .eq('id', existingReview.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('reviews')
          .insert({
            student_id: user?.id,
            menu_item_id: selectedMenuItem,
            rating,
            comment
          });

        if (error) throw error;
      }

      navigate('/dashboard');
    } catch (error) {
      console.error('Error submitting review:', error);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Загрузка...</p>
        </div>
      </div>
    );
  }

  const selectedItem = menuItems.find(item => item.id === selectedMenuItem);
  const existingReview = existingReviews.find(r => r.menu_item_id === selectedMenuItem);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      <div className="max-w-3xl mx-auto px-4 py-8">
        <button
          onClick={() => navigate('/dashboard')}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-6"
        >
          <ArrowLeft className="w-5 h-5" />
          Назад к панели управления
        </button>

        <div className="bg-white rounded-2xl shadow-lg p-8">
          <h1 className="text-3xl font-bold text-gray-800 mb-6">
            {existingReview ? 'Редактировать отзыв' : 'Оставить отзыв'}
          </h1>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div ref={dropdownRef}>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Выберите блюдо
              </label>

              <div className="relative">
                <div
                  onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-white cursor-pointer hover:border-blue-400 transition flex items-center justify-between"
                >
                  <span className={selectedItem ? 'text-gray-800' : 'text-gray-400'}>
                    {selectedItem
                      ? `${selectedItem.name} (${selectedItem.meal_type === 'breakfast' ? 'Завтрак' : 'Обед'})`
                      : 'Начните вводить название блюда...'}
                  </span>
                  <ChevronDown className={`w-5 h-5 text-gray-400 transition-transform ${isDropdownOpen ? 'rotate-180' : ''}`} />
                </div>

                {isDropdownOpen && (
                  <div className="absolute z-10 w-full mt-2 bg-white border border-gray-300 rounded-lg shadow-lg max-h-80 overflow-hidden">
                    <div className="sticky top-0 bg-white p-3 border-b border-gray-200">
                      <input
                        type="text"
                        placeholder="Поиск блюда..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                        autoFocus
                      />
                    </div>
                    <div className="overflow-y-auto max-h-64">
                      {filteredItems && filteredItems.length > 0 ? (
                        filteredItems.map((item) => (
                          <div
                            key={item.id}
                            onClick={() => {
                              setSelectedMenuItem(item.id);
                              setIsDropdownOpen(false);
                              setSearchQuery('');
                            }}
                            className={`px-4 py-3 cursor-pointer hover:bg-blue-50 transition ${
                              selectedMenuItem === item.id ? 'bg-blue-100' : ''
                            }`}
                          >
                            <div className="font-semibold text-gray-800">{item.name || 'Без названия'}</div>
                            <div className="text-sm text-gray-600 flex items-center gap-2 mt-1">
                              <span className="capitalize">
                                {item.meal_type === 'breakfast' ? 'Завтрак' : item.meal_type === 'lunch' ? 'Обед' : item.meal_type}
                              </span>
                              {item.description && (
                                <>
                                  <span>•</span>
                                  <span className="truncate">{item.description}</span>
                                </>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="px-4 py-8 text-center text-gray-500">
                          Блюда не найдены
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {selectedItem && !isDropdownOpen && (
                <div className="mt-3 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <h3 className="font-semibold text-gray-800">{selectedItem.name}</h3>
                  {selectedItem.description && (
                    <p className="text-sm text-gray-600 mt-1">{selectedItem.description}</p>
                  )}
                  <div className="flex items-center gap-3 mt-2 text-sm text-gray-500">
                    <span className="capitalize">{selectedItem.category}</span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-3">
                Оценка
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoveredRating(star)}
                    onMouseLeave={() => setHoveredRating(0)}
                    className="transition-transform hover:scale-110"
                  >
                    <Star
                      className={`w-10 h-10 ${
                        star <= (hoveredRating || rating)
                          ? 'text-yellow-500 fill-current'
                          : 'text-gray-300'
                      }`}
                    />
                  </button>
                ))}
                {rating > 0 && (
                  <span className="ml-3 text-lg font-semibold text-gray-700">
                    {rating} из 5
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-2">
                Комментарий (необязательно)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Расскажите о своем впечатлении от блюда..."
                rows={4}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !selectedMenuItem || rating === 0}
              className="w-full bg-blue-500 hover:bg-blue-600 disabled:bg-gray-300 text-white font-semibold py-3 px-6 rounded-lg transition flex items-center justify-center gap-2"
            >
              <Send className="w-5 h-5" />
              {submitting ? 'Отправка...' : existingReview ? 'Обновить отзыв' : 'Отправить отзыв'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
