import { readFile } from 'node:fs/promises';
import { renderProfile } from './profile.mjs';

export const config = {
  path: '/.netlify/functions/fetch',
  rateLimit: {
    windowLimit: 10,
    windowSize: 60,
    aggregateBy: ['ip', 'domain']
  }
};

export default async req => {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('id');
  const profile = searchParams.get('view') === 'profile';
  const page = async user => new Response(renderProfile(await readFile('dist/index.html', 'utf8'), user), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': user ? 'public, max-age=300' : 'no-store',
      'Netlify-Vary': 'query=id|view'
    }
  });

  if (!userId || !/^\d{17,20}$/.test(userId)) {
    if (profile) return page();
    return new Response(JSON.stringify({
      msg: userId ? "Invalid user ID format" : "Missing required 'id' parameter"
    }), { status: 400, headers: { 'Content-Type': 'application/json' } });
  }

  try {
    const res = await fetch(`https://discord.com/api/v10/users/${userId}`, {
      signal: profile ? AbortSignal.timeout(2500) : undefined,
      headers: {
        Accept: "application/json",
        Authorization: `Bot ${process.env.DISCORD_API_KEY}`,
        'User-Agent': 'DiscordID/2.0.1 (https://github.com/taichikuji/discordid)'
      }
    });

    if (!res.ok) {
      if (profile) return page();
      return new Response(JSON.stringify({
        msg: res.statusText || `API returned ${res.status}`
      }), { status: res.status, headers: { 'Content-Type': 'application/json' } });

    }

    const { id, username, discriminator, avatar, global_name } = await res.json();

    const user = { id, username, discriminator, avatar, global_name };
    if (profile) return page(id === userId ? user : undefined);
    return new Response(JSON.stringify({
      msg: user
    }), {
      status: 200,
      headers: {
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        'Netlify-CDN-Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800, durable',
        'Content-Type': 'application/json',
        'Netlify-Vary': 'query=id|view'
      }
    });
  } catch (err) {
    console.error("Discord API Error:", err);
    if (profile) return page();
    return new Response(JSON.stringify({
      msg: "Internal server error occurred while fetching user data"
    }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
