// src/services/resources.js
// Infinite-scroll resource fetchers with simple cursors per source.
// No keys required for Wikipedia, arXiv, Hacker News. YouTube is optional.

const YT_API_KEY = ""; // leave empty (no YouTube). Add a key later to enable.

// ---------- Wikipedia (paginated) ----------
export async function fetchWikipediaPage(tag, { offset = 0, limit = 10 } = {}) {
  const q = encodeURIComponent(String(tag || "").replace(/^#/, ""));
  const url = `https://en.wikipedia.org/w/rest.php/v1/search/page?q=${q}&limit=${limit}&offset=${offset}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.detail || "Wikipedia API error");

  const items = (data.pages || []).map((p) => {
    let thumb = p.thumbnail?.url || "";
    if (thumb && !thumb.startsWith("http")) thumb = `https:${thumb}`;
    return {
      id: `wiki_${p.id}`,
      title: p.title,
      channel: "Wikipedia",
      thumb,
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(p.key || p.title)}`,
      source: "Wikipedia",
      publishedAt: null,
    };
  });

  const nextOffset = offset + items.length;
  const next = items.length === 0 ? null : { offset: nextOffset, limit };
  return { items, next };
}

// ---------- arXiv (paginated) ----------
export async function fetchArxivPage(tag, { start = 0, limit = 10 } = {}) {
  const q = encodeURIComponent(String(tag || "").replace(/^#/, ""));
  const url = `https://export.arxiv.org/api/query?search_query=all:${q}&start=${start}&max_results=${limit}`;
  const res = await fetch(url);
  const xml = await res.text();
  if (!res.ok) throw new Error("arXiv API error");

  const items = [];
  const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
  let m;
  while ((m = entryRegex.exec(xml))) {
    const entry = m[1];
    const title = (entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "")
      .trim()
      .replace(/\s+/g, " ");
    const id = (entry.match(/<id>([\s\S]*?)<\/id>/)?.[1] || "").trim();
    const linkMatch =
      entry.match(/<link[^>]+rel="alternate"[^>]+href="([^"]+)"/) ||
      entry.match(/<link[^>]+href="([^"]+)"/);
    const url = linkMatch ? linkMatch[1] : id;
    if (!title || !url) continue;
    items.push({
      id: `arxiv_${id}`,
      title,
      channel: "arXiv",
      thumb: "",
      url,
      source: "arXiv",
      publishedAt: null,
    });
  }

  const nextStart = start + items.length;
  const next = items.length === 0 ? null : { start: nextStart, limit };
  return { items, next };
}

// ---------- Hacker News (paginated, no key) ----------
export async function fetchHNPage(tag, { page = 0, limit = 10 } = {}) {
  const q = encodeURIComponent(String(tag || "").replace(/^#/, ""));
  const url = `https://hn.algolia.com/api/v1/search?query=${q}&page=${page}&hitsPerPage=${limit}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error("Hacker News API error");

  const items = (data.hits || [])
    .filter((h) => h.title || h.story_title)
    .map((h) => {
      const title = h.title || h.story_title || "Hacker News discussion";
      const link = h.url || h.story_url || `https://news.ycombinator.com/item?id=${h.objectID}`;
      return {
        id: `hn_${h.objectID}`,
        title,
        channel: "Hacker News",
        thumb: "", // none
        url: link,
        source: "Hacker News",
        publishedAt: h.created_at,
      };
    });

  const next = (data.page + 1 < data.nbPages) ? { page: data.page + 1, limit } : null;
  return { items, next };
}

// ---------- YouTube (paginated, optional) ----------
export async function fetchYouTubePage(tag, { pageToken = null, limit = 10 } = {}) {
  if (!YT_API_KEY) return { items: [], next: null };
  const q = encodeURIComponent(String(tag || "").replace(/^#/, ""));
  const url =
    `https://www.googleapis.com/youtube/v3/search` +
    `?part=snippet&type=video&maxResults=${limit}&safeSearch=strict&q=${q}` +
    (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ``) +
    `&key=${YT_API_KEY}`;
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || "YouTube API error");

  const items = (data.items || []).map((it) => ({
    id: `yt_${it.id.videoId}`,
    title: it.snippet.title,
    channel: it.snippet.channelTitle,
    thumb: it.snippet.thumbnails?.medium?.url || it.snippet.thumbnails?.default?.url,
    url: `https://www.youtube.com/watch?v=${it.id.videoId}`,
    source: "YouTube",
    publishedAt: it.snippet.publishedAt,
  }));

  const next = data.nextPageToken ? { pageToken: data.nextPageToken, limit } : null;
  return { items, next };
}

// ---------- Cursors per tag ----------
export function createInitialCursorsForTags(tags) {
  const map = new Map();
  tags.forEach((t) => {
    map.set(t, {
      wiki: { offset: 0, limit: 6 },
      arxiv: { start: 0, limit: 6 },
      hn: { page: 0, limit: 6 },
      yt: { pageToken: null, limit: 4 }, // ignored w/out key
      round: 0,
    });
  });
  return map;
}

// Rotate sources so the feed mixes results.
export async function fetchNextSliceForTag(tag, cursors) {
  const cur = { ...cursors };
  const order = YT_API_KEY ? ["wiki", "arxiv", "hn", "yt"] : ["wiki", "arxiv", "hn"];
  const src = order[cur.round % order.length];

  let out = { items: [], nextCursors: cur, hadData: false };

  if (src === "wiki") {
    const { items, next } = await fetchWikipediaPage(tag, cur.wiki);
    out.items = items; out.hadData = items.length > 0;
    cur.wiki = next || cur.wiki;
  } else if (src === "arxiv") {
    const { items, next } = await fetchArxivPage(tag, cur.arxiv);
    out.items = items; out.hadData = items.length > 0;
    cur.arxiv = next || cur.arxiv;
  } else if (src === "hn") {
    const { items, next } = await fetchHNPage(tag, cur.hn);
    out.items = items; out.hadData = items.length > 0;
    cur.hn = next || cur.hn;
  } else if (src === "yt") {
    const { items, next } = await fetchYouTubePage(tag, cur.yt);
    out.items = items; out.hadData = items.length > 0;
    cur.yt = next || { ...cur.yt, pageToken: null };
  }

  cur.round = cur.round + 1;
  out.nextCursors = cur;
  return out;
}
