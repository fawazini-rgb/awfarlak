// Finds which Instagram usernames are real public business accounts (Instagram Graph API Business Discovery).
// Usage: IG_TOKEN=... node --experimental-strip-types scripts/collect/ig-discover.ts user1 user2 ...
// Prints one line per account found: username | name | followers | posts | newest post | bio.
const TOKEN = process.env.IG_TOKEN;
const GRAPH = `https://graph.facebook.com/${process.env.IG_GRAPH_VERSION || 'v27.0'}`;

async function graph<T>(path: string): Promise<T> {
  const res = await fetch(`${GRAPH}/${path}${path.includes('?') ? '&' : '?'}access_token=${TOKEN}`);
  const body = (await res.json()) as T & { error?: { message: string } };
  if (!res.ok || body.error) throw new Error(body.error?.message ?? `HTTP ${res.status}`);
  return body;
}

const names = process.argv.slice(2).flatMap((a) => a.split(/[\s,]+/)).filter(Boolean);
if (!TOKEN || !names.length) { console.log('need IG_TOKEN and usernames'); process.exit(0); }
const pages = await graph<{ data: { instagram_business_account?: { id: string } }[] }>('me/accounts?fields=instagram_business_account');
const me = pages.data.find((p) => p.instagram_business_account)?.instagram_business_account?.id;
if (!me) { console.log('no Instagram account linked'); process.exit(0); }
for (const u of names) {
  try {
    const r = await graph<{ business_discovery: { username: string; name?: string; biography?: string; followers_count?: number; media_count?: number; website?: string; media?: { data: { timestamp: string; caption?: string; media_type?: string; media_url?: string }[] } } }>(
      `${me}?fields=business_discovery.username(${encodeURIComponent(u)}){username,name,biography,website,followers_count,media_count,media.limit(5){timestamp,caption,media_type,media_url}}`);
    const b = r.business_discovery;
    // Captions show the country (prices in د.ك or another currency); media_url shows if videos can be read.
    for (const m of b.media?.data ?? []) console.log(`  ${m.timestamp.slice(0, 10)} ${m.media_type} video_url=${m.media_type === 'VIDEO' ? !!m.media_url : '-'} | ${(m.caption ?? '').replace(/\s+/g, ' ').slice(0, 160)}`);
    console.log(`FOUND ${b.username} | ${b.name ?? ''} | ${b.followers_count ?? 0} followers | ${b.media_count ?? 0} posts | newest ${b.media?.data[0]?.timestamp?.slice(0, 10) ?? '-'} | ${b.website ?? ''} | ${(b.biography ?? '').replace(/\s+/g, ' ').slice(0, 120)}`);
  } catch (e) {
    console.log(`no ${u}: ${(e as Error).message.slice(0, 80)}`);
  }
}
