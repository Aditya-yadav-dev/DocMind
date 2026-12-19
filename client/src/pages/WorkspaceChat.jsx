import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import API from '../api/axios';
import { streamChat } from '../api/stream';

// Turns "[1]" markers into small citation badges
const AnswerText = ({ text, sources }) => {
  const parts = text.split(/(\[\d+\])/g);
  return (
    <p className="whitespace-pre-wrap leading-relaxed">
      {parts.map((part, i) => {
        const match = part.match(/^\[(\d+)\]$/);
        if (match && sources.some((s) => s.index === Number(match[1]))) {
          return (
            <sup key={i} className="mx-0.5 px-1 rounded bg-brand-100 text-brand-700 text-[10px] font-semibold">
              {match[1]}
            </sup>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </p>
  );
};

const Sources = ({ sources, text }) => {
  if (!sources?.length) return null;
  const cited = new Set([...text.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));

  return (
    <details className="mt-3 text-xs">
      <summary className="cursor-pointer text-brand-600 font-medium">Sources ({sources.length})</summary>
      <ul className="mt-2 space-y-2">
        {sources.map((s) => (
          <li
            key={s.index}
            className={`rounded-lg border p-2.5 ${
              cited.has(s.index) ? 'border-brand-400 bg-brand-50' : 'border-brand-100 opacity-70'
            }`}
          >
            <p className="font-semibold text-brand-900">
              [{s.index}] {s.filename}
              {s.page ? ` · page ${s.page}` : ''}
              {cited.has(s.index) ? ' · cited' : ''}
            </p>
            <p className="mt-1 text-brand-700 line-clamp-3">{s.text}</p>
          </li>
        ))}
      </ul>
    </details>
  );
};

const WorkspaceChat = () => {
  const { id } = useParams();
  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  const [workspace, setWorkspace] = useState(null);
  const [readyDocs, setReadyDocs] = useState(null);
  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [loading, setLoading] = useState(true);

  const openChat = async (chatId) => {
    try {
      const { data } = await API.get(`/workspaces/${id}/chats/${chatId}`);
      setActiveId(chatId);
      setMessages(data.messages);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not open chat');
    }
  };

  const refreshChats = async () => {
    try {
      const { data } = await API.get(`/workspaces/${id}/chats`);
      setChats(data);
    } catch {
      /* non-critical */
    }
  };

  useEffect(() => {
    const init = async () => {
      try {
        const [ws, docs, chatList] = await Promise.all([
          API.get(`/workspaces/${id}`),
          API.get(`/workspaces/${id}/documents`),
          API.get(`/workspaces/${id}/chats`),
        ]);
        setWorkspace(ws.data);
        setReadyDocs(docs.data.filter((d) => d.status === 'ready').length);
        setChats(chatList.data);
        if (chatList.data.length > 0) await openChat(chatList.data[0]._id);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Workspace not found');
      } finally {
        setLoading(false);
      }
    };
    init();
    return () => abortRef.current?.abort();
  }, [id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [messages]);

  const newChat = async () => {
    if (streaming) return;
    try {
      const { data } = await API.post(`/workspaces/${id}/chats`);
      setChats((prev) => [data, ...prev]);
      setActiveId(data._id);
      setMessages([]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create chat');
    }
  };

  const removeChat = async (chatId) => {
    if (!window.confirm('Delete this chat?')) return;
    try {
      await API.delete(`/workspaces/${id}/chats/${chatId}`);
      const remaining = chats.filter((c) => c._id !== chatId);
      setChats(remaining);
      if (chatId === activeId) {
        if (remaining.length > 0) await openChat(remaining[0]._id);
        else {
          setActiveId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed');
    }
  };

  const sendMessage = async () => {
    const question = input.trim();
    if (!question || streaming) return;

    let chatId = activeId;
    if (!chatId) {
      try {
        const { data } = await API.post(`/workspaces/${id}/chats`);
        chatId = data._id;
        setChats((prev) => [data, ...prev]);
        setActiveId(chatId);
      } catch (err) {
        toast.error(err.response?.data?.message || 'Could not create chat');
        return;
      }
    }

    setInput('');
    setStreaming(true);
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: question },
      { role: 'assistant', content: '', sources: [], pending: true },
    ]);

    const controller = new AbortController();
    abortRef.current = controller;

    const updateLast = (fn) =>
      setMessages((prev) => prev.map((m, i) => (i === prev.length - 1 ? fn(m) : m)));

    // The server saves a turn only when it completes, so on failure we undo the optimistic messages
    const rollback = () => {
      setMessages((prev) => prev.slice(0, -2));
      setInput(question);
    };

    try {
      await streamChat(
        `/workspaces/${id}/chats/${chatId}/messages`,
        { question },
        {
          signal: controller.signal,
          onSources: (sources) => updateLast((m) => ({ ...m, sources })),
          onToken: ({ text }) => updateLast((m) => ({ ...m, content: m.content + text })),
          onDone: () => {
            updateLast((m) => ({ ...m, pending: false }));
            refreshChats();
          },
          onError: ({ message }) => {
            throw new Error(message);
          },
        }
      );
    } catch (err) {
      rollback();
      if (err.name === 'AbortError') toast('Stopped');
      else toast.error(err.message || 'Something went wrong');
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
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
    <div className="max-w-6xl mx-auto grid md:grid-cols-[260px_1fr] h-[calc(100vh-56px)]">
      {/* Sidebar */}
      <aside className="border-r border-brand-100 bg-white p-4 flex flex-col overflow-y-auto">
        <Link to={`/workspaces/${id}`} className="text-xs text-brand-500 hover:underline">← {workspace.name}</Link>
        <button
          onClick={newChat}
          disabled={streaming}
          className="mt-3 mb-4 bg-brand-500 text-white font-semibold py-2 rounded-lg hover:bg-brand-600 transition disabled:opacity-60"
        >
          + New chat
        </button>
        <ul className="space-y-1">
          {chats.map((c) => (
            <li key={c._id} className="group flex items-center">
              <button
                onClick={() => !streaming && openChat(c._id)}
                className={`flex-1 text-left text-sm px-3 py-2 rounded-lg truncate transition ${
                  c._id === activeId ? 'bg-brand-100 text-brand-900 font-medium' : 'text-brand-700 hover:bg-brand-50'
                }`}
              >
                {c.title}
              </button>
              <button
                onClick={() => removeChat(c._id)}
                className="ml-1 text-xs text-red-400 opacity-0 group-hover:opacity-100 hover:text-red-600"
                aria-label="Delete chat"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Chat panel */}
      <section className="flex flex-col min-h-0">
        {readyDocs === 0 && (
          <div className="bg-yellow-50 border-b border-yellow-200 text-yellow-800 text-sm px-5 py-2.5">
            No processed documents yet.{' '}
            <Link to={`/workspaces/${id}`} className="font-semibold underline">Upload one</Link> so DocMind has something to answer from.
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-5">
          {messages.length === 0 && (
            <div className="text-center text-brand-700 mt-16">
              <p className="text-lg font-semibold text-brand-900">Ask anything about your documents</p>
              <p className="text-sm mt-1">Answers include numbered citations you can expand.</p>
            </div>
          )}

          {messages.map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="flex justify-end">
                <div className="max-w-[80%] bg-brand-500 text-white rounded-2xl rounded-br-md px-4 py-2.5 whitespace-pre-wrap">
                  {m.content}
                </div>
              </div>
            ) : (
              <div key={i} className="flex justify-start">
                <div className="max-w-[85%] bg-white border border-brand-100 rounded-2xl rounded-bl-md px-4 py-3 text-brand-900">
                  {m.content ? (
                    <AnswerText text={m.content} sources={m.sources || []} />
                  ) : (
                    <span className="text-brand-500 animate-pulse">Thinking...</span>
                  )}
                  {!m.pending && <Sources sources={m.sources} text={m.content} />}
                </div>
              </div>
            )
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-brand-100 bg-white p-4">
          <div className="flex gap-3 items-end">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask a question... (Enter to send, Shift+Enter for a new line)"
              className="flex-1 resize-none px-4 py-2.5 rounded-lg border border-brand-100 focus:outline-none focus:ring-2 focus:ring-brand-400"
            />
            {streaming ? (
              <button
                onClick={() => abortRef.current?.abort()}
                className="bg-red-500 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-red-600 transition"
              >
                Stop
              </button>
            ) : (
              <button
                onClick={sendMessage}
                disabled={!input.trim()}
                className="bg-brand-500 text-white font-semibold px-5 py-2.5 rounded-lg hover:bg-brand-600 transition disabled:opacity-50"
              >
                Send
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default WorkspaceChat;