import { afterEach, expect, test } from 'bun:test';
import profile from '../functions/profile/profile.mjs';
import fetchUser from '../functions/fetch/fetch.mjs';

const fetchOriginal = globalThis.fetch;
const id = '199632174603829249';
const profileUrl = value => new Request(`https://discordid.taichikuji.org/.netlify/functions/profile?id=${value}`);
const avatar = '1234567890abcdef1234567890abcdef';
afterEach(() => { globalThis.fetch = fetchOriginal; });

test('serves profile metadata and embeds the same profile for the browser', async () => {
  const name = 'Iván " & <3';
  const user = { id, username: name, avatar: 'a_' + avatar };
  globalThis.fetch = async url => {
    expect(url).toBe(`https://discord.com/api/v10/users/${id}`);
    return Response.json(user);
  };
  const response = await profile(profileUrl(id));
  const html = await response.text();
  expect(response.headers.get('Content-Type')).toStartWith('text/html');
  expect(response.headers.get('Netlify-Vary')).toBe('query=id');
  expect(html).toContain('property="og:title" content="Iván &quot; &amp; &lt;3 · DiscordID"');
  expect(html).toContain(`property="og:url" content="https://discordid.taichikuji.org/?id=${id}"`);
  expect(html).toContain(`property="og:image" content="https://cdn.discordapp.com/avatars/${id}/a_${avatar}.png?size=256"`);
  const embedded = html.match(/id="profile-data">([^<]+)<\/script>/)?.[1];
  expect(embedded).not.toContain('<');
  expect(JSON.parse(embedded)).toEqual(user);
});

test('missing avatar uses the PNG and the JSON API still returns a profile', async () => {
  const user = { id, username: 'Iván', avatar: null };
  globalThis.fetch = async () => Response.json(user);
  const html = await (await profile(profileUrl(id))).text();
  expect(html).toContain('property="og:image" content="https://discordid.taichikuji.org/media/social.png"');
  const response = await fetchUser(new Request(`https://discordid.taichikuji.org/.netlify/functions/fetch?id=${id}`));
  expect(await response.json()).toEqual({ msg: user });
});

test('invalid IDs are not fetched and upstream failure keeps the generic page uncached', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(null, { status: 429 }); };
  expect((await profile(profileUrl('invalid'))).headers.get('Cache-Control')).toBe('no-store');
  expect(calls).toBe(0);
  const response = await profile(profileUrl(id));
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect(await response.text()).toContain('property="og:title" content="DiscordID"');
  expect(calls).toBe(1);
});
