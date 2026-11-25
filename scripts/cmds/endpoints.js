const axios = require("axios");
const { URL } = require("url");

const BROWSER_HEADERS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
};

function looksLikeUrlOrDomain(input) {
  const trimmed = input.trim().replace(/^<|>$/g, "");
  if (!trimmed || trimmed.includes(" ")) return false;
  return /^(https?:\/\/)?([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}(:\d+)?(\/.*)?$/i.test(trimmed);
}

function normalizeUrl(raw) {
  const trimmed = raw.trim().replace(/^<|>$/g, "");
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const parsed = new URL(withProto);
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Only HTTP/HTTPS URLs are supported.");
  }
  return parsed.toString();
}

// কিওয়ার্ড দিলে অটো সার্চ করে টার্গেট ওয়েবসাইট বের করা
async function autoSearchWebsite(keyword) {
  const searchUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(keyword)}`;
  const res = await axios.get(searchUrl, {
    timeout: 12000,
    headers: BROWSER_HEADERS
  });

  const html = typeof res.data === "string" ? res.data : "";
  const linkRegex = /<a[^>]+class="[^"]*result__a[^"]*"[^>]+href="([^"]+)"/gi;
  let match;

  while ((match = linkRegex.exec(html)) !== null) {
    let href = match[1];
    // DuckDuckGo redirect URL ডিকোড করা
    if (href.includes("uddg=")) {
      try {
        const parsed = new URL(href, "https://duckduckgo.com");
        const real = parsed.searchParams.get("uddg");
        if (real) href = decodeURIComponent(real);
      } catch {}
    }

    if (/^https?:\/\//i.test(href) && !href.includes("duckduckgo.com")) {
      return {
        url: href,
        source: "Auto Web Search"
      };
    }
  }

  throw new Error(`No website found for search query "${keyword}".`);
}

function resolveSameOriginPath(rawRef, baseUrl) {
  if (!rawRef || typeof rawRef !== "string") return null;
  const cleaned = rawRef.trim();
  if (
    !cleaned ||
    cleaned.startsWith("#") ||
    cleaned.startsWith("javascript:") ||
    cleaned.startsWith("mailto:") ||
    cleaned.startsWith("tel:") ||
    cleaned.startsWith("data:")
  ) {
    return null;
  }

  try {
    const base = new URL(baseUrl);
    const resolved = new URL(cleaned, baseUrl);
    if (resolved.origin !== base.origin) return null;
    const fullPath = `${resolved.pathname}${resolved.search || ""}`;
    return fullPath || "/";
  } catch {
    return null;
  }
}

function extractEndpointsFromContent(content, baseUrl, endpointSet, scriptSet) {
  if (!content || typeof content !== "string") return;

  // ১. HTML attributes (href, src, action, data-url, data-api)
  const attrRegex = /(?:href|src|action|data-url|data-api|data-endpoint)\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = attrRegex.exec(content)) !== null) {
    const rawVal = m[1].trim();
    const samePath = resolveSameOriginPath(rawVal, baseUrl);
    if (samePath) {
      endpointSet.add(samePath);
      if (/\.(?:js|mjs)(?:\?|$)/i.test(rawVal)) {
        try {
          scriptSet.add(new URL(rawVal, baseUrl).toString());
        } catch {}
      }
    }
  }

  // ২. JavaScript / JSON বান্ডেলের ভেতরের API ও রুট প্যাটার্ন
  const routeRegex = /["'`]((?:\/(?:api|v\d+|graphql|rest|rpc|auth|oauth|user|users|public|data|feed|search|status|health|info|config|webhook|stream|download|items|posts|docs|swagger|openapi)[a-zA-Z0-9_\-./:?=&%]*))["'`]/g;
  while ((m = routeRegex.exec(content)) !== null) {
    const candidate = m[1].trim();
    if (candidate.length > 1 && !candidate.includes(" ")) {
      endpointSet.add(candidate);
    }
  }

  // ৩. fetch() বা axios কল থেকে পাওয়া রিলেটিভ পাথ
  const fetchRegex = /(?:fetch|axios\.(?:get|post|put|delete|patch))\s*\(\s*["'`](\/[^"'`\s]+)["'`]/gi;
  while ((m = fetchRegex.exec(content)) !== null) {
    endpointSet.add(m[1].trim());
  }
}

// robots.txt এবং sitemap.xml থেকে অটো রুট ডিসকভারি
async function discoverFromMetadata(baseUrl, endpointSet) {
  const activeChecks = [];
  const metaPaths = [
    "/robots.txt",
    "/sitemap.xml",
    "/api",
    "/api/v1",
    "/openapi.json",
    "/swagger.json",
    "/health",
    "/status"
  ];

  await Promise.all(
    metaPaths.map(async (metaPath) => {
      try {
        const target = new URL(metaPath, baseUrl).toString();
        const res = await axios.get(target, {
          timeout: 6000,
          maxRedirects: 3,
          validateStatus: () => true,
          headers: BROWSER_HEADERS
        });

        if (res.status >= 200 && res.status < 400) {
          activeChecks.push(`${metaPath} (${res.status})`);
          endpointSet.add(metaPath);

          const body = typeof res.data === "string" ? res.data : JSON.stringify(res.data);

          if (metaPath === "/robots.txt") {
            const lines = body.split("\n");
            for (const line of lines) {
              const parts = line.match(/^(?:Allow|Disallow|Sitemap):\s*(\S+)/i);
              if (parts && parts[1]) {
                const p = resolveSameOriginPath(parts[1], baseUrl);
                if (p) endpointSet.add(p);
              }
            }
          }

          if (metaPath === "/sitemap.xml") {
            const locRegex = /<loc>([^<]+)<\/loc>/gi;
            let lm;
            let count = 0;
            while ((lm = locRegex.exec(body)) !== null && count < 40) {
              const p = resolveSameOriginPath(lm[1], baseUrl);
              if (p) {
                endpointSet.add(p);
                count++;
              }
            }
          }
        }
      } catch {}
    })
  );

  return activeChecks;
}

function splitMessage(text, maxLen = 1900) {
  if (text.length <= maxLen) return [text];
  const chunks = [];
  let rest = text;
  while (rest.length > maxLen) {
    let idx = rest.lastIndexOf("\n", maxLen);
    if (idx < maxLen * 0.5) idx = rest.lastIndexOf(" ", maxLen);
    if (idx <= 0) idx = maxLen;
    chunks.push(rest.slice(0, idx).trim());
    rest = rest.slice(idx).trim();
  }
  if (rest) chunks.push(rest);
  return chunks;
}

module.exports = {
  config: {
    name: "endpoints",
    aliases: ["getendpoints", "scanroutes", "apifind", "findendpoints"],
    version: "2.0",
    author: "ZYNX",
    countDown: 5,
    role: 0,
    shortDescription: {
      en: "Auto-search a website or scan a URL to list its public endpoints",
      bn: "নাম দিয়ে অটো সার্চ করে বা লিংক দিয়ে ওয়েবসাইটের সব এন্ডপয়েন্ট বের করে"
    },
    longDescription: {
      en: "Automatically searches for a target website by keyword or uses a direct URL to extract routes, API paths, and sitemap endpoints",
      bn: "কিওয়ার্ড দিলে অটো ওয়েবসাইট খুঁজে বের করে এবং তার HTML, JS বান্ডেল ও sitemap থেকে এন্ডপয়েন্ট লিস্ট পাঠায়"
    },
    category: "utility",
    guide: {
      en:
        "{pn} <keyword> — auto-search the site and extract its endpoints (e.g. {pn} open-meteo weather api)\n" +
        "{pn} <url> — directly scan a website URL for endpoints (e.g. {pn} https://example.com)",
      bn:
        "{pn} <নাম/কিওয়ার্ড> — অটো ওয়েবসাইট খুঁজে এন্ডপয়েন্ট বের করুন (যেমন: {pn} open-meteo api)\n" +
        "{pn} <url> — সরাসরি ওয়েবসাইট লিংক দিয়ে এন্ডপয়েন্ট লিস্ট দেখুন"
    }
  },

  onStart: async function ({ args, message }) {
    const query = args.join(" ").trim();
    if (!query) {
      return message.reply(
        "Provide a website name/keyword or direct URL.\n" +
        "Examples:\n" +
        "• endpoints open-meteo api\n" +
        "• endpoints https://example.com"
      );
    }

    try {
      let targetUrl;
      let discoveryMode = "Direct URL";

      if (looksLikeUrlOrDomain(query)) {
        targetUrl = normalizeUrl(query);
      } else {
        const found = await autoSearchWebsite(query);
        targetUrl = normalizeUrl(found.url);
        discoveryMode = found.source;
      }

      const mainRes = await axios.get(targetUrl, {
        timeout: 15000,
        maxRedirects: 5,
        validateStatus: (s) => s >= 200 && s < 500,
        headers: BROWSER_HEADERS
      });

      const htmlText = typeof mainRes.data === "string" ? mainRes.data : JSON.stringify(mainRes.data);
      const endpointSet = new Set();
      const scriptSet = new Set();

      extractEndpointsFromContent(htmlText, targetUrl, endpointSet, scriptSet);

      // প্রথম ৬টি JS বান্ডেল স্ক্রিপ্ট অটো-স্ক্যান করা
      const scripts = Array.from(scriptSet).slice(0, 6);
      await Promise.all(
        scripts.map(async (sUrl) => {
          try {
            const sRes = await axios.get(sUrl, {
              timeout: 8000,
              validateStatus: (s) => s >= 200 && s < 400,
              headers: BROWSER_HEADERS
            });
            if (typeof sRes.data === "string") {
              extractEndpointsFromContent(sRes.data, targetUrl, endpointSet, new Set());
            }
          } catch {}
        })
      );

      // robots.txt ও sitemap.xml অটো-চেক
      const activeMeta = await discoverFromMetadata(targetUrl, endpointSet);

      const allSorted = Array.from(endpointSet)
        .filter((ep) => !/\.(?:png|jpe?g|gif|svg|webp|ico|css|woff2?|ttf|eot)(?:\?|$)/i.test(ep))
        .sort();

      const apiEndpoints = allSorted.filter((ep) =>
        /\/(api|v\d+|graphql|rest|rpc|auth|oauth|user|data|feed|search|status|health|info|config|webhook|stream|download|openapi|swagger)/i.test(ep)
      );
      const pageRoutes = allSorted.filter((ep) => !apiEndpoints.includes(ep)).slice(0, 40);

      let report =
        `🌐 𝐀𝐔𝐓𝐎 𝐄𝐍𝐃𝐏𝐎𝐈𝐍𝐓 𝐃𝐈𝐒𝐂𝐎𝐕𝐄𝐑𝐘\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🔎 Query   : ${query}\n` +
        `🎯 Target  : ${targetUrl}\n` +
        `🧭 Mode    : ${discoveryMode} (HTTP ${mainRes.status})\n` +
        `📦 Total   : ${allSorted.length} endpoints found\n\n`;

      if (activeMeta.length > 0) {
        report += `⚡ 𝐀𝐜𝐭𝐢𝐯𝐞 𝐌𝐞𝐭𝐚𝐝𝐚𝐭𝐚 / 𝐒𝐭𝐚𝐭𝐮𝐬:\n${activeMeta.map((m) => `• ${m}`).join("\n")}\n\n`;
      }

      if (apiEndpoints.length > 0) {
        report += `🔌 𝐀𝐏𝐈 & 𝐃𝐚𝐭𝐚 𝐄𝐧𝐝𝐩𝐨𝐢𝐧𝐭𝐬 (${apiEndpoints.length}):\n${apiEndpoints
          .slice(0, 45)
          .map((e) => `• ${e}`)
          .join("\n")}\n\n`;
      }

      if (pageRoutes.length > 0) {
        report += `📂 𝐒𝐢𝐭𝐞 𝐑𝐨𝐮𝐭𝐞𝐬 & 𝐏𝐚𝐭𝐡𝐬 (${pageRoutes.length}):\n${pageRoutes
          .map((e) => `• ${e}`)
          .join("\n")}`;
      }

      if (activeMeta.length === 0 && apiEndpoints.length === 0 && pageRoutes.length === 0) {
        report += "⚠️ No public routes or endpoints were exposed on the resolved page.";
      }

      const chunks = splitMessage(report.trim(), 1900);
      for (const chunk of chunks) {
        await message.reply(chunk);
      }
    } catch (err) {
      const reason = err?.message ? `: ${err.message}` : "";
      return message.reply(`Failed to auto-discover endpoints${reason}.`);
    }
  }
};
