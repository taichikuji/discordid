const site = 'https://discordid.taichikuji.org';

const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

export function renderProfile(template, user) {
  if (!user) return template;
  const name = user.username || user.global_name || 'Discord user';
  const image = /^[a-f\d]{32}$/.test(user.avatar?.replace(/^a_/, '') ?? '')
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256`
    : `${site}/media/social.png`;
  const meta = {
    'og:title': `${name} · DiscordID`,
    'og:description': `View ${name}’s Discord profile.`,
    'og:url': `${site}/?id=${user.id}`,
    'og:image': image,
    'twitter:title': `${name} · DiscordID`,
    'twitter:description': `View ${name}’s Discord profile.`,
    'twitter:image': image,
    'twitter:image:alt': image.endsWith('/social.png') ? 'DiscordID logo' : `Avatar of ${name}`
  };
  return template
    .replace(/(<meta (?:name|property)="([^"]+)" content=")[^"]*(">)/g,
      (match, start, key, end) => Object.hasOwn(meta, key) ? start + escapeHtml(meta[key]) + end : match)
    .replace('</head>', () => `<script type="application/json" id="profile-data">${JSON.stringify(user).replace(/</g, '\\u003c')}</script>\n</head>`);
}
