import { useAuth } from '../contexts/AuthContext';
import { LogOut } from 'lucide-react';
import { StudentDashboard } from '../components/StudentDashboard';
import { CookDashboard } from '../components/CookDashboard';
import { AdminDashboard } from '../components/AdminDashboard';

export function Dashboard() {
  const { profile, signOut, loading } = useAuth();

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (error) {
      console.error('Error signing out:', error);
    }
  };

  if (loading || !profile) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-gray-600">Загрузка...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white relative">
      <div className="absolute top-4 right-4 z-50">
        <button
          onClick={handleSignOut}
          className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition shadow-md"
        >
          <LogOut className="w-4 h-4" />
          <span>Выйти</span>
        </button>
      </div>

      {profile.role === 'student' && <StudentDashboard />}
      {profile.role === 'cook' && <CookDashboard />}
      {profile.role === 'admin' && <AdminDashboard />}
    </div>
  );
}
