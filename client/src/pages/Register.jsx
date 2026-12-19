import { useState, useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AuthContext } from '../context/AuthContext';
import API from '../api/axios';

const Register = () => {
  const { setUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await API.post('/auth/register', form);
      setUser(data);
      toast.success('Account created');
      navigate('/');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full px-4 py-2.5 rounded-lg border border-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-400';

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-white rounded-2xl border border-brand-100 p-8 space-y-4">
        <h1 className="text-2xl font-bold text-brand-900">Create your account</h1>
        <input className={inputClass} name="name" placeholder="Full name" required value={form.name} onChange={handleChange} />
        <input className={inputClass} type="email" name="email" placeholder="Email" required value={form.email} onChange={handleChange} />
        <input className={inputClass} type="password" name="password" placeholder="Password (min 6 characters)" required value={form.password} onChange={handleChange} />
        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-blue-500 text-white font-semibold py-2.5 rounded-lg hover:bg-brand-600 transition disabled:opacity-60"
        >
          {submitting ? 'Creating...' : 'Create Account'}
        </button>
        <p className="text-sm text-center text-brand-700">
          Already have an account? <Link to="/login" className="text-brand-500 font-medium">Sign in</Link>
        </p>
      </form>
    </div>
  );
};

export default Register;