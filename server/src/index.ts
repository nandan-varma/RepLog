import { chat } from './chat.js';
import { html, json } from './http.js';
import { betaPage, homePage, privacyPage } from './pages.js';
import { report } from './report.js';

export default {
  async fetch(request, env): Promise<Response> {
    const { pathname } = new URL(request.url);
    const { method } = request;
    if (pathname === '/api/chat') return method === 'POST' ? chat(request, env) : json({ error: 'Method not allowed' }, 405);
    if (pathname === '/api/report') return method === 'POST' ? report(request, env) : json({ error: 'Method not allowed' }, 405);
    if (method !== 'GET' && method !== 'HEAD') return json({ error: 'Not found' }, 404);
    if (pathname === '/') return html(homePage());
    if (pathname === '/privacy') return html(privacyPage());
    if (pathname === '/beta') return html(betaPage());
    if (pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    return json({ error: 'Not found' }, 404);
  },
} satisfies ExportedHandler<Env>;
