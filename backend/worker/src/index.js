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


async function buildPerformanceReport(db, userId) {
  const match = await db.prepare(`
    SELECT COUNT(*) AS total_matches,
      COALESCE(SUM(goals), 0) AS total_goals,
      COALESCE(SUM(assists), 0) AS total_assists,
      COALESCE(SUM(passes), 0) AS total_passes,
      COALESCE(AVG(rating), 0) AS avg_rating,
      COALESCE(SUM(CASE WHEN result = 'menang' THEN 1 ELSE 0 END), 0) AS wins,
      COALESCE(SUM(CASE WHEN result = 'kalah' THEN 1 ELSE 0 END), 0) AS losses
    FROM match_stats WHERE user_id = ?
  `).bind(userId).first();

  const attendance = await db.prepare(`
    SELECT COALESCE(SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END), 0) AS hadir,
      COALESCE(SUM(CASE WHEN status = 'izin' THEN 1 ELSE 0 END), 0) AS izin,
      COALESCE(SUM(CASE WHEN status = 'alpha' THEN 1 ELSE 0 END), 0) AS alpha,
      COUNT(*) AS total_sesi
    FROM attendance WHERE user_id = ?
  `).bind(userId).first();

  const attendanceRate = attendance.total_sesi > 0
    ? Math.round((attendance.hadir / attendance.total_sesi) * 1000) / 10
    : null;
  let overallScore = null;
  if (match.total_matches > 0 || attendanceRate !== null) {
    const ratingPart = match.total_matches > 0 ? match.avg_rating : 0;
    const attendancePart = attendanceRate !== null ? attendanceRate / 10 : 0;
    const ratingWeight = match.total_matches > 0 ? 0.7 : 0;
    const attendanceWeight = attendanceRate !== null ? (match.total_matches > 0 ? 0.3 : 1) : 0;
    overallScore = Math.round((ratingPart * ratingWeight + attendancePart * attendanceWeight) * 10) / 10;
  }
  return {
    total_matches: match.total_matches,
    wins: match.wins,
    losses: match.losses,
    total_goals: match.total_goals,
    total_assists: match.total_assists,
    total_passes: match.total_passes,
    avg_rating: Math.round(match.avg_rating * 10) / 10,
    attendance_hadir: attendance.hadir,
    attendance_izin: attendance.izin,
    attendance_alpha: attendance.alpha,
    attendance_total_sesi: attendance.total_sesi,
    attendance_rate: attendanceRate,
    overall_score: overallScore
  };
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


      if (request.method === "GET" && url.pathname === "/api/reports/top10") {
        const players = await all(db, "SELECT id, full_name, ign, game_role FROM users WHERE role IN ('player','community')");
        const report = await Promise.all(players.map(async player => ({
          ...player,
          ...(await buildPerformanceReport(db, player.id))
        })));
        report.sort((a, b) => (b.overall_score ?? -1) - (a.overall_score ?? -1));
        const top10 = report.slice(0, 10).map((r, i) => ({
          rank: i + 1,
          full_name: r.full_name,
          ign: r.ign,
          game_role: r.game_role,
          overall_score: r.overall_score,
          avg_rating: r.total_matches > 0 ? r.avg_rating : null,
          total_matches: r.total_matches
        }));
        return json(top10, 200, origin);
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
