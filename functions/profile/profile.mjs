import { readFile } from 'node:fs/promises';
import fetchUser, { config as fetchConfig } from '../fetch/fetch.mjs';
import { renderProfile } from './render.mjs';

export const config = {
  path: '/.netlify/functions/profile',
  rateLimit: fetchConfig.rateLimit
};

export default async function profile(request) {
  const id = new URL(request.url).searchParams.get('id');
  let user;
  if (id && /^\d{17,20}$/.test(id)) {
    const response = await fetchUser(new Request(request, { signal: AbortSignal.timeout(2500) }));
    if (response.ok) {
      const { msg } = await response.json();
      if (msg.id === id) user = msg;
    }
  }

  return new Response(renderProfile(await readFile('dist/index.html', 'utf8'), user), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': user ? 'public, max-age=300' : 'no-store',
      'Netlify-Vary': 'query=id'
    }
  });
}
