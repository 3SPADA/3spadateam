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

async function all(db, sql, ...values) {
  const result = await db.prepare(sql).bind(...values).all();
  return result.results || [];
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
    const db = env.DB;
    if (!db) return json({ error: "Binding D1 DB belum dikonfigurasi" }, 500, origin);

    try {
      if (url.pathname === "/" || url.pathname === "/api/health") {
        await db.prepare("SELECT 1").first();
        return json({ status: "ok", service: "3spada-api", database: "connected" }, 200, origin);
      }

      if (request.method === "GET" && ["/api/site-content", "/api/content"].includes(url.pathname)) {
        const rows = await all(db, "SELECT key, value FROM site_content ORDER BY key");
        return json(Object.fromEntries(rows.map(row => [row.key, row.value])), 200, origin);
      }

      const publicQueries = {
        "/api/events": "SELECT id, event_date, name, location, tag FROM events ORDER BY event_date ASC",
        "/api/team-matches": "SELECT id, match_date, opponent, score, result FROM team_matches ORDER BY match_date DESC",
        "/api/matches": "SELECT id, match_date, opponent, score, result FROM team_matches ORDER BY match_date DESC",
        "/api/sponsors": "SELECT id, name, kind FROM sponsors ORDER BY id ASC",
        "/api/achievements": "SELECT id, title, description, year FROM achievements ORDER BY year DESC, id DESC",
        "/api/roster": "SELECT id, full_name, role, game_role, rank_tier AS rank, ign, photo_url FROM users WHERE role IN ('player','staff','admin') ORDER BY role DESC, full_name ASC",
        "/api/community-roster": "SELECT id, full_name, game_role, rank_tier AS rank, ign, photo_url FROM users WHERE role = 'community' ORDER BY full_name ASC"
      };
      if (request.method === "GET" && publicQueries[url.pathname]) {
        return json(await all(db, publicQueries[url.pathname]), 200, origin);
      }

      return json({ error: "Endpoint belum tersedia pada migrasi D1 tahap awal", path: url.pathname }, 404, origin);
    } catch (error) {
      console.error("3SPADA D1 API error:", error);
      return json({ error: "Terjadi kesalahan pada API" }, 500, origin);
    }
  }
};
