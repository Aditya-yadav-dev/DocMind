import { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import API from '../api/axios';

const Navbar = () => {
  const { user, setUser } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await API.post('/auth/logout');
    } finally {
      setUser(null);
      toast.success('Logged out');
      navigate('/login');
    }
  };

  return (
    <header className="bg-white border-b border-brand-100">
      <div className="max-w-5xl mx-auto px-5 h-14 flex items-center justify-between">
        <Link to="/" className="text-xl font-bold text-brand-900">
          Doc<span className="text-brand-500">Mind</span>
        </Link>

        {user ? (
          <div className="flex items-center gap-4 text-sm">
            <span className="text-brand-700">{user.name}</span>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-lg border border-brand-100 hover:bg-brand-50 transition"
            >
              Logout
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            className="text-sm font-semibold bg-brand-500 text-white px-4 py-1.5 rounded-lg hover:bg-brand-600 transition"
          >
            Sign In
          </Link>
        )}
      </div>
    </header>
  );
};

export default Navbar;