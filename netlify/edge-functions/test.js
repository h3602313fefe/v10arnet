const core = Netlify.env.get("K5L") || "";
const base = core.replace(/\/+$/, "");

const blockedHeaders = new Set();
"host|connection|keep-alive|proxy-authenticate|proxy-authorization|te|trailer|transfer-encoding|upgrade|forwarded|x-forwarded-host|x-forwarded-proto|x-forwarded-port".split("|").forEach(h => blockedHeaders.add(h));

export default async function entry(req) {
  if (!base) return new Response("Missing configuration", {status: 500});

  try {
    const url = new URL(req.url);
    const target = base + url.pathname + url.search;

    const headers = new Headers();
    let clientIp = null;

    for (const [key, value] of req.headers) {
      const lower = key.toLowerCase();
      if (blockedHeaders.has(lower) || lower.startsWith("x-nf-") || lower.startsWith("x-netlify-")) continue;
      if (lower === "x-real-ip") clientIp = value;
      else if (lower === "x-forwarded-for" && !clientIp) clientIp = value;
      else headers.set(key, value);
    }
    if (clientIp) headers.set("x-forwarded-for", clientIp);

    const opts = { method: req.method, headers, redirect: "manual" };
    if (req.method !== "GET" && req.method !== "HEAD") opts.body = req.body;

    const upstream = await fetch(target, opts);

    const outHeaders = new Headers();
    for (const [k, v] of upstream.headers) {
      if (k.toLowerCase() !== "transfer-encoding") outHeaders.set(k, v);
    }

    return new Response(upstream.body, { status: upstream.status, headers: outHeaders });
  } catch (e) {
    return new Response("Request failed", { status: 502 });
  }
}