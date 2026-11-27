const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const FETCH_TIMEOUT_MS = 5000;

const FALLBACK_FEEDS = [
  {
    source: 'hn',
    origin: 'Hacker News',
    title: 'Show HN: Self-hosting full-stack SQLite apps on a single small Linux VM',
    url: 'https://news.ycombinator.com/',
    discuss_url: 'https://news.ycombinator.com/',
    score: 412,
    comments: 148,
    author: 'pg_fan'
  },
  {
    source: 'hn',
    origin: 'Hacker News',
    title: 'Why lightweight terminal-first tools are making a comeback in developer workflows',
    url: 'https://news.ycombinator.com/',
    discuss_url: 'https://news.ycombinator.com/',
    score: 289,
    comments: 94,
    author: 'unix_craft'
  },
  {
    source: 'hn',
    origin: 'Hacker News',
    title: 'SQLite WAL mode in production: lessons from serving millions of requests',
    url: 'https://news.ycombinator.com/',
    discuss_url: 'https://news.ycombinator.com/',
    score: 356,
    comments: 112,
    author: 'db_minimalist'
  },
  {
    source: 'hn',
    origin: 'Hacker News',
    title: 'Show HN: Caddy + Docker Compose zero-downtime deployment blueprint for solo founders',
    url: 'https://news.ycombinator.com/',
    discuss_url: 'https://news.ycombinator.com/',
    score: 214,
    comments: 63,
    author: 'indie_ops'
  },
  {
    source: 'reddit',
    origin: 'r/Startup_Ideas',
    title: 'Micro-SaaS idea: Automated invoice & scope tracker built specifically for solo technical consultants',
    url: 'https://www.reddit.com/r/Startup_Ideas/',
    discuss_url: 'https://www.reddit.com/r/Startup_Ideas/',
    score: 184,
    comments: 57,
    author: 'u/solo_builder'
  },
  {
    source: 'reddit',
    origin: 'r/Startup_Ideas',
    title: 'Local-first privacy analytics for small indie websites that runs on a $5/mo VM',
    url: 'https://www.reddit.com/r/Startup_Ideas/',
    discuss_url: 'https://www.reddit.com/r/Startup_Ideas/',
    score: 142,
    comments: 41,
    author: 'u/vm_hacker'
  },
  {
    source: 'reddit',
    origin: 'r/SideProject',
    title: 'Built a curated changelog & release-notes aggregator for open-source maintainers',
    url: 'https://www.reddit.com/r/SideProject/',
    discuss_url: 'https://www.reddit.com/r/SideProject/',
    score: 129,
    comments: 36,
    author: 'u/ship_weekly'
  },
  {
    source: 'reddit',
    origin: 'r/Startup_Ideas',
    title: 'B2B compliance checklist generator for tiny AI startups onboarding their first enterprise customer',
    url: 'https://www.reddit.com/r/Startup_Ideas/',
    discuss_url: 'https://www.reddit.com/r/Startup_Ideas/',
    score: 116,
    comments: 49,
    author: 'u/founder_notes'
  }
];

async function fetchHackerNews() {
  const res = await fetch(
    'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=10',
    {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'application/json' }
    }
  );
  if (!res.ok) throw new Error(`HN HTTP ${res.status}`);
  const data = await res.json();
  const hits = Array.isArray(data.hits) ? data.hits : [];

  return hits
    .filter((h) => h && h.title)
    .slice(0, 8)
    .map((h) => {
      const discussUrl = `https://news.ycombinator.com/item?id=${h.objectID}`;
      return {
        source: 'hn',
        origin: 'Hacker News',
        title: String(h.title).trim(),
        url: h.url || discussUrl,
        discuss_url: discussUrl,
        score: Number(h.points || 0),
        comments: Number(h.num_comments || 0),
        author: String(h.author || 'hn')
      };
    });
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

async function fetchRedditRss(subreddit, limit = 5) {
  const res = await fetch(
    `https://www.reddit.com/r/${subreddit}/hot/.rss`,
    {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        Accept: 'application/atom+xml, application/xml, text/xml',
        'User-Agent': 'Mozilla/5.0 (compatible; FolioTerminalReader/1.0)'
      }
    }
  );
  if (!res.ok) throw new Error(`Reddit RSS r/${subreddit} HTTP ${res.status}`);
  const xml = await res.text();
  const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
  const items = [];

  for (const m of entries.slice(0, limit)) {
    const block = m[1];
    const titleMatch = block.match(/<title>([\s\S]*?)<\/title>/);
    const linkMatch = block.match(/<link[^>]+href="([^"]+)"/);
    const authorMatch = block.match(/<name>([\s\S]*?)<\/name>/);
    const title = decodeXmlEntities(titleMatch?.[1] || '').trim();
    const link = decodeXmlEntities(linkMatch?.[1] || `https://www.reddit.com/r/${subreddit}/`);
    const author = decodeXmlEntities(authorMatch?.[1] || 'reddit').replace(/^\/u\//, 'u/');
    if (!title) continue;
    items.push({
      source: 'reddit',
      origin: `r/${subreddit}`,
      title,
      url: link,
      discuss_url: link,
      score: 0,
      comments: 0,
      author
    });
  }
  return items;
}

async function fetchRedditSub(subreddit, limit = 6) {
  try {
    const res = await fetch(
      `https://www.reddit.com/r/${subreddit}/hot.json?limit=${limit}&raw_json=1`,
      {
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          Accept: 'application/json',
          'User-Agent': 'Mozilla/5.0 (compatible; FolioTerminalReader/1.0)'
        }
      }
    );
    if (!res.ok) throw new Error(`Reddit JSON r/${subreddit} HTTP ${res.status}`);
    const data = await res.json();
    const children = data?.data?.children || [];

    const parsed = children
      .map((c) => c?.data)
      .filter((post) => post && post.title && !post.stickied)
      .map((post) => {
        const permalink = `https://www.reddit.com${post.permalink}`;
        return {
          source: 'reddit',
          origin: `r/${subreddit}`,
          title: String(post.title).trim(),
          url: post.url_overridden_by_dest || permalink,
          discuss_url: permalink,
          score: Number(post.ups || post.score || 0),
          comments: Number(post.num_comments || 0),
          author: post.author ? `u/${post.author}` : 'reddit'
        };
      });
    if (parsed.length > 0) return parsed;
  } catch {
    // Fall back to Reddit public Atom RSS
  }

  return fetchRedditRss(subreddit, limit);
}

async function fetchRedditStartupIdeas() {
  const results = await Promise.allSettled([
    fetchRedditSub('Startup_Ideas', 6),
    fetchRedditSub('SideProject', 5)
  ]);

  const items = [];
  for (const r of results) {
    if (r.status === 'fulfilled') items.push(...r.value);
  }
  if (items.length === 0) {
    throw new Error('Reddit feeds unavailable');
  }
  return items.slice(0, 8);
}

export function createFeedService(db) {
  function readCached(source = 'all') {
    const query =
      source === 'all'
        ? 'SELECT * FROM feed_cache ORDER BY source ASC, score DESC, id ASC'
        : 'SELECT * FROM feed_cache WHERE source = ? ORDER BY score DESC, id ASC';
    return source === 'all' ? db.prepare(query).all() : db.prepare(query).all(source);
  }

  function writeCache(source, items) {
    const now = new Date().toISOString();
    db.prepare('DELETE FROM feed_cache WHERE source = ?').run(source);
    const insert = db.prepare(`
      INSERT INTO feed_cache (source, origin, title, url, discuss_url, score, comments, author, fetched_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const item of items) {
      insert.run(
        item.source,
        item.origin,
        item.title,
        item.url,
        item.discuss_url,
        item.score,
        item.comments,
        item.author,
        now
      );
    }
  }

  function isCacheFresh(rows) {
    if (!rows.length) return false;
    const newest = Date.parse(rows[0].fetched_at || '');
    return Number.isFinite(newest) && Date.now() - newest < CACHE_TTL_MS;
  }

  async function getFeeds({ source = 'all', refresh = false } = {}) {
    const normalized = source === 'hn' || source === 'reddit' ? source : 'all';
    const existing = readCached(normalized);

    if (!refresh && isCacheFresh(existing)) {
      return {
        mode: 'cached',
        fetchedAt: existing[0]?.fetched_at || null,
        items: existing
      };
    }

    const targets = normalized === 'all' ? ['hn', 'reddit'] : [normalized];
    let liveSuccess = 0;

    await Promise.all(
      targets.map(async (src) => {
        try {
          const fresh = src === 'hn' ? await fetchHackerNews() : await fetchRedditStartupIdeas();
          if (fresh.length > 0) {
            writeCache(src, fresh);
            liveSuccess += 1;
          }
        } catch {
          // Graceful fallback if offline or rate-limited
        }
      })
    );

    const combined = [];
    for (const src of targets) {
      const rows = readCached(src);
      if (rows.length > 0) {
        combined.push(...rows);
      } else {
        const fb = FALLBACK_FEEDS.filter((f) => f.source === src).map((item, idx) => ({
          id: 900 + idx,
          ...item
        }));
        combined.push(...fb);
      }
    }

    return {
      mode: liveSuccess === targets.length ? 'live' : liveSuccess > 0 ? 'partial-live' : 'offline-sample',
      fetchedAt: combined[0]?.fetched_at || new Date().toISOString(),
      items: combined
    };
  }

  function getCachedSnapshot() {
    const hnRows = readCached('hn');
    const redditRows = readCached('reddit');
    const items = [
      ...(hnRows.length ? hnRows : FALLBACK_FEEDS.filter((f) => f.source === 'hn').map((x, i) => ({ id: i + 1, ...x }))),
      ...(redditRows.length ? redditRows : FALLBACK_FEEDS.filter((f) => f.source === 'reddit').map((x, i) => ({ id: 100 + i, ...x })))
    ];
    return {
      mode: hnRows.length && redditRows.length ? 'cached' : 'offline-sample',
      fetchedAt: hnRows[0]?.fetched_at || redditRows[0]?.fetched_at || null,
      items
    };
  }

  return { getFeeds, getCachedSnapshot };
}
