const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// POSTs JSON and reads a Server-Sent Events response
export const streamChat = async (path, body, { signal, onSources, onToken, onDone, onError }) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include', // send the JWT cookie
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  // Errors raised before streaming starts come back as normal JSON
  if (!res.ok) {
    let message = 'Request failed';
    try {
      message = (await res.json()).message || message;
    } catch {
      /* ignore */
    }
    throw new Error(message);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop(); // keep the incomplete frame for the next read

    for (const frame of frames) {
      let event = 'message';
      let data = '';
      for (const line of frame.split('\n')) {
        if (line.startsWith('event:')) event = line.slice(6).trim();
        else if (line.startsWith('data:')) data += line.slice(5).trim();
      }
      if (!data) continue;

      const payload = JSON.parse(data);
      if (event === 'sources') onSources?.(payload);
      else if (event === 'token') onToken?.(payload);
      else if (event === 'done') onDone?.(payload);
      else if (event === 'error') onError?.(payload);
    }
  }
};