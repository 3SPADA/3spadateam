import pg from "pg";

const { Client } = pg;
const json = (data, status = 200, origin = "*") =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "access-control-allow-headers": "Content-Type, Authorization",
      "vary": "Origin"
    }
  });

function allowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.CORS_ORIGIN || "").split(",").map(x => x.trim()).filter(Boolean);
  return !origin || allowed.includes(origin) ? (origin || "*") : null;
}

async function query(env, text, values = []) {
  if (!env.HYPERDRIVE?.connectionString) throw new Error("HYPERDRIVE binding belum dikonfigurasi");
  const client = new Client({
    connectionString: env.HYPERDRIVE.connectionString,
    ssl: { rejectUnauthorized: false }
  });
  await client.connect();
  try {
    return await client.query(text, values);
  } finally {
    await client.end();
  }
}

export default {
  async fetch(request, env) {
    const origin = allowedOrigin(request, env);
    if (!origin) return json({ error: "Origin tidak diizinkan" }, 403);
    if (request.method === "OPTIONS") return new Response(null, {
      status: 204,
      headers: {
        "access-control-allow-origin": origin,
        "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
        "access-control-allow-headers": "Content-Type, Authorization",
        "access-control-max-age": "86400",
        "vary": "Origin"
      }
    });

    const url = new URL(request.url);
    try {
      if (url.pathname === "/" || url.pathname === "/api/health") {
        return json({ status: "ok", service: "3spada-api", database: "configured" }, 200, origin);
      }

      if (request.method === "GET" && url.pathname === "/api/site-content") {
        const result = await query(env, "SELECT key, value FROM public.site_content ORDER BY key");
        return json(Object.fromEntries(result.rows.map(row => [row.key, row.value])), 200, origin);
      }

      const publicTables = {
        "/api/events": "SELECT id, event_date, name, location, tag FROM public.events ORDER BY event_date",
        "/api/team-matches": "SELECT id, match_date, opponent, score, result FROM public.team_matches ORDER BY match_date DESC",
        "/api/sponsors": "SELECT id, name, kind FROM public.sponsors ORDER BY name",
        "/api/achievements": "SELECT id, title, description, year FROM public.achievements ORDER BY year DESC, id DESC",
        "/api/roster": "SELECT id, full_name, role, game_role, rank_tier AS rank, ign, photo_url FROM public.users WHERE role IN ('player','staff','admin') ORDER BY role DESC, full_name ASC",
        "/api/community-roster": "SELECT id, full_name, game_role, rank_tier AS rank, ign, photo_url FROM public.users WHERE role = 'community' ORDER BY full_name ASC"
      };
      if (request.method === "GET" && publicTables[url.pathname]) {
        const result = await query(env, publicTables[url.pathname]);
        return json(result.rows, 200, origin);
      }

      return json({ error: "Endpoint tidak ditemukan", path: url.pathname }, 404, origin);
    } catch (error) {
      console.error("3SPADA API error:", error);
      return json({ error: "Terjadi kesalahan pada API" }, 500, origin);
    }
  }
};
