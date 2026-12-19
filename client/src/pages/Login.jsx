import { useState, useContext } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import API from '../api/axios';

const Login = () => {
  const { setUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await API.post('/auth/login', form);
      setUser(data);
      toast.success(`Welcome back, ${data.name}`);
      navigate(location.state?.from || '/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2.5 rounded-lg border border-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-400';

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white rounded-2xl border border-brand-100 p-8 space-y-4">
        <h1 className="text-2xl font-bold text-brand-900">Welcome back</h1>
        <input className={inputClass} type="email" name="email" placeholder="Email" required value={form.email} onChange={handleChange} />
        <input className={inputClass} type="password" name="password" placeholder="Password" required value={form.password} onChange={handleChange} />
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-500 text-white font-semibold py-2.5 rounded-lg hover:bg-brand-600 transition disabled:opacity-60"
        >
          {submitting ? 'Signing in...' : 'Sign In'}
        </button>
        <p className="text-sm text-center text-brand-700">
          New here? <Link to="/register" className="text-brand-500 font-medium">Create an account</Link>
        </p>
      </form>
    </div>
  );
};

export default Login;