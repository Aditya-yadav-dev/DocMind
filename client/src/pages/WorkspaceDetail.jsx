import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import API from '../api/axios';

const STATUS_STYLES = {
  processing: 'bg-yellow-100 text-yellow-700',
  ready: 'bg-green-100 text-green-700',
  failed: 'bg-red-100 text-red-700',
};

const formatSize = (bytes = 0) =>
  bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const WorkspaceDetail = () => {
  const { id } = useParams();
  const fileInput = useRef(null);

  const [workspace, setWorkspace] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const loadDocuments = useCallback(async () => {
    try {
      const { data } = await API.get(`/workspaces/${id}/documents`);
      setDocuments(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to refresh documents');
    }
  }, [id]);

  useEffect(() => {
    const load = async () => {
      try {
        const [ws, docs] = await Promise.all([
          API.get(`/workspaces/${id}`),
          API.get(`/workspaces/${id}/documents`),
        ]);
        setWorkspace(ws.data);
        setDocuments(docs.data);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Workspace not found');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  // Poll while any document is still being processed
  const hasProcessing = documents.some((d) => d.status === 'processing');
  useEffect(() => {
    if (!hasProcessing) return;
    const timer = setInterval(loadDocuments, 3000);
    return () => clearInterval(timer);
  }, [hasProcessing, loadDocuments]);

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setUploading(true);
    try {
      const { data } = await API.post(`/workspaces/${id}/documents`, formData);
      setDocuments((prev) => [data, ...prev]);
      toast.success('Uploaded. Processing started...');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.originalName}"?`)) return;
    try {
      await API.delete(`/workspaces/${id}/documents/${doc._id}`);
      setDocuments((prev) => prev.filter((d) => d._id !== doc._id));
      toast.success('Document deleted');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    try {
      const { data } = await API.get(`/workspaces/${id}/documents/search`, { params: { q: query } });
      setResults(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Search failed');
    } finally {
      setSearching(false);
    }
  };

  if (loading) return <div className="p-10 text-center text-brand-600">Loading...</div>;
  if (!workspace) {
    return (
      <div className="p-10 text-center">
        <p className="text-brand-700 mb-3">Workspace not found.</p>
        <Link to="/" className="text-brand-500 font-medium">Back to dashboard</Link>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-5 py-10 space-y-8">
      <div>
        <Link to="/" className="text-sm text-brand-500 hover:underline">← All workspaces</Link>
        <h1 className="text-3xl font-bold text-brand-900 mt-2">{workspace.name}</h1>
        {workspace.description && <p className="text-brand-700 text-sm mt-1">{workspace.description}</p>}
        <Link
          to={`/workspaces/${id}/chat`}
          className="inline-block mt-4 bg-brand-500 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-brand-600 transition"
        >
          Open chat →
        </Link>
      </div>

      {/* Upload */}
      <div className="bg-white rounded-2xl border border-brand-100 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-bold text-brand-900">Documents</h2>
          <p className="text-sm text-brand-700">PDF, TXT or Markdown, up to 10 MB each.</p>
        </div>
        <button
          onClick={() => fileInput.current.click()}
          disabled={uploading}
          className="bg-brand-500 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-brand-600 transition disabled:opacity-60"
        >
          {uploading ? 'Uploading...' : 'Upload document'}
        </button>
        <input ref={fileInput} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={handleUpload} />
      </div>

      {/* Document list */}
      <div className="bg-white rounded-2xl border border-brand-100 overflow-hidden">
        {documents.length === 0 ? (
          <p className="p-10 text-center text-brand-700 text-sm">No documents yet. Upload one to get started.</p>
        ) : (
          <ul className="divide-y divide-brand-100">
            {documents.map((doc) => (
              <li key={doc._id} className="p-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-brand-900 truncate">{doc.originalName}</p>
                  <p className="text-xs text-brand-600 mt-0.5">
                    {formatSize(doc.size)}
                    {doc.status === 'ready' && ` · ${doc.pageCount} page(s) · ${doc.chunkCount} chunks`}
                    {doc.status === 'failed' && doc.errorMessage && ` · ${doc.errorMessage}`}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${STATUS_STYLES[doc.status]}`}>
                    {doc.status}
                  </span>
                  <button
                    onClick={() => handleDelete(doc)}
                    disabled={doc.status === 'processing'}
                    className="text-xs text-red-500 hover:underline disabled:opacity-40 disabled:no-underline"
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Retrieval test (replaced by chat in Phase 4) */}
      <div className="bg-white rounded-2xl border border-brand-100 p-6">
        <h2 className="font-bold text-brand-900 mb-1">Test retrieval</h2>
        <p className="text-sm text-brand-700 mb-4">
          Ask a question and see which chunks the vector search returns. Try rewording it so it shares no keywords with the text.
        </p>
        <form onSubmit={handleSearch} className="flex gap-3 mb-4">
          <input
            className="flex-1 px-4 py-2.5 rounded-lg border border-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-400"
            placeholder="e.g. What are the main conclusions?"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="submit"
            disabled={searching}
            className="bg-brand-500 text-white font-semibold px-5 rounded-lg hover:bg-brand-600 transition disabled:opacity-60"
          >
            {searching ? '...' : 'Search'}
          </button>
        </form>

        {results && results.length === 0 && (
          <p className="text-sm text-brand-700">No matching chunks. Is a document in the "ready" state?</p>
        )}
        <div className="space-y-3">
          {results?.map((r, i) => (
            <div key={i} className="bg-brand-50 rounded-xl p-4">
              <div className="flex items-center justify-between text-xs text-brand-600 mb-2">
                <span>{r.filename}{r.page ? ` · page ${r.page}` : ''}</span>
                <span>similarity {r.score.toFixed(3)}</span>
              </div>
              <p className="text-sm text-brand-900 whitespace-pre-wrap">{r.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default WorkspaceDetail;