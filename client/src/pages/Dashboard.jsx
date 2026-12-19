import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import API from '../api/axios';

const Dashboard = () => {
  const [workspaces, setWorkspaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: '', description: '' });
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const { data } = await API.get('/workspaces');
        setWorkspaces(data);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Failed to load workspaces');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { data } = await API.post('/workspaces', form);
      setWorkspaces((prev) => [data, ...prev]);
      setForm({ name: '', description: '' });
      toast.success('Workspace created');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create workspace');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"? This cannot be undone.`)) return;
    try {
      console.log('Workspace deleted:', workspaces.find((w) => w._id === id));
     const res = await API.delete(`/workspaces/${id}`);
     console.log("Respose from delete API:", res.data);

      setWorkspaces((prev) => prev.filter((w) => {
        console.log("work id:", w._id, "id is", id);
        return String(w._id) !== String(id);
      }));
    
      console.log('Workspace deleted:', workspaces.find((w) => w._id === id));

      toast.success('Workspace deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-5 py-10">
      <h1 className="text-3xl font-bold text-brand-900 mb-1">Your workspaces</h1>
      <p className="text-brand-700 text-sm mb-8">
        Each workspace is a private collection of documents you can chat with.
      </p>

      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-brand-100 p-5 mb-8 grid md:grid-cols-[1fr_1.5fr_auto] gap-3">
        <input
          className="px-4 py-2.5 rounded-lg border border-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-400"
          placeholder="Workspace name"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <input
          className="px-4 py-2.5 rounded-lg border border-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-400"
          placeholder="Description (optional)"
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
        />
        <button
          type="submit"
          disabled={creating}
          className="bg-brand-500 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-brand-600 transition disabled:opacity-60"
        >
          {creating ? 'Creating...' : 'Create'}
        </button>
      </form>

      {loading ? (
        <p className="text-brand-600">Loading...</p>
      ) : workspaces.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-brand-100 text-brand-700">
          No workspaces yet. Create your first one above.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {workspaces.map((w) => (
            <div key={w._id} className="bg-white rounded-2xl border border-brand-100 p-5 flex flex-col">
              <Link to={`/workspaces/${w._id}`} className="font-bold text-lg text-brand-900 hover:text-brand-500">
                {w.name}
              </Link>
              <p className="text-sm text-brand-700 mt-1 flex-1">{w.description || 'No description'}</p>
              <div className="flex items-center justify-between mt-4 text-xs text-brand-600">
                <span>{new Date(w.createdAt).toLocaleDateString()}</span>
                <button onClick={() => handleDelete(w._id, w.name)} className="text-red-500 hover:underline">
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default Dashboard;