import bcrypt from "bcryptjs";
import decodeJpeg, { init as initJpegDecode } from "@jsquash/jpeg/decode";
import JPEG_DEC_WASM from "../node_modules/@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm";
import decodePng, { init as initPngDecode } from "@jsquash/png/decode";
import PNG_DEC_WASM from "../node_modules/@jsquash/png/codec/pkg/squoosh_png_bg.wasm";
import decodeWebp, { init as initWebpDecode } from "@jsquash/webp/decode";
import WEBP_DEC_WASM from "../node_modules/@jsquash/webp/codec/dec/webp_dec.wasm";


const encoder = new TextEncoder();
const decoder = new TextDecoder();
const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g, "").replace(/\+/g, "-").replace(/\//g, "_");
const fromB64url = (value) => Uint8Array.from(atob(value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4)), c => c.charCodeAt(0));
async function signToken(payload, secret) {
  const header = b64url(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT" })));
  const body = b64url(encoder.encode(JSON.stringify(payload)));
  const data = header + "." + body;
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(data));
  return data + "." + b64url(signature);
}
async function verifyToken(token, secret) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Token tidak valid");
  const header = JSON.parse(decoder.decode(fromB64url(parts[0])));
  if (header.alg !== "HS256") throw new Error("Algoritma token tidak valid");
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("HMAC", key, fromB64url(parts[2]), encoder.encode(parts[0] + "." + parts[1]));
  if (!valid) throw new Error("Tanda tangan token tidak valid");
  const payload = JSON.parse(decoder.decode(fromB64url(parts[1])));
  if (!payload.exp || payload.exp <= Math.floor(Date.now() / 1000)) throw new Error("Token kedaluwarsa");
  return payload;
}
async function getAuthUser(request, env) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Bearer ") || !env.JWT_SECRET) return null;
  try {
    const payload = await verifyToken(header.slice(7), env.JWT_SECRET);
    const user = await env.DB.prepare("SELECT id, username, CASE WHEN is_journalist = 1 THEN 'journalist' ELSE role END AS role, is_journalist, staff_level, token_version, division_id FROM users WHERE id = ?").bind(payload.id).first();
    if (!user || Number(user.token_version || 0) !== Number(payload.ver || 0)) return null;
    return user;
  } catch { return null; }
}
const VALID_GAME_ROLES = ["GK", "CB", "WF", "ST"];
const VALID_RANKS = ["PRO", "WORLD CLASS"];
async function applyAuthRateLimit(request, env) {
  // Fail closed: auth endpoints must never silently run without the configured limiter.
  if (!env.AUTH_LIMIT || typeof env.AUTH_LIMIT.limit !== "function") return null;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const result = await env.AUTH_LIMIT.limit({ key: ip });
  return Boolean(result && result.success);
}

async function applyApiRateLimit(request, env) {
  // Protect API routes from abusive request volume; fail closed if binding is absent.
  if (!env.API_LIMIT || typeof env.API_LIMIT.limit !== "function") return null;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const result = await env.API_LIMIT.limit({ key: ip });
  return Boolean(result && result.success);
}

async function applyPromoteRateLimit(request, env) {
  if (!env.PROMOTE_LIMIT || typeof env.PROMOTE_LIMIT.limit !== "function") return null;
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const result = await env.PROMOTE_LIMIT.limit({ key: ip });
  return Boolean(result && result.success);
}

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

function normalizeChallongeUrl(value, { allowLegacyHttp = false } = {}) {
  try {
    const parsed = new URL(String(value || "").trim());
    const secureProtocol = parsed.protocol === "https:" || (allowLegacyHttp && parsed.protocol === "http:");
    if (!secureProtocol || !/(^|\.)challonge\.com$/i.test(parsed.hostname) ||
        parsed.username || parsed.password || !parsed.pathname.split("/").filter(Boolean).length) {
      return "";
    }
    const slug = parsed.pathname.split("/").filter(Boolean).pop();
    if (!slug || slug.toLowerCase() === "id") return "";
    // Strip query strings and fragments so credentials cannot leak to public clients.
    parsed.protocol = "https:";
    parsed.search = "";
    parsed.hash = "";
    return parsed.toString();
  } catch {
    return "";
  }
}

async function readLimitedBody(request, maxBytes) {
  const declaredLength = request.headers.get("Content-Length");
  if (declaredLength !== null) {
    const length = Number(declaredLength);
    if (!Number.isSafeInteger(length) || length < 0 || length > maxBytes) return null;
  }
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}


let jpegDecoderInit, pngDecoderInit, webpDecoderInit;

function readImageDimensions(bytes, mime) {
  const u32be = (i) => (((bytes[i] * 0x1000000) + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3]) >>> 0);
  const u24le = (i) => bytes[i] + (bytes[i + 1] << 8) + (bytes[i + 2] << 16);
  if (mime === "image/png") {
    if (bytes.length < 24 || ![0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>bytes[i]===v) ||
        u32be(8) !== 13 || String.fromCharCode(...bytes.slice(12,16)) !== "IHDR") return null;
    return { width: u32be(16), height: u32be(20) };
  }
  if (mime === "image/jpeg") {
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let i = 2;
    while (i + 3 < bytes.length) {
      if (bytes[i] !== 0xff) return null;
      while (i < bytes.length && bytes[i] === 0xff) i++;
      if (i >= bytes.length) return null;
      const marker = bytes[i++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (i + 2 > bytes.length) return null;
      const segmentLength = (bytes[i] << 8) | bytes[i + 1];
      if (segmentLength < 2 || i + segmentLength > bytes.length) return null;
      const isStartOfFrame = [0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker);
      if (isStartOfFrame) {
        if (segmentLength < 7) return null;
        return { height: (bytes[i + 3] << 8) | bytes[i + 4], width: (bytes[i + 5] << 8) | bytes[i + 6] };
      }
      i += segmentLength;
    }
    return null;
  }
  if (mime === "image/webp") {
    if (bytes.length < 20 || String.fromCharCode(...bytes.slice(0,4)) !== "RIFF" ||
        String.fromCharCode(...bytes.slice(8,12)) !== "WEBP") return null;
    let i = 12;
    while (i + 8 <= bytes.length) {
      const type = String.fromCharCode(...bytes.slice(i,i+4));
      const size = (bytes[i+4] | (bytes[i+5] << 8) | (bytes[i+6] << 16) | (bytes[i+7] << 24)) >>> 0;
      const data = i + 8;
      if (size > bytes.length - data) return null;
      if (type === "VP8X" && size >= 10) {
        return { width: 1 + u24le(data + 4), height: 1 + u24le(data + 7) };
      }
      if (type === "VP8L" && size >= 5 && bytes[data] === 0x2f) {
        return {
          width: 1 + bytes[data + 1] + ((bytes[data + 2] & 0x3f) << 8),
          height: 1 + ((bytes[data + 2] >> 6) | (bytes[data + 3] << 2) | ((bytes[data + 4] & 0x0f) << 10))
        };
      }
      if (type === "VP8 " && size >= 10 && bytes[data+3] === 0x9d && bytes[data+4] === 0x01 && bytes[data+5] === 0x2a) {
        return {
          width: ((bytes[data+7] & 0x3f) << 8) | bytes[data+6],
          height: ((bytes[data+9] & 0x3f) << 8) | bytes[data+8]
        };
      }
      i = data + size + (size & 1);
    }
  }
  return null;
}

async function validateImageBytes(bytes, mime) {
  const dimensions = readImageDimensions(bytes, mime);
  if (!dimensions || !Number.isSafeInteger(dimensions.width) || !Number.isSafeInteger(dimensions.height) ||
      dimensions.width < 1 || dimensions.height < 1 || dimensions.width > 4096 ||
      dimensions.height > 4096 || dimensions.width * dimensions.height > 8000000) {
    return { valid: false, reason: "invalid_dimensions" };
  }
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  try {
    let decoded;
    if (mime === "image/jpeg") {
      jpegDecoderInit ||= initJpegDecode(JPEG_DEC_WASM);
      await jpegDecoderInit;
      decoded = await decodeJpeg(buffer);
    } else if (mime === "image/png") {
      pngDecoderInit ||= initPngDecode(PNG_DEC_WASM);
      await pngDecoderInit;
      decoded = await decodePng(buffer);
    } else if (mime === "image/webp") {
      webpDecoderInit ||= initWebpDecode(WEBP_DEC_WASM);
      await webpDecoderInit;
      decoded = await decodeWebp(buffer);
    } else {
      return { valid: false, reason: "unsupported_format" };
    }
    if (!decoded || decoded.width !== dimensions.width || decoded.height !== dimensions.height ||
        !decoded.data || decoded.data.length < dimensions.width * dimensions.height * 3) {
      return { valid: false, reason: "decode_mismatch" };
    }
    return { valid: true, width: decoded.width, height: decoded.height };
  } catch (error) {
    console.warn("Image validation decode rejected:", mime, String(error?.message || error).slice(0,160));
    return { valid: false, reason: "decode_failed" };
  }
}

async function all(db, sql, ...values) {
  const result = await db.prepare(sql).bind(...values).all();
  return result.results || [];
}


function calculateMatchRating({ role, goals = 0, assists = 0, passes = 0, defense = 0, result }) {
  const weights = {
    GK: { goal: 1.0, defense: 0.25, defenseMax: 2.5 },
    CB: { goal: 1.0, defense: 0.2, defenseMax: 2.0 },
    WF: { goal: 0.8, defense: 0.15, defenseMax: 1.0 },
    ST: { goal: 0.8, defense: 0.15, defenseMax: 1.0 }
  }[role] || { goal: 0.8, defense: 0.15, defenseMax: 1.0 };

  const score = 5.5
    + goals * weights.goal
    + assists * 0.5
    + Math.min(passes * 0.05, 1.0)
    + Math.min(defense * weights.defense, weights.defenseMax)
    + (result === "menang" ? 0.3 : result === "kalah" ? -0.3 : 0);

  return Math.round(Math.min(10, Math.max(1, score)) * 10) / 10;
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


async function buildPerformanceReports(db) {
  const rows = await all(db, [
    "SELECT u.id, u.full_name, u.ign, u.game_role,",
    "COALESCE(m.total_matches, 0) AS total_matches, COALESCE(m.total_goals, 0) AS total_goals,",
    "COALESCE(m.total_assists, 0) AS total_assists, COALESCE(m.total_passes, 0) AS total_passes,",
    "COALESCE(m.avg_rating, 0) AS avg_rating, COALESCE(m.wins, 0) AS wins, COALESCE(m.losses, 0) AS losses,",
    "COALESCE(a.hadir, 0) AS attendance_hadir, COALESCE(a.izin, 0) AS attendance_izin,",
    "COALESCE(a.alpha, 0) AS attendance_alpha, COALESCE(a.total_sesi, 0) AS attendance_total_sesi",
    "FROM users u",
    "LEFT JOIN (SELECT user_id, COUNT(*) AS total_matches, SUM(goals) AS total_goals,",
    "SUM(assists) AS total_assists, SUM(passes) AS total_passes, AVG(rating) AS avg_rating,",
    "SUM(CASE WHEN result = 'menang' THEN 1 ELSE 0 END) AS wins,",
    "SUM(CASE WHEN result = 'kalah' THEN 1 ELSE 0 END) AS losses",
    "FROM match_stats GROUP BY user_id) m ON m.user_id = u.id",
    "LEFT JOIN (SELECT user_id, SUM(CASE WHEN status = 'hadir' THEN 1 ELSE 0 END) AS hadir,",
    "SUM(CASE WHEN status = 'izin' THEN 1 ELSE 0 END) AS izin,",
    "SUM(CASE WHEN status = 'alpha' THEN 1 ELSE 0 END) AS alpha, COUNT(*) AS total_sesi",
    "FROM attendance GROUP BY user_id) a ON a.user_id = u.id",
    "WHERE u.role IN ('player', 'community') AND u.is_journalist=0 ORDER BY u.full_name ASC"
  ].join(" "));

  return rows.map(row => {
    const totalMatches = Number(row.total_matches || 0);
    const avgRating = Number(row.avg_rating || 0);
    const hadir = Number(row.attendance_hadir || 0);
    const izin = Number(row.attendance_izin || 0);
    const alpha = Number(row.attendance_alpha || 0);
    const totalSesi = Number(row.attendance_total_sesi || 0);
    const attendanceRate = totalSesi > 0
      ? Math.round((hadir / totalSesi) * 1000) / 10
      : null;
    let overallScore = null;
    if (totalMatches > 0 || attendanceRate !== null) {
      const ratingPart = totalMatches > 0 ? avgRating : 0;
      const attendancePart = attendanceRate !== null ? attendanceRate / 10 : 0;
      const ratingWeight = totalMatches > 0 ? 0.7 : 0;
      const attendanceWeight = attendanceRate !== null ? (totalMatches > 0 ? 0.3 : 1) : 0;
      overallScore = Math.round((ratingPart * ratingWeight + attendancePart * attendanceWeight) * 10) / 10;
    }
    return {
      id: row.id, full_name: row.full_name, ign: row.ign, game_role: row.game_role,
      total_matches: totalMatches, wins: Number(row.wins || 0), losses: Number(row.losses || 0),
      total_goals: Number(row.total_goals || 0), total_assists: Number(row.total_assists || 0),
      total_passes: Number(row.total_passes || 0), avg_rating: Math.round(avgRating * 10) / 10,
      attendance_hadir: hadir, attendance_izin: izin, attendance_alpha: alpha,
      attendance_total_sesi: totalSesi, attendance_rate: attendanceRate, overall_score: overallScore
    };
  });
}

const AUTO_ATTENDANCE_START_DATE = "2026-12-27";
const ATTENDANCE_TIME_ZONE = "Asia/Pontianak";

function dateInTimeZone(date, timeZone = ATTENDANCE_TIME_ZONE) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(part => part.type !== "literal").map(part => [part.type, part.value]));
  return values.year + "-" + values.month + "-" + values.day;
}

function shiftIsoDate(value, offset) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offset)).toISOString().slice(0, 10);
}

async function closeAttendanceThroughDate(env, scheduledTime) {
  const db = env.DB;
  const localToday = dateInTimeZone(new Date(scheduledTime || Date.now()));
  const lastSessionDate = shiftIsoDate(localToday, -1);
  const lastClosed = await db.prepare(
    "SELECT MAX(session_date) AS session_date FROM attendance_session_closures"
  ).first();

  let currentDate = lastClosed?.session_date
    ? shiftIsoDate(lastClosed.session_date, 1)
    : AUTO_ATTENDANCE_START_DATE;
  let processed = 0, alphaInserted = 0, holidaysSkipped = 0;
  const maxDaysPerRun = 31;

  while (currentDate <= lastSessionDate && processed < maxDaysPerRun) {
    const holiday = await db.prepare(
      "SELECT holiday_name FROM attendance_national_holidays WHERE holiday_date = ?"
    ).bind(currentDate).first();

    if (holiday) {
      await db.prepare(
        "INSERT INTO attendance_session_closures (session_date, result) VALUES (?, 'holiday') ON CONFLICT(session_date) DO NOTHING"
      ).bind(currentDate).run();
      holidaysSkipped++;
    } else {
      const inserted = await db.prepare(`
        INSERT INTO attendance (user_id, session_date, status, note)
        SELECT u.id, ?, 'alpha', 'Otomatis: tidak ada HADIR atau IZIN sampai sesi ditutup.'
        FROM users u
        WHERE u.role IN ('player','community') AND u.is_journalist=0
          AND date(u.created_at) <= ?
          AND NOT EXISTS (
            SELECT 1 FROM attendance a
            WHERE a.user_id = u.id AND a.session_date = ?
          )
        ON CONFLICT(user_id, session_date) DO NOTHING
      `).bind(currentDate, currentDate, currentDate).run();
      alphaInserted += Number(inserted.meta?.changes || 0);
      await db.prepare(
        "INSERT INTO attendance_session_closures (session_date, result) VALUES (?, 'closed') ON CONFLICT(session_date) DO NOTHING"
      ).bind(currentDate).run();
    }
    processed++;
    currentDate = shiftIsoDate(currentDate, 1);
  }

  return {
    closed_through: processed ? shiftIsoDate(currentDate, -1) : (lastClosed?.session_date || null),
    days_processed: processed,
    alpha_inserted: alphaInserted,
    national_holidays_skipped: holidaysSkipped,
    pending_backlog: currentDate <= lastSessionDate
  };
}

async function deliverWhatsappOutbox(env, scheduledTime) {
  const apiVersion = String(env.WHATSAPP_API_VERSION || "v27.0");
  if (!/^v\d+\.\d+$/.test(apiVersion) || !env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    return { queued: 0, sent: 0, skipped: "provider_not_configured" };
  }
  const db = env.DB;
  await db.prepare(`UPDATE whatsapp_message_outbox
    SET status='cancelled', updated_at=CURRENT_TIMESTAMP
    WHERE status IN ('pending','failed')
      AND (
        EXISTS (SELECT 1 FROM whatsapp_contacts c WHERE c.user_id=whatsapp_message_outbox.user_id
          AND (c.verified_at IS NULL OR c.opted_in_at IS NULL OR (c.opted_out_at IS NOT NULL AND c.opted_out_at>=c.opted_in_at)))
        OR EXISTS (SELECT 1 FROM training_schedules s WHERE s.id=whatsapp_message_outbox.schedule_id AND s.status<>'scheduled')
      )`).run();
  const now = new Date(scheduledTime || Date.now()).toISOString();
  const rows = await all(db, `
    SELECT o.id, o.user_id, o.schedule_id, o.template_name, o.language_code,
      o.template_parameters, o.attempts, c.phone_e164
    FROM whatsapp_message_outbox o
    JOIN whatsapp_contacts c ON c.user_id=o.user_id
    JOIN training_schedules s ON s.id=o.schedule_id
    WHERE o.status='pending' AND o.next_attempt_at<=?
      AND c.verified_at IS NOT NULL AND c.opted_in_at IS NOT NULL
      AND (c.opted_out_at IS NULL OR c.opted_out_at<c.opted_in_at)
      AND s.status='scheduled'
    ORDER BY o.next_attempt_at ASC, o.id ASC
    LIMIT 20
  `, now);
  let sent = 0;
  for (const row of rows) {
    const claim = await db.prepare("UPDATE whatsapp_message_outbox SET status='sending', attempts=attempts+1, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='pending'")
      .bind(row.id).run();
    if (!claim.meta?.changes) continue;
    try {
      const params = JSON.parse(row.template_parameters || "[]");
      if (!Array.isArray(params) || params.length > 5) throw new Error("invalid_template_parameters");
      const response = await fetch("https://graph.facebook.com/" + apiVersion + "/" + encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID) + "/messages", {
        method: "POST",
        headers: { "Authorization": "Bearer " + env.WHATSAPP_ACCESS_TOKEN, "Content-Type": "application/json" },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: String(row.phone_e164).replace(/^\+/, ""),
          type: "template",
          template: {
            name: row.template_name,
            language: { code: row.language_code || "id" },
            components: [{ type: "body", parameters: params.map(value => ({ type: "text", text: String(value).slice(0, 500) })) }]
          }
        })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.messages?.[0]?.id) {
        const errorCode = Number(data?.error?.code || response.status);
        const attempts = Number(row.attempts || 0) + 1;
        const retry = attempts >= 5 ? null : new Date(Date.now() + Math.min(60, 2 ** attempts) * 60000).toISOString();
        await db.prepare("UPDATE whatsapp_message_outbox SET status=?, next_attempt_at=COALESCE(?, next_attempt_at), last_error_code=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='sending'")
          .bind(retry ? "pending" : "failed", retry, String(errorCode), row.id).run();
        continue;
      }
      await db.prepare("UPDATE whatsapp_message_outbox SET status='sent', provider_message_id=?, sent_at=CURRENT_TIMESTAMP, last_error_code=NULL, updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='sending'")
        .bind(String(data.messages[0].id), row.id).run();
      sent++;
    } catch (error) {
      const attempts = Number(row.attempts || 0) + 1;
      const retry = attempts >= 5 ? null : new Date(Date.now() + Math.min(60, 2 ** attempts) * 60000).toISOString();
      await db.prepare("UPDATE whatsapp_message_outbox SET status=?, next_attempt_at=COALESCE(?, next_attempt_at), last_error_code='delivery_exception', updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='sending'")
        .bind(retry ? "pending" : "failed", retry, row.id).run();
      console.error("WhatsApp reminder delivery failed:", String(error?.message || error).slice(0, 120));
    }
  }
  return { queued: rows.length, sent };
}

async function processTrainingReminders(env, scheduledTime) {
  const db = env.DB;
  const now = new Date(scheduledTime || Date.now()).toISOString();
  const dueJobs = await all(db, `
    SELECT j.id, j.schedule_id, j.user_id, j.reminder_offset_minutes,
      s.title, s.scheduled_at_utc, s.timezone
    FROM training_reminder_jobs j
    JOIN training_schedules s ON s.id = j.schedule_id
    WHERE j.status = 'pending' AND j.due_at_utc <= ? AND s.status = 'scheduled'
    ORDER BY j.due_at_utc ASC, j.id ASC
    LIMIT 100
  `, now);
  let processed = 0;
  for (const job of dueJobs) {
    const prefs = await db.prepare("SELECT enabled, remind_1440, remind_60, remind_15, remind_0 FROM training_reminder_preferences WHERE user_id=?").bind(job.user_id).first();
    const prefKey = ({ 1440: "remind_1440", 60: "remind_60", 15: "remind_15", 0: "remind_0" })[Number(job.reminder_offset_minutes)];
    const enabled = (!prefs || Number(prefs.enabled) === 1) && (!prefs || Number(prefs[prefKey]) === 1);
    const statements = [];
    if (enabled) {
      const when = new Date(job.scheduled_at_utc);
      const formatted = new Intl.DateTimeFormat("id-ID", {
        timeZone: job.timezone || "Asia/Jakarta",
        dateStyle: "full", timeStyle: "short"
      }).format(when);
      const lead = Number(job.reminder_offset_minutes) === 0 ? "dimulai sekarang" :
        Number(job.reminder_offset_minutes) === 1440 ? "dalam 24 jam" :
        "dalam " + Number(job.reminder_offset_minutes) + " menit";
      statements.push(db.prepare(`
        INSERT OR IGNORE INTO notifications
          (user_id, notification_type, title, message, action_url, dedupe_key)
        VALUES (?, 'training_reminder', ?, ?, ?, ?)
      `).bind(
        job.user_id,
        "Pengingat latihan",
        "Jadwal " + job.title + " " + lead + " (" + formatted + ").",
        "/dashboard/#training",
        "training:" + job.schedule_id + ":" + job.reminder_offset_minutes + ":inapp"
      ));
      // Queue WhatsApp only for verified, explicitly opted-in numbers and when a
      // reviewed template name is configured. The provider sender is a separate step.
      if (env.WHATSAPP_TRAINING_TEMPLATE) {
        statements.push(db.prepare(`
          INSERT OR IGNORE INTO whatsapp_message_outbox
            (user_id, schedule_id, template_name, language_code, template_parameters, dedupe_key)
          SELECT c.user_id, ?, ?, ?,
            ?, ?
          FROM whatsapp_contacts c
          WHERE c.user_id = ?
            AND c.verified_at IS NOT NULL
            AND c.opted_in_at IS NOT NULL
            AND (c.opted_out_at IS NULL OR c.opted_out_at < c.opted_in_at)
        `).bind(
          job.schedule_id,
          env.WHATSAPP_TRAINING_TEMPLATE,
          env.WHATSAPP_TRAINING_TEMPLATE_LANGUAGE || "id",
          JSON.stringify([job.title, formatted]),
          "training:" + job.schedule_id + ":" + job.reminder_offset_minutes + ":whatsapp",
          job.user_id
        ));
      }
    }
    statements.push(db.prepare("UPDATE training_reminder_jobs SET status=?, sent_at=? WHERE id=? AND status='pending'")
      .bind(enabled ? "sent" : "cancelled", now, job.id));
    await db.batch(statements);
    processed++;
  }
  const whatsapp = await deliverWhatsappOutbox(env, scheduledTime);
  return { due: dueJobs.length, processed, whatsapp };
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
    // Health check is exempt; all other /api routes use the shared IP limiter.
    if (url.pathname.startsWith("/api/") && url.pathname !== "/api/health") {
      const apiLimitAllowed = await applyApiRateLimit(request, env);
      if (apiLimitAllowed === null) return json({ error: "Rate limiter API_LIMIT belum dikonfigurasi." }, 503, origin);
      if (!apiLimitAllowed) return json({ error: "Terlalu banyak request. Coba lagi nanti." }, 429, origin);
    }
    const db = env.DB;
    if (!db) return json({ error: "Binding D1 DB belum dikonfigurasi" }, 500, origin);

    // Shared request-body parser must be initialized before any API route uses it.
    const writeAudit = async ({ actor = null, action, entity = null, entityId = null, summary, status = "success", details = null }) => {
      try {
        await db.prepare("INSERT INTO audit_logs (actor_id, actor_label, action, entity, entity_id, summary, status, details, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(actor?.id ?? null, actor?.username || actor?.full_name || null, action, entity, entityId == null ? null : String(entityId), String(summary || "").slice(0, 240), status, details == null ? null : JSON.stringify(details).slice(0, 2000), (request.headers.get("User-Agent") || "").slice(0, 300) || null).run();
      } catch (error) { console.error("Audit log write failed:", error); }
    };
    const readBody = async () => {
      try { return { body: await request.json() }; }
      catch { return { error: json({ error: "Format JSON tidak valid" }, 400, origin) }; }
    };

    try {
      if (url.pathname === "/" || url.pathname === "/api/health") {
        await db.prepare("SELECT 1").first();
        return json({ status: "ok", service: "3spada-api", database: "connected" }, 200, origin);
      }



      // Dashboard: pengumuman, absensi, statistik, dan laporan pribadi
      if (url.pathname === "/api/announcements" && request.method === "GET") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Belum login" }, 401, origin);
        const rows = await all(db, "SELECT a.id, a.title, a.message, a.pinned, a.created_at, u.full_name AS created_by_name FROM announcements a LEFT JOIN users u ON u.id = a.created_by ORDER BY a.pinned DESC, a.created_at DESC");
        return json(rows, 200, origin);
      }
      // Staff/admin management: match statistics and announcements.
      const requireStaff = async () => {
        const actor = await getAuthUser(request, env);
        if (!actor) return { error: json({ error: "Belum login" }, 401, origin) };
        if (actor.role !== "staff" && actor.role !== "admin") return { error: json({ error: "Akses khusus staff/admin" }, 403, origin) };
        return { actor };
      };
      // Manager is a staff account with staff_level='manager'; only admin can assign this level.
      const requireManager = async () => {
        const actor = await getAuthUser(request, env);
        if (!actor) return { error: json({ error: "Belum login" }, 401, origin) };
        if (actor.role !== "admin" && !(actor.role === "staff" && actor.staff_level === "manager")) {
          return { error: json({ error: "Akses khusus manager/admin" }, 403, origin) };
        }
        return { actor };
      };
      const readStaffBody = async () => {
        try { return { body: await request.json() }; }
        catch { return { error: json({ error: "Format JSON tidak valid" }, 400, origin) }; }
      };
      const statsMatch = url.pathname.match(/^\/api\/stats(?:\/(all|\d+))?$/);
      if (statsMatch) {
        const auth = await requireStaff();
        if (auth.error) return auth.error;
        const target = statsMatch[1] || null;
        if (request.method === "GET" && target === "all") {
          const managerAuth = await requireManager();
          if (managerAuth.error) return managerAuth.error;
          return json(await all(db, "SELECT m.id, m.user_id, m.match_date, m.opponent, m.result, m.goals, m.assists, m.passes, m.defense, m.rating, u.full_name FROM match_stats m JOIN users u ON u.id = m.user_id WHERE u.role IN ('player','community') AND u.is_journalist=0 ORDER BY m.match_date DESC, m.id DESC LIMIT 500"), 200, origin);
        }
        if (request.method === "POST" && !target) {
          const parsed = await readStaffBody(); if (parsed.error) return parsed.error;
          const b = parsed.body, userId = Number(b.user_id);
          if (!Number.isInteger(userId) || userId <= 0 || !validDate(b.match_date) ||
              !String(b.opponent || "").trim() || String(b.opponent).trim().length > 150 ||
              !["menang","kalah"].includes(b.result) ||
              !["goals","assists","passes"].every(k => Number.isInteger(Number(b[k])) && Number(b[k]) >= 0 && Number(b[k]) <= 9999)) {
            return json({ error: "Data statistik tidak valid" }, 400, origin);
          }
          const defense = Number(b.defense);
          if (!Number.isInteger(defense) || defense < 0 || defense > 9999) return json({ error: "Jumlah aksi defense tidak valid" }, 400, origin);
          const targetUser = await db.prepare("SELECT id, game_role, division_id FROM users WHERE id = ? AND role IN ('player','community') AND is_journalist=0").bind(userId).first();
          if (!targetUser) return json({ error: "Player/anggota komunitas tidak ditemukan" }, 404, origin);
          if (auth.actor.role === "staff" && auth.actor.staff_level !== "manager" &&
              (auth.actor.division_id == null || Number(targetUser.division_id) !== Number(auth.actor.division_id))) {
            return json({ error: "Staff hanya dapat mengelola statistik anggota dari divisi yang ditugaskan" }, 403, origin);
          }
          const rating = calculateMatchRating({ role: targetUser.game_role, goals: Number(b.goals), assists: Number(b.assists), passes: Number(b.passes), defense, result: b.result });
          const result = await db.prepare("INSERT INTO match_stats (user_id, match_date, opponent, result, goals, assists, passes, defense, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .bind(userId, b.match_date, String(b.opponent).trim(), b.result, Number(b.goals), Number(b.assists), Number(b.passes), defense, rating).run();
          await writeAudit({ actor: auth.actor, action: "match_stat_create", entity: "match_stat", entityId: result.meta.last_row_id, summary: "Statistik pertandingan ditambahkan", details: { user_id: userId, match_date: b.match_date, result: b.result } });
          return json({ id: result.meta.last_row_id, rating, message: "Statistik tersimpan" }, 201, origin);
        }
        const statId = target && /^\d+$/.test(target) ? Number(target) : null;
        if (statId && request.method === "PUT") {
          const managerAuth = await requireManager();
          if (managerAuth.error) return managerAuth.error;
          const parsed = await readStaffBody(); if (parsed.error) return parsed.error;
          const b = parsed.body, userId = Number(b.user_id);
          if (!Number.isInteger(userId) || userId <= 0 || !validDate(b.match_date) ||
              !String(b.opponent || "").trim() || String(b.opponent).trim().length > 150 ||
              !["menang","kalah"].includes(b.result) ||
              !["goals","assists","passes"].every(k => Number.isInteger(Number(b[k])) && Number(b[k]) >= 0 && Number(b[k]) <= 9999)) {
            return json({ error: "Data statistik tidak valid" }, 400, origin);
          }
          const defense = Number(b.defense);
          if (!Number.isInteger(defense) || defense < 0 || defense > 9999) return json({ error: "Jumlah aksi defense tidak valid" }, 400, origin);
          const targetUser = await db.prepare("SELECT id, game_role FROM users WHERE id = ? AND role IN ('player','community') AND is_journalist=0").bind(userId).first();
          if (!targetUser) return json({ error: "Player/anggota komunitas tidak ditemukan" }, 404, origin);
          const rating = calculateMatchRating({ role: targetUser.game_role, goals: Number(b.goals), assists: Number(b.assists), passes: Number(b.passes), defense, result: b.result });
          const result = await db.prepare("UPDATE match_stats SET user_id = ?, match_date = ?, opponent = ?, result = ?, goals = ?, assists = ?, passes = ?, defense = ?, rating = ? WHERE id = ?")
            .bind(userId, b.match_date, String(b.opponent).trim(), b.result, Number(b.goals), Number(b.assists), Number(b.passes), defense, rating, statId).run();
          if (!result.meta.changes) return json({ error: "Statistik tidak ditemukan" }, 404, origin);
          await writeAudit({ actor: managerAuth.actor, action: "match_stat_update", entity: "match_stat", entityId: statId, summary: "Statistik pertandingan diperbarui", details: { user_id: userId, match_date: b.match_date, result: b.result } });
          return json({ rating, message: "Statistik diperbarui" }, 200, origin);
        }
        if (statId && request.method === "DELETE") {
          const adminActor = await getAuthUser(request, env);
          if (!adminActor) return json({ error: "Belum login" }, 401, origin);
          if (adminActor.role !== "admin") return json({ error: "Akses khusus admin" }, 403, origin);
          const result = await db.prepare("DELETE FROM match_stats WHERE id = ?").bind(statId).run();
          if (!result.meta.changes) return json({ error: "Statistik tidak ditemukan" }, 404, origin);
          await writeAudit({ actor: adminActor, action: "match_stat_delete", entity: "match_stat", entityId: statId, summary: "Statistik pertandingan dihapus" });
          return json({ message: "Statistik dihapus" }, 200, origin);
        }
        return json({ error: "Rute statistik tidak ditemukan" }, 404, origin);
      }

      const announcementMatch = url.pathname.match(/^\/api\/announcements(?:\/(\d+))?$/);
      if (announcementMatch && ["POST","PUT","DELETE"].includes(request.method)) {
        const auth = await requireManager();
        if (auth.error) return auth.error;
        const id = announcementMatch[1] ? Number(announcementMatch[1]) : null;
        if ((request.method === "POST" && id) || (request.method !== "POST" && !id)) return json({ error: "Rute pengumuman tidak valid" }, 400, origin);
        if (request.method === "DELETE") {
          const result = await db.prepare("DELETE FROM announcements WHERE id = ?").bind(id).run();
          if (!result.meta.changes) return json({ error: "Pengumuman tidak ditemukan" }, 404, origin);
          await writeAudit({ actor: auth.actor, action: "announcement_delete", entity: "announcement", entityId: id, summary: "Pengumuman dihapus" });
          return json({ message: "Pengumuman dihapus" }, 200, origin);
        }
        const parsed = await readStaffBody(); if (parsed.error) return parsed.error;
        const b = parsed.body;
        const title = String(b.title || "").trim(), message = String(b.message || "").trim();
        const pinned = b.pinned === true || b.pinned === 1 ? 1 : 0;
        if (!title || title.length > 180 || !message || message.length > 5000) return json({ error: "Judul/pesan pengumuman tidak valid" }, 400, origin);
        if (request.method === "POST") {
          const result = await db.prepare("INSERT INTO announcements (title, message, pinned, created_by) VALUES (?, ?, ?, ?)")
            .bind(title, message, pinned, auth.actor.id).run();
          await writeAudit({ actor: auth.actor, action: "announcement_create", entity: "announcement", entityId: result.meta.last_row_id, summary: "Pengumuman diterbitkan", details: { title, pinned: Boolean(pinned) } });
          return json({ id: result.meta.last_row_id, message: "Pengumuman diterbitkan" }, 201, origin);
        }
        const result = await db.prepare("UPDATE announcements SET title = ?, message = ?, pinned = ? WHERE id = ?")
          .bind(title, message, pinned, id).run();
        if (!result.meta.changes) return json({ error: "Pengumuman tidak ditemukan" }, 404, origin);
        await writeAudit({ actor: auth.actor, action: "announcement_update", entity: "announcement", entityId: id, summary: "Pengumuman diperbarui", details: { title, pinned: Boolean(pinned) } });
        return json({ message: "Pengumuman diperbarui" }, 200, origin);
      }

      if (url.pathname === "/api/reports/summary" && request.method === "GET") {
        const auth = await requireManager();
        if (auth.error) return auth.error;
        const reports = await buildPerformanceReports(db);
        const active = reports.filter(report => Number(report.total_matches) > 0);
        const topPlayers = [...active]
          .sort((a, b) => Number(b.avg_rating) - Number(a.avg_rating))
          .slice(0, 8)
          .map(report => ({
            ign: report.ign,
            full_name: report.full_name,
            avg_rating: Number(report.avg_rating || 0)
          }));
        return json({
          player_count: reports.length,
          total_matches: reports.reduce((sum, report) => sum + Number(report.total_matches || 0), 0),
          active_players: active.length,
          average_player_rating: active.length
            ? Math.round(active.reduce((sum, report) => sum + Number(report.avg_rating || 0), 0) / active.length * 10) / 10
            : null,
          wins: reports.reduce((sum, report) => sum + Number(report.wins || 0), 0),
          losses: reports.reduce((sum, report) => sum + Number(report.losses || 0), 0),
          total_goals: reports.reduce((sum, report) => sum + Number(report.total_goals || 0), 0),
          top_players: topPlayers
        }, 200, origin);
      }

      if (url.pathname === "/api/reports/all" && request.method === "GET") {
        const auth = await requireManager();
        if (auth.error) return auth.error;
        const reports = await buildPerformanceReports(db);
        return json(reports, 200, origin);
      }

      if (url.pathname === "/api/attendance" && request.method === "POST") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Belum login" }, 401, origin);
        let body; try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const date = String(body.session_date || "");
        const status = String(body.status || "");
        if (!validDate(date) || !["hadir","izin"].includes(status)) return json({ error: "Tanggal atau status absensi tidak valid" }, 400, origin);
        const today = dateInTimeZone(new Date());
        if (date !== today) return json({ error: "Absensi mandiri hanya bisa dicatat untuk hari ini." }, 400, origin);
        const holiday = await db.prepare(
          "SELECT holiday_name FROM attendance_national_holidays WHERE holiday_date = ?"
        ).bind(date).first();
        if (holiday) return json({
          error: "Hari ini libur nasional: " + holiday.holiday_name + ". Tidak ada sesi latihan.",
          code: "ATTENDANCE_NATIONAL_HOLIDAY",
          existing_status: "libur"
        }, 409, origin);
        const inserted = await db.prepare(
          "INSERT INTO attendance (user_id, session_date, status) VALUES (?, ?, ?) ON CONFLICT(user_id, session_date) DO NOTHING"
        ).bind(user.id, date, status).run();
        if (!Number(inserted.meta?.changes || 0)) {
          const existing = await db.prepare(
            "SELECT status FROM attendance WHERE user_id = ? AND session_date = ?"
          ).bind(user.id, date).first();
          const previous = existing?.status || "tercatat";
          return json({
            error: existing?.status === status
              ? "Absensi tanggal ini sudah tercatat sebagai " + previous.toUpperCase() + "."
              : "Kamu sudah memilih " + previous.toUpperCase() + ". Status absensi tidak bisa diubah sendiri.",
            code: "ATTENDANCE_ALREADY_RECORDED",
            existing_status: existing?.status || null
          }, 409, origin);
        }
        return json({ message: "Absensi tersimpan", status, session_date: date }, 201, origin);
      }
      if (url.pathname === "/api/attendance/me" && request.method === "GET") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Belum login" }, 401, origin);
        const attendanceRows = await all(db,
          "SELECT session_date, status, note FROM attendance WHERE user_id = ?",
          user.id
        );
        const holidayRows = await all(db,
          `SELECT h.holiday_date AS session_date, 'libur' AS status, h.holiday_name AS note
           FROM attendance_national_holidays h
           WHERE NOT EXISTS (
             SELECT 1 FROM attendance a
             WHERE a.user_id = ? AND a.session_date = h.holiday_date
           )`,
          user.id
        );
        return json([...attendanceRows, ...holidayRows].sort((a, b) =>
          String(b.session_date).localeCompare(String(a.session_date))
        ), 200, origin);
      }
      if (url.pathname === "/api/stats/me" && request.method === "GET") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Belum login" }, 401, origin);
        const hasPagination = url.searchParams.has("limit") || url.searchParams.has("offset");
        if (!hasPagination) {
          return json(await all(db, "SELECT match_date, opponent, result, goals, assists, passes, defense, rating FROM match_stats WHERE user_id = ? ORDER BY match_date DESC, id DESC", user.id), 200, origin);
        }
        const rawLimit = Number(url.searchParams.get("limit") || 20);
        const rawOffset = Number(url.searchParams.get("offset") || 0);
        if (!Number.isInteger(rawLimit) || rawLimit < 1 || rawLimit > 100 ||
            !Number.isInteger(rawOffset) || rawOffset < 0 || rawOffset > 1000000) {
          return json({ error: "Parameter pagination tidak valid" }, 400, origin);
        }
        const totalRow = await db.prepare("SELECT COUNT(*) AS total FROM match_stats WHERE user_id = ?").bind(user.id).first();
        const total = Number(totalRow?.total || 0);
        const rows = await all(db,
          "SELECT match_date, opponent, result, goals, assists, passes, defense, rating FROM match_stats WHERE user_id = ? ORDER BY match_date DESC, id DESC LIMIT ? OFFSET ?",
          user.id, rawLimit, rawOffset
        );
        return json({ rows, total, limit: rawLimit, offset: rawOffset, has_more: rawOffset + rows.length < total }, 200, origin);
      }
      if (url.pathname === "/api/leaderboard/top" && request.method === "GET") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Belum login" }, 401, origin);
        const requestedRole = String(url.searchParams.get("role") || "").toUpperCase();
        if (requestedRole && !VALID_GAME_ROLES.includes(requestedRole)) return json({ error: "Role tidak valid" }, 400, origin);
        const leaders = await all(db, "SELECT u.id, u.full_name, u.ign, u.game_role, COUNT(m.id) AS total_matches, ROUND(AVG(m.rating), 1) AS avg_rating, SUM(m.goals) AS total_goals, SUM(m.assists) AS total_assists, SUM(m.passes) AS total_passes, SUM(m.defense) AS total_defense FROM users u JOIN match_stats m ON m.user_id = u.id WHERE u.role IN ('player','community') AND u.is_journalist=0 AND (? = '' OR u.game_role = ?) GROUP BY u.id, u.full_name, u.ign, u.game_role ORDER BY avg_rating DESC, total_matches DESC, u.id ASC LIMIT 3", requestedRole, requestedRole);
        return json(leaders, 200, origin);
      }

      if (url.pathname === "/api/reports/me" && request.method === "GET") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Belum login" }, 401, origin);
        return json(await buildPerformanceReport(db, user.id), 200, origin);
      }

      if (url.pathname === "/api/admin/audit-logs" && request.method === "GET") {
        const auth = await getAuthUser(request, env);
        if (!auth) return json({ error: "Belum login" }, 401, origin);
        if (auth.role !== "admin") return json({ error: "Akses khusus admin" }, 403, origin);
        const limit = Math.min(100, Math.max(10, Number(url.searchParams.get("limit") || 50)));
        const status = url.searchParams.get("status");
        const action = url.searchParams.get("action");
        const where = [], values = [];
        if (["success", "failed"].includes(status)) { where.push("l.status = ?"); values.push(status); }
        if (action && /^[a-z_]{2,40}$/.test(action)) { where.push("l.action = ?"); values.push(action); }
        const clause = where.length ? "WHERE " + where.join(" AND ") : "";
        const rows = await all(db, "SELECT l.id, l.actor_id, COALESCE(u.full_name, l.actor_label, 'Unknown') AS actor_name, l.action, l.entity, l.entity_id, l.summary, l.status, l.details, l.created_at FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id " + clause + " ORDER BY l.created_at DESC, l.id DESC LIMIT ?", ...values, limit);
        const counts = await db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'success' THEN 1 ELSE 0 END) AS success, SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed FROM audit_logs WHERE created_at >= datetime('now', '-7 days')").first();
        return json({ rows, summary: { total: Number(counts?.total || 0), success: Number(counts?.success || 0), failed: Number(counts?.failed || 0) } }, 200, origin);
      }

      // Admin-only account management. Authorization is enforced server-side.
      if (url.pathname === "/api/admin/users" && request.method === "GET") {
        const admin = await getAuthUser(request, env);
        if (!admin) return json({ error: "Belum login" }, 401, origin);
        if (admin.role !== "admin") return json({ error: "Akses khusus admin" }, 403, origin);
        const limit = Number(url.searchParams.get("limit") || 50);
        const offset = Number(url.searchParams.get("offset") || 0);
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 1000000) {
          return json({ error: "Parameter pagination tidak valid" }, 400, origin);
        }
        const count = await db.prepare("SELECT COUNT(*) AS total FROM users WHERE role <> 'admin'").first();
        const total = Number(count?.total || 0);
        const users = await all(db, "SELECT id, username, full_name, CASE WHEN is_journalist = 1 THEN 'journalist' ELSE role END AS role, is_journalist, ign, staff_level, in_game_player_id, game_role, rank_tier AS rank, age FROM users WHERE role <> 'admin' ORDER BY full_name COLLATE NOCASE ASC, id ASC LIMIT ? OFFSET ?", limit, offset);
        return json({ rows: users, total, limit, offset, has_more: offset + users.length < total }, 200, origin);
      }

      const gameIdMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)\/game-id$/);
      if (gameIdMatch && request.method === "PUT") {
        const admin = await getAuthUser(request, env);
        if (!admin) return json({ error: "Belum login" }, 401, origin);
        if (admin.role !== "admin") return json({ error: "Akses khusus admin" }, 403, origin);
        let body; try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const gameId = String(body.in_game_player_id || "").trim();
        if (!gameId || gameId.length > 80) return json({ error: "Game ID wajib diisi (maksimal 80 karakter)" }, 400, origin);
        const targetId = Number(gameIdMatch[1]);
        const target = await db.prepare("SELECT id, role FROM users WHERE id = ?").bind(targetId).first();
        if (!target || target.role === "admin") return json({ error: "Akun anggota tidak ditemukan" }, 404, origin);
        const duplicate = await db.prepare("SELECT id FROM users WHERE in_game_player_id = ? AND id <> ?").bind(gameId, targetId).first();
        if (duplicate) return json({ error: "Game ID tersebut sudah digunakan akun lain" }, 409, origin);
        await db.prepare("UPDATE users SET in_game_player_id = ? WHERE id = ?").bind(gameId, targetId).run();
        await writeAudit({ actor: admin, action: "game_id_update", entity: "user", entityId: targetId, summary: "Game ID anggota diperbarui", details: { in_game_player_id: gameId } });
        return json({ message: "Game ID berhasil diperbarui", in_game_player_id: gameId }, 200, origin);
      }

      const accessLevelMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)\/access-level$/);
      if (accessLevelMatch && request.method === "PUT") {
        const admin = await getAuthUser(request, env);
        if (!admin) return json({ error: "Belum login" }, 401, origin);
        if (admin.role !== "admin") return json({ error: "Akses khusus admin" }, 403, origin);
        const promotionAllowed = await applyPromoteRateLimit(request, env);
        if (promotionAllowed === null) return json({ error: "Rate limiter PROMOTE_LIMIT belum dikonfigurasi." }, 503, origin);
        if (!promotionAllowed) return json({ error: "Terlalu banyak perubahan akses. Coba lagi nanti." }, 429, origin);
        let body; try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const level = String(body.staff_level || "");
        if (!["staff", "manager"].includes(level)) return json({ error: "Level akses tidak valid" }, 400, origin);
        const targetId = Number(accessLevelMatch[1]);
        const target = await db.prepare("SELECT id, role FROM users WHERE id = ?").bind(targetId).first();
        if (!target || target.role !== "staff") return json({ error: "Target harus merupakan akun staff" }, 400, origin);
        await db.prepare("UPDATE users SET staff_level = ?, token_version = token_version + 1 WHERE id = ?").bind(level, targetId).run();
        await writeAudit({ actor: admin, action: "access_level_change", entity: "user", entityId: targetId, summary: "Level akses staff diubah", details: { staff_level: level } });
        return json({ message: "Level akses staff diperbarui", staff_level: level }, 200, origin);
      }

      const roleMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)\/role$/);
      if (roleMatch && request.method === "PUT") {
        const admin = await getAuthUser(request, env);
        if (!admin) return json({ error: "Belum login" }, 401, origin);
        if (admin.role !== "admin") return json({ error: "Akses khusus admin" }, 403, origin);
        const promotionAllowed = await applyPromoteRateLimit(request, env);
        if (promotionAllowed === null) return json({ error: "Rate limiter PROMOTE_LIMIT belum dikonfigurasi." }, 503, origin);
        if (!promotionAllowed) return json({ error: "Terlalu banyak perubahan role. Coba lagi nanti." }, 429, origin);
        let body; try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const nextRole = String(body.role || "");
        if (!["community", "player", "staff", "journalist"].includes(nextRole)) return json({ error: "Role tujuan tidak valid" }, 400, origin);
        const targetId = Number(roleMatch[1]);
        const target = await db.prepare("SELECT id, role, is_journalist, staff_level, division_id FROM users WHERE id = ?").bind(targetId).first();
        if (!target) return json({ error: "Akun tidak ditemukan" }, 404, origin);
        if (target.role === "admin") return json({ error: "Role admin tidak dapat diubah melalui endpoint ini" }, 403, origin);
        // Jurnalis uses a dedicated role overlay to preserve the existing users.role
        // CHECK constraint and the dependent foreign-key graph.
        const previousEffectiveRole = target.is_journalist ? "journalist" : target.role;
        if (nextRole === "journalist") {
          if (!target.is_journalist && target.division_id != null) {
            await db.batch([
              db.prepare("UPDATE users SET role='community', is_journalist=1, staff_level='staff', division_id=NULL, token_version=token_version+1 WHERE id=?").bind(targetId),
              db.prepare("INSERT INTO division_membership_history (member_id, from_division_id, to_division_id, changed_by, note) VALUES (?, ?, NULL, ?, ?)").bind(targetId, target.division_id, admin.id, "Role diubah menjadi journalist")
            ]);
          } else {
            await db.prepare("UPDATE users SET is_journalist=1, role='community', staff_level='staff', token_version=token_version+1 WHERE id=?").bind(targetId).run();
          }
        } else {
          const nextStaffLevel = target.role === "staff" && nextRole === "staff" && !target.is_journalist ? target.staff_level : "staff";
          if (nextRole === "community" && target.division_id != null) {
            await db.batch([
              db.prepare("UPDATE users SET role=?, is_journalist=0, staff_level=?, division_id=NULL, token_version=token_version+1 WHERE id=?").bind(nextRole, nextStaffLevel, targetId),
              db.prepare("INSERT INTO division_membership_history (member_id, from_division_id, to_division_id, changed_by, note) VALUES (?, ?, NULL, ?, ?)").bind(targetId, target.division_id, admin.id, "Role diubah menjadi community")
            ]);
          } else {
            await db.prepare("UPDATE users SET role=?, is_journalist=0, staff_level=?, token_version=token_version+1 WHERE id=?").bind(nextRole, nextStaffLevel, targetId).run();
          }
        }
        await writeAudit({ actor: admin, action: "role_change", entity: "user", entityId: targetId, summary: "Role anggota diubah", details: { from: previousEffectiveRole, to: nextRole, previous_staff_level: target.staff_level, next_staff_level: nextRole === "staff" ? target.staff_level : "staff" } });
        return json({ message: "Role akun diperbarui" }, 200, origin);
      }

      const deleteUserMatch = url.pathname.match(/^\/api\/admin\/users\/(\d+)$/);
      if (deleteUserMatch && request.method === "DELETE") {
        const admin = await getAuthUser(request, env);
        if (!admin) return json({ error: "Belum login" }, 401, origin);
        if (admin.role !== "admin") return json({ error: "Akses khusus admin" }, 403, origin);
        const targetId = Number(deleteUserMatch[1]);
        const target = await db.prepare("SELECT id, role FROM users WHERE id = ?").bind(targetId).first();
        if (!target) return json({ error: "Akun tidak ditemukan" }, 404, origin);
        if (target.role === "admin") return json({ error: "Akun admin tidak dapat dihapus dari endpoint ini" }, 403, origin);
        await db.prepare("DELETE FROM users WHERE id = ?").bind(targetId).run();
        await writeAudit({ actor: admin, action: "user_delete", entity: "user", entityId: targetId, summary: "Akun anggota dihapus", details: { previous_role: target.role } });
        return json({ message: "Akun dan data terkait dihapus" }, 200, origin);
      }

      // Admin CRUD endpoints. Every write and admin listing is authorized server-side.
      const requireAdmin = async () => {
        const actor = await getAuthUser(request, env);
        if (!actor) return { error: json({ error: "Belum login" }, 401, origin) };
        if (actor.role !== "admin") {
          await writeAudit({ actor, action: "admin_access_denied", entity: "authorization", summary: "Percobaan akses endpoint admin ditolak", status: "failed", details: { path: url.pathname, method: request.method } });
          return { error: json({ error: "Akses khusus admin" }, 403, origin) };
        }
        return { actor };
      };
      // Community Stories CMS: only admins can manage stories; published rows are public.
      const communityStoriesPath = url.pathname.match(/^\/api\/admin\/community-stories(?:\/(\d+))?$/);
      if (url.pathname === "/api/admin/community-stories/members" && request.method === "GET") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        return json(await all(db, "SELECT id, full_name, CASE WHEN is_journalist=1 THEN 'journalist' ELSE role END AS role, ign, photo_url FROM users WHERE role IN ('community','player','staff','admin') OR is_journalist=1 ORDER BY full_name COLLATE NOCASE"), 200, origin);
      }
      if (communityStoriesPath) {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const storyId = communityStoriesPath[1] ? Number(communityStoriesPath[1]) : null;
        if (request.method === "GET" && !storyId) {
          const stories = await all(db, "SELECT s.id, s.user_id, u.full_name, CASE WHEN u.is_journalist=1 THEN 'journalist' ELSE u.role END AS role, u.ign, COALESCE(NULLIF(s.photo_url, ''), u.photo_url) AS resolved_photo_url, s.photo_url, s.role_label, s.story_text, s.story_quote, s.sort_order, s.is_featured, s.is_published FROM community_stories s JOIN users u ON u.id = s.user_id ORDER BY s.is_featured DESC, s.sort_order ASC, s.id ASC");
          return json({ stories: stories.map(row => ({ ...row, is_featured: Boolean(row.is_featured), is_published: Boolean(row.is_published) })), members: await all(db, "SELECT id, full_name, CASE WHEN is_journalist=1 THEN 'journalist' ELSE role END AS role, ign, photo_url FROM users WHERE role IN ('community','player','staff','admin') OR is_journalist=1 ORDER BY full_name COLLATE NOCASE") }, 200, origin);
        }
        if (request.method === "POST" || request.method === "PUT") {
          if ((request.method === "POST" && storyId) || (request.method === "PUT" && !storyId)) return json({ error: "Rute cerita tidak valid" }, 400, origin);
          const parsed = await readBody(); if (parsed.error) return parsed.error;
          const b = parsed.body || {}, userId = Number(b.user_id), sortOrder = Number(b.sort_order || 0);
          const member = await db.prepare("SELECT id FROM users WHERE id = ? AND (role IN ('community','player','staff','admin') OR is_journalist=1)").bind(userId).first();
          const storyText = String(b.story_text || "").trim(), quote = String(b.story_quote || "").trim(), photo = String(b.photo_url || "").trim(), roleLabel = String(b.role_label || "").trim();
          const validUrl = value => !value || (/^https:\/\//i.test(value) && value.length <= 1000);
          if (!member || !storyText || storyText.length > 1600 || quote.length > 500 || roleLabel.length > 80 || !validUrl(photo) || !Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) return json({ error: "Data cerita tidak valid. Periksa profil, narasi, URL foto HTTPS, dan urutan." }, 400, origin);
          const featured = b.is_featured ? 1 : 0, published = b.is_published === false ? 0 : 1;
          if (featured && !published) return json({ error: "Sorotan utama harus berstatus tayang." }, 400, origin);
          if (featured) await db.prepare("UPDATE community_stories SET is_featured = 0").run();
          if (request.method === "POST") {
            const result = await db.prepare("INSERT INTO community_stories (user_id, role_label, story_text, story_quote, photo_url, sort_order, is_featured, is_published) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(userId, roleLabel || null, storyText, quote || null, photo || null, sortOrder, featured, published).run();
            await writeAudit({ actor: auth.actor, action: "community_story_create", entity: "community_story", entityId: result.meta.last_row_id, summary: "Cerita komunitas ditambahkan" });
            return json({ id: result.meta.last_row_id, message: "Cerita komunitas ditambahkan" }, 201, origin);
          }
          const result = await db.prepare("UPDATE community_stories SET user_id = ?, role_label = ?, story_text = ?, story_quote = ?, photo_url = ?, sort_order = ?, is_featured = ?, is_published = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(userId, roleLabel || null, storyText, quote || null, photo || null, sortOrder, featured, published, storyId).run();
          if (!result.meta.changes) return json({ error: "Cerita tidak ditemukan" }, 404, origin);
          await writeAudit({ actor: auth.actor, action: "community_story_update", entity: "community_story", entityId: storyId, summary: "Cerita komunitas diperbarui" });
          return json({ message: "Cerita komunitas diperbarui" }, 200, origin);
        }
        if (request.method === "DELETE" && storyId) {
          const result = await db.prepare("DELETE FROM community_stories WHERE id = ?").bind(storyId).run();
          if (!result.meta.changes) return json({ error: "Cerita tidak ditemukan" }, 404, origin);
          await writeAudit({ actor: auth.actor, action: "community_story_delete", entity: "community_story", entityId: storyId, summary: "Cerita komunitas dihapus" });
          return json({ message: "Cerita komunitas dihapus" }, 200, origin);
        }
      }
      // News CMS: only admins may create or change articles; public reads are published-only.
      const newsAdminPath = url.pathname.match(/^\/api\/admin\/news(?:\/(\d+))?$/);
      if (newsAdminPath) {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const articleId = newsAdminPath[1] ? Number(newsAdminPath[1]) : null;
        if (request.method === "GET" && !articleId) {
          const articles = await all(db, "SELECT n.id, n.title, n.slug, n.summary, n.body, n.cover_url, n.category, n.article_type, n.status, n.published_at, n.author_user_id, u.full_name AS author_name, n.created_at, n.updated_at FROM news_articles n LEFT JOIN users u ON u.id=n.author_user_id ORDER BY n.updated_at DESC, n.id DESC");
          return json({ articles }, 200, origin);
        }
        if (request.method === "POST" || request.method === "PUT") {
          if ((request.method === "POST" && articleId) || (request.method === "PUT" && !articleId)) return json({ error: "Rute artikel tidak valid" }, 400, origin);
          const parsed = await readBody(); if (parsed.error) return parsed.error;
          const b = parsed.body || {};
          const title = String(b.title || "").trim(), slug = String(b.slug || "").trim().toLowerCase();
          const summary = String(b.summary || "").trim(), body = String(b.body || "").trim();
          const cover = String(b.cover_url || "").trim(), category = String(b.category || "Berita").trim();
          const status = String(b.status || "draft").trim(), articleType = String(b.article_type || "news").trim();
          const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
          const validCover = !cover || (/^https:\/\//i.test(cover) && cover.length <= 1000);
          if (!title || title.length > 180 || !validSlug || summary.length > 500 || !body || body.length > 20000 || category.length > 60 || !["news","journal","tips"].includes(articleType) || !["draft","published","archived"].includes(status) || !validCover) return json({ error: "Artikel tidak valid. Periksa judul, slug, ringkasan, isi, kategori, status, dan URL cover HTTPS." }, 400, origin);
          const duplicate = await db.prepare("SELECT id FROM news_articles WHERE slug = ? AND id != ?").bind(slug, articleId || 0).first();
          if (duplicate) return json({ error: "Slug artikel sudah digunakan." }, 409, origin);
          const publishedAt = status === "published" ? (b.published_at || new Date().toISOString()) : null;
          if (request.method === "POST") {
            const result = await db.prepare("INSERT INTO news_articles (title, slug, summary, body, cover_url, category, article_type, status, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(title, slug, summary || null, body, cover || null, category, articleType, status, publishedAt).run();
            await writeAudit({ actor: auth.actor, action: "news_article_create", entity: "news_article", entityId: result.meta.last_row_id, summary: "Artikel berita dibuat" });
            return json({ id: result.meta.last_row_id, message: "Artikel berhasil dibuat." }, 201, origin);
          }
          const result = await db.prepare("UPDATE news_articles SET title=?, slug=?, summary=?, body=?, cover_url=?, category=?, article_type=?, status=?, published_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(title, slug, summary || null, body, cover || null, category, articleType, status, publishedAt, articleId).run();
          if (!result.meta.changes) return json({ error: "Artikel tidak ditemukan." }, 404, origin);
          await writeAudit({ actor: auth.actor, action: "news_article_update", entity: "news_article", entityId: articleId, summary: "Artikel berita diperbarui" });
          return json({ message: "Artikel berhasil diperbarui." }, 200, origin);
        }
        if (request.method === "DELETE" && articleId) {
          const result = await db.prepare("DELETE FROM news_articles WHERE id=?").bind(articleId).run();
          if (!result.meta.changes) return json({ error: "Artikel tidak ditemukan." }, 404, origin);
          await writeAudit({ actor: auth.actor, action: "news_article_delete", entity: "news_article", entityId: articleId, summary: "Artikel berita dihapus" });
          return json({ message: "Artikel berhasil dihapus." }, 200, origin);
        }
      }
      // Journalist self-service editorial workspace. Every write is bound to the
      // authenticated journalist's own user id; clients cannot choose an author.
      const journalistArticlesPath = url.pathname.match(/^\/api\/journalist\/articles(?:\/(\d+))?$/);
      if (journalistArticlesPath) {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        if (actor.role !== "journalist") return json({ error: "Dashboard khusus Jurnalis" }, 403, origin);
        const articleId = journalistArticlesPath[1] ? Number(journalistArticlesPath[1]) : null;
        if (request.method === "GET" && !articleId) {
          const articles = await all(db, "SELECT id, title, slug, summary, body, cover_url, category, article_type, status, published_at, created_at, updated_at FROM news_articles WHERE author_user_id=? ORDER BY updated_at DESC, id DESC", actor.id);
          return json({ articles }, 200, origin);
        }
        if (request.method === "POST" || request.method === "PUT") {
          if ((request.method === "POST" && articleId) || (request.method === "PUT" && !articleId)) return json({ error: "Rute artikel tidak valid" }, 400, origin);
          const parsed = await readBody(); if (parsed.error) return parsed.error;
          const b = parsed.body || {};
          const title = String(b.title || "").trim(), slug = String(b.slug || "").trim().toLowerCase();
          const summary = String(b.summary || "").trim(), body = String(b.body || "").trim();
          const cover = String(b.cover_url || "").trim(), category = String(b.category || "Berita").trim();
          const articleType = String(b.article_type || "news").trim(), status = String(b.status || "draft").trim();
          const validSlug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
          const validCover = !cover || (/^https:\/\//i.test(cover) && cover.length <= 1000);
          let validBody = body.length > 0 && body.length <= 60000;
          if (validBody && body.startsWith("{\"format\":\"3spada-blocks\"")) {
            try {
              const document = JSON.parse(body);
              validBody = Array.isArray(document.blocks) && document.blocks.length > 0 && document.blocks.length <= 80 && document.blocks.every(block => {
                if (!block || !["paragraph","heading","image","quote"].includes(block.type)) return false;
                if (block.type === "image") return typeof block.url === "string" && /^https:\/\//i.test(block.url) && block.url.length <= 2000 && ["left","center","right","wide"].includes(block.align || "center");
                if (block.type === "quote") return typeof block.text === "string" && block.text.length <= 3000 && ["left","center","right"].includes(block.align || "left");
                return typeof block.text === "string" && block.text.length <= 10000 && ["left","center","right","justify"].includes(block.align || "left");
              });
            } catch { validBody = false; }
          }
          if (!title || title.length > 180 || !validSlug || summary.length > 500 || !validBody || category.length > 60 ||
              !["news","journal","tips"].includes(articleType) || !["draft","published","archived"].includes(status) || !validCover) {
            return json({ error: "Artikel tidak valid. Periksa judul, slug, ringkasan, isi, jenis, status, dan URL cover HTTPS." }, 400, origin);
          }
          const duplicate = await db.prepare("SELECT id FROM news_articles WHERE slug=? AND id!=?").bind(slug, articleId || 0).first();
          if (duplicate) return json({ error: "Slug artikel sudah digunakan." }, 409, origin);
          const publishedAt = status === "published" ? (b.published_at || new Date().toISOString()) : null;
          if (request.method === "POST") {
            const result = await db.prepare("INSERT INTO news_articles (author_user_id, title, slug, summary, body, cover_url, category, article_type, status, published_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
              .bind(actor.id, title, slug, summary || null, body, cover || null, category, articleType, status, publishedAt).run();
            await writeAudit({ actor, action: "journalist_article_create", entity: "news_article", entityId: result.meta.last_row_id, summary: "Jurnalis membuat artikel" });
            return json({ id: result.meta.last_row_id, message: "Artikel berhasil dibuat." }, 201, origin);
          }
          const result = await db.prepare("UPDATE news_articles SET title=?, slug=?, summary=?, body=?, cover_url=?, category=?, article_type=?, status=?, published_at=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND author_user_id=?")
            .bind(title, slug, summary || null, body, cover || null, category, articleType, status, publishedAt, articleId, actor.id).run();
          if (!result.meta.changes) return json({ error: "Artikel tidak ditemukan atau bukan milik akun ini." }, 404, origin);
          await writeAudit({ actor, action: "journalist_article_update", entity: "news_article", entityId: articleId, summary: "Jurnalis memperbarui artikel" });
          return json({ message: "Artikel berhasil diperbarui." }, 200, origin);
        }
        if (request.method === "DELETE" && articleId) {
          const result = await db.prepare("DELETE FROM news_articles WHERE id=? AND author_user_id=?").bind(articleId, actor.id).run();
          if (!result.meta.changes) return json({ error: "Artikel tidak ditemukan atau bukan milik akun ini." }, 404, origin);
          await writeAudit({ actor, action: "journalist_article_delete", entity: "news_article", entityId: articleId, summary: "Jurnalis menghapus artikel" });
          return json({ message: "Artikel berhasil dihapus." }, 200, origin);
        }
        return json({ error: "Metode tidak diizinkan" }, 405, origin);
      }
      // Division management API. Each user has one division_id at most.
      if (url.pathname === "/api/divisions" && request.method === "GET") {
        const rows = await all(db, "SELECT d.id, d.name, d.slug, d.description, d.logo_url, d.color, d.sort_order, COUNT(u.id) AS member_count FROM divisions d LEFT JOIN users u ON u.division_id = d.id WHERE d.status = 'active' GROUP BY d.id ORDER BY d.sort_order, d.name");
        return json(rows, 200, origin);
      }
      if (url.pathname === "/api/admin/divisions" && request.method === "GET") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const rows = await all(db, "SELECT d.id, d.name, d.slug, d.description, d.logo_url, d.color, d.status, d.sort_order, COUNT(u.id) AS member_count FROM divisions d LEFT JOIN users u ON u.division_id = d.id GROUP BY d.id ORDER BY d.sort_order, d.name");
        return json(rows, 200, origin);
      }
      if (url.pathname === "/api/admin/divisions" && request.method === "POST") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const parsed = await readBody(); if (parsed.error) return parsed.error;
        const b = parsed.body || {};
        const name = String(b.name || "").trim().slice(0, 80);
        const slug = String(b.slug || name.toLowerCase().replaceAll(" ", "-")).trim().toLowerCase();
        const color = String(b.color || "#ff2e4d");
        if (!name || !slug || !/^[a-z0-9-]{2,80}$/.test(slug) || !/^#[0-9a-fA-F]{6}$/.test(color)) return json({ error: "Data divisi tidak valid" }, 400, origin);
        try {
          const result = await db.prepare("INSERT INTO divisions (name, slug, description, logo_url, color, sort_order) VALUES (?, ?, ?, ?, ?, ?)").bind(name, slug, String(b.description || "").trim().slice(0, 500) || null, String(b.logo_url || "").trim().slice(0, 500) || null, color, Number(b.sort_order) || 0).run();
          await writeAudit({ actor: auth.actor, action: "division_create", entity: "division", entityId: result.meta.last_row_id, summary: "Divisi baru dibuat", details: { name, slug } });
          return json({ id: result.meta.last_row_id, message: "Divisi dibuat" }, 201, origin);
        } catch (error) {
          if (String(error).includes("UNIQUE")) return json({ error: "Slug divisi sudah digunakan" }, 409, origin);
          throw error;
        }
      }
      const divisionParts = url.pathname.split("/").filter(Boolean);
      if (divisionParts[0] === "api" && divisionParts[1] === "admin" && divisionParts[2] === "divisions" && divisionParts.length === 4 && request.method === "PUT") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const id = Number(divisionParts[3]);
        const parsed = await readBody(); if (parsed.error) return parsed.error;
        const b = parsed.body || {};
        const name = String(b.name || "").trim().slice(0, 80);
        const slug = String(b.slug || "").trim().toLowerCase();
        const color = String(b.color || "#ff2e4d");
        if (!name || !/^[a-z0-9-]{2,80}$/.test(slug) || !/^#[0-9a-fA-F]{6}$/.test(color)) return json({ error: "Data divisi tidak valid" }, 400, origin);
        try {
          const result = await db.prepare("UPDATE divisions SET name = ?, slug = ?, description = ?, logo_url = ?, color = ?, sort_order = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(name, slug, String(b.description || "").trim().slice(0, 500) || null, String(b.logo_url || "").trim().slice(0, 500) || null, color, Number(b.sort_order) || 0, id).run();
          if (!result.meta.changes) return json({ error: "Divisi tidak ditemukan" }, 404, origin);
          await writeAudit({ actor: auth.actor, action: "division_update", entity: "division", entityId: id, summary: "Data divisi diperbarui", details: { name, slug, color } });
          return json({ message: "Divisi diperbarui" }, 200, origin);
        } catch (error) {
          if (String(error).includes("UNIQUE")) return json({ error: "Slug divisi sudah digunakan" }, 409, origin);
          throw error;
        }
      }
      if (divisionParts[0] === "api" && divisionParts[1] === "admin" && divisionParts[2] === "divisions" && divisionParts[4] === "status" && divisionParts.length === 5 && request.method === "PATCH") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const id = Number(divisionParts[3]);
        const parsed = await readBody(); if (parsed.error) return parsed.error;
        const status = parsed.body && parsed.body.status;
        if (!["active", "archived"].includes(status)) return json({ error: "Status divisi tidak valid" }, 400, origin);
        if (status === "archived") {
          const count = await db.prepare("SELECT COUNT(*) AS total FROM users WHERE division_id = ?").bind(id).first();
          if (Number(count && count.total || 0) > 0) return json({ error: "Pindahkan atau lepaskan semua anggota sebelum mengarsipkan divisi" }, 409, origin);
        }
        const result = await db.prepare("UPDATE divisions SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").bind(status, id).run();
        if (!result.meta.changes) return json({ error: "Divisi tidak ditemukan" }, 404, origin);
        await writeAudit({ actor: auth.actor, action: "division_status", entity: "division", entityId: id, summary: "Status divisi diubah", details: { status } });
        return json({ message: "Status divisi diperbarui" }, 200, origin);
      }
      if (divisionParts[0] === "api" && divisionParts[1] === "admin" && divisionParts[2] === "divisions" && divisionParts[4] === "history" && divisionParts.length === 5 && request.method === "GET") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const id = Number(divisionParts[3]);
        const limit = Number(url.searchParams.get("limit") || 25);
        const offset = Number(url.searchParams.get("offset") || 0);
        if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(offset) || offset < 0 || offset > 1000000) {
          return json({ error: "Parameter pagination tidak valid" }, 400, origin);
        }
        const count = await db.prepare("SELECT COUNT(*) AS total FROM division_membership_history WHERE from_division_id = ? OR to_division_id = ?").bind(id, id).first();
        const total = Number(count?.total || 0);
        const rows = await all(db, "SELECT h.id, h.member_id, u.full_name, h.from_division_id, fd.name AS from_division_name, h.to_division_id, td.name AS to_division_name, h.changed_by, h.changed_at, h.note FROM division_membership_history h LEFT JOIN users u ON u.id = h.member_id LEFT JOIN divisions fd ON fd.id = h.from_division_id LEFT JOIN divisions td ON td.id = h.to_division_id WHERE h.from_division_id = ? OR h.to_division_id = ? ORDER BY h.changed_at DESC, h.id DESC LIMIT ? OFFSET ?", id, id, limit, offset);
        return json({ rows, total, limit, offset, has_more: offset + rows.length < total }, 200, origin);
      }
      if (divisionParts[0] === "api" && divisionParts[1] === "admin" && divisionParts[2] === "users" && divisionParts[4] === "division" && divisionParts.length === 5 && request.method === "PATCH") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const memberId = Number(divisionParts[3]);
        const parsed = await readBody(); if (parsed.error) return parsed.error;
        const raw = parsed.body && parsed.body.division_id;
        const nextId = raw === null || raw === "" ? null : Number(raw);
        if (nextId !== null && (!Number.isInteger(nextId) || nextId < 1)) return json({ error: "ID divisi tidak valid" }, 400, origin);
        const member = await db.prepare("SELECT id, role, division_id FROM users WHERE id = ?").bind(memberId).first();
        if (!member) return json({ error: "Anggota tidak ditemukan" }, 404, origin);
        if (!["player", "staff", "admin"].includes(member.role)) return json({ error: "Hanya roster tim yang dapat ditempatkan dalam divisi" }, 400, origin);
        if (nextId !== null) {
          const division = await db.prepare("SELECT id FROM divisions WHERE id = ? AND status = 'active'").bind(nextId).first();
          if (!division) return json({ error: "Divisi aktif tidak ditemukan" }, 404, origin);
        }
        if ((member.division_id == null && nextId === null) || Number(member.division_id) === nextId) return json({ message: "Anggota sudah berada pada divisi tersebut" }, 200, origin);
        await db.batch([
          db.prepare("UPDATE users SET division_id = ? WHERE id = ?").bind(nextId, memberId),
          db.prepare("INSERT INTO division_membership_history (member_id, from_division_id, to_division_id, changed_by, note) VALUES (?, ?, ?, ?, ?)").bind(memberId, member.division_id, nextId, auth.actor.id, String(parsed.body.note || "").trim().slice(0, 300) || null)
        ]);
        await writeAudit({ actor: auth.actor, action: "member_division_change", entity: "user", entityId: memberId, summary: "Penempatan divisi anggota diubah", details: { from_division_id: member.division_id, to_division_id: nextId } });
        return json({ message: "Divisi anggota diperbarui" }, 200, origin);
      }

      // Weekly Player Spotlight: public image delivery and admin-only writes via Supabase Storage.
      const weeklyBucket = env.SUPABASE_BUCKET || "weekly-player";
      const weeklyObjectPath = "spotlight.png";
      const supabaseStorageUrl = env.SUPABASE_URL
        ? env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object"
        : "";
      const supabaseStorageHeaders = () => ({
        "apikey": env.SUPABASE_SERVICE_ROLE_KEY || "",
        "Authorization": "Bearer " + (env.SUPABASE_SERVICE_ROLE_KEY || "")
      });
      if (url.pathname === "/api/weekly-player" && request.method === "GET") {
        const row = await db.prepare("SELECT value FROM site_content WHERE key = 'weekly_player'").first();
        const data = row?.value ? JSON.parse(row.value) : null;
        const today = dateInTimeZone(new Date());
        const active = Boolean(data && (!data.start_date || data.start_date <= today) && (!data.end_date || data.end_date >= today));
        return json({ active, ...(data || {}) }, 200, origin);
      }
      if (url.pathname === "/api/weekly-player/image" && request.method === "GET") {
        if (!env.SUPABASE_URL) return json({ error: "SUPABASE_URL belum dikonfigurasi di Worker" }, 503, origin);
        const imageUrl = env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/public/" + encodeURIComponent(weeklyBucket) + "/" + weeklyObjectPath;
        const imageResponse = await fetch(imageUrl, { cf: { cacheTtl: 300, cacheEverything: true } });
        if (!imageResponse.ok) return json({ error: imageResponse.status === 404 ? "Gambar spotlight belum tersedia" : "Gagal mengambil gambar dari Supabase Storage" }, imageResponse.status === 404 ? 404 : 502, origin);
        const headers = new Headers(imageResponse.headers);
        headers.set("content-type", "image/png");
        headers.set("cache-control", "public, max-age=300");
        headers.set("access-control-allow-origin", origin);
        headers.set("vary", "Origin");
        return new Response(imageResponse.body, { status: 200, headers });
      }
      if (url.pathname === "/api/weekly-player" && ["PUT", "DELETE"].includes(request.method)) {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "Konfigurasi SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum dipasang di Worker" }, 503, origin);
        const objectUrl = supabaseStorageUrl + "/" + encodeURIComponent(weeklyBucket) + "/" + weeklyObjectPath;
        if (request.method === "DELETE") {
          const storageResponse = await fetch(objectUrl, { method: "DELETE", headers: supabaseStorageHeaders() });
          if (!storageResponse.ok && storageResponse.status !== 404) return json({ error: "Gagal menghapus gambar dari Supabase Storage" }, 502, origin);
          await db.prepare("DELETE FROM site_content WHERE key = 'weekly_player'").run();
          return json({ message: "Weekly Player Spotlight dihapus" }, 200, origin);
        }
        const requestBytes = await readLimitedBody(request, 6 * 1024 * 1024);
        if (!requestBytes) return json({ error: "Ukuran request Weekly Player maksimal 6 MB" }, 413, origin);
        let b;
        try { b = JSON.parse(new TextDecoder().decode(requestBytes)) || {}; }
        catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const match = String(b.image_data || "").match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
        if (!match) return json({ error: "File harus berupa PNG valid" }, 400, origin);
        if (match[1].length > 5600000) return json({ error: "Ukuran PNG maksimal 4 MB" }, 413, origin);
        let binary;
        try { binary = atob(match[1]); }
        catch { return json({ error: "Encoding PNG tidak valid" }, 400, origin); }
        if (binary.length > 4 * 1024 * 1024) return json({ error: "Ukuran PNG maksimal 4 MB" }, 413, origin);
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
        const imageValidation = await validateImageBytes(bytes, "image/png");
        if (!imageValidation.valid) return json({ error: "File PNG rusak, tidak valid, atau dimensinya melewati batas 4096 × 4096 dan 8 megapiksel" }, 400, origin);
        const name = String(b.name || "").trim().slice(0, 100);
        const ign = String(b.ign || "").trim().slice(0, 40);
        const startDate = String(b.start_date || "");
        const endDate = String(b.end_date || "");
        const valid = value => !value || (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z")));
        if (!valid(startDate) || !valid(endDate) || (startDate && endDate && startDate > endDate)) {
          return json({ error: "Periode spotlight tidak valid" }, 400, origin);
        }
        const storageResponse = await fetch(objectUrl, {
          method: "POST",
          headers: { ...supabaseStorageHeaders(), "Content-Type": "image/png", "x-upsert": "true" },
          body: bytes
        });
        if (!storageResponse.ok) {
          const detail = await storageResponse.text();
          return json({ error: "Upload Supabase Storage gagal", detail: detail.slice(0, 300) }, 502, origin);
        }
        const metadata = { name, ign, start_date: startDate, end_date: endDate, updated_at: new Date().toISOString() };
        await db.prepare("INSERT INTO site_content (key, value) VALUES ('weekly_player', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(JSON.stringify(metadata)).run();
        return json({ message: "Weekly Player Spotlight dipublikasikan", ...metadata }, 200, origin);
      }

      function validDate(value) { if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false; const parsed = new Date(value + "T00:00:00Z"); return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value; }
      const adminCollections = {
        events: {
          table: "events", list: "SELECT id, event_date, name, location, tag FROM events ORDER BY event_date ASC",
          fields: ["event_date", "name", "location", "tag"], required: ["event_date", "name"],
          validate: b => validDate(b.event_date) && String(b.name || "").trim().length <= 150 && String(b.location || "").length <= 200 && String(b.tag || "").length <= 80
        },
        matches: {
          table: "team_matches", list: "SELECT id, match_date, opponent, score, result FROM team_matches ORDER BY match_date DESC",
          fields: ["match_date", "opponent", "score", "result"], required: ["match_date", "opponent", "score", "result"],
          validate: b => validDate(b.match_date) && String(b.opponent || "").trim().length <= 150 && String(b.score || "").trim().length <= 30 && ["menang", "kalah"].includes(b.result)
        },
        sponsors: {
          table: "sponsors", list: "SELECT id, name, kind FROM sponsors ORDER BY id ASC",
          fields: ["name", "kind"], required: ["name"],
          validate: b => String(b.name || "").trim().length > 0 && String(b.name || "").length <= 150 && String(b.kind || "").length <= 100
        },
        achievements: {
          table: "achievements", list: "SELECT id, title, description, year FROM achievements ORDER BY year DESC, id DESC",
          fields: ["title", "description", "year"], required: ["title"],
          validate: b => String(b.title || "").trim().length > 0 && String(b.title || "").length <= 180 && String(b.description || "").length <= 2000 && String(b.year || "").length <= 12
        }
      };
      const collectionMatch = url.pathname.match(/^\/api\/(events|matches|sponsors|achievements)(?:\/(\d+))?$/);
      if (collectionMatch) {
        const config = adminCollections[collectionMatch[1]];
        const id = collectionMatch[2] ? Number(collectionMatch[2]) : null;
        // Public GET reads remain public for the website; mutations require admin.
        if (request.method === "GET" && !id) {
          if (url.pathname === "/api/events" || url.pathname === "/api/matches" || url.pathname === "/api/sponsors" || url.pathname === "/api/achievements") {
            // Continue to the shared public query handler below.
          } else return json({ error: "Endpoint tidak ditemukan" }, 404, origin);
        } else {
          const auth = await requireAdmin();
          if (auth.error) return auth.error;
        }
        if (["POST", "PUT"].includes(request.method)) {
          if ((request.method === "POST" && id) || (request.method === "PUT" && !id)) return json({ error: "Rute tidak valid" }, 400, origin);
          const parsed = await readBody(); if (parsed.error) return parsed.error;
          const body = parsed.body;
          if (!config.validate(body) || config.required.some(k => body[k] === undefined || body[k] === null || String(body[k]).trim() === "")) return json({ error: "Data tidak valid atau ada kolom wajib yang kosong" }, 400, origin);
          const values = config.fields.map(k => body[k] === "" || body[k] === undefined ? null : (typeof body[k] === "string" ? body[k].trim() : body[k]));
          if (request.method === "POST") {
            const cols = config.fields.join(", ");
            const marks = config.fields.map(() => "?").join(", ");
            const result = await db.prepare("INSERT INTO " + config.table + " (" + cols + ") VALUES (" + marks + ")").bind(...values).run();
            return json({ id: result.meta.last_row_id, message: "Data berhasil ditambahkan" }, 201, origin);
          }
          const set = config.fields.map(k => k + " = ?").join(", ");
          const result = await db.prepare("UPDATE " + config.table + " SET " + set + " WHERE id = ?").bind(...values, id).run();
          if (!result.meta.changes) return json({ error: "Data tidak ditemukan" }, 404, origin);
          return json({ message: "Data berhasil diperbarui" }, 200, origin);
        }
        if (request.method === "DELETE" && id) {
          const result = await db.prepare("DELETE FROM " + config.table + " WHERE id = ?").bind(id).run();
          if (!result.meta.changes) return json({ error: "Data tidak ditemukan" }, 404, origin);
          return json({ message: "Data berhasil dihapus" }, 200, origin);
        }
      }

      if (url.pathname === "/api/community-bracket" && request.method === "PUT") {
        const auth = await requireManager(); if (auth.error) return auth.error;
        let body;
        try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const bracketUrl = String(body.url || "").trim();
        if (bracketUrl.length > 2048) return json({ error: "URL bracket terlalu panjang" }, 400, origin);
        const normalizedBracketUrl = bracketUrl ? normalizeChallongeUrl(bracketUrl) : "";
        if (bracketUrl && !normalizedBracketUrl) {
          return json({ error: "Gunakan URL HTTPS turnamen Challonge yang valid." }, 400, origin);
        }
        await db.prepare("INSERT INTO site_content (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
          .bind("community_bracket_url", normalizedBracketUrl).run();
        await writeAudit({
          actor: auth.actor,
          action: "community_bracket_update",
          entity: "site_content",
          summary: bracketUrl ? "Sumber live bracket komunitas diperbarui" : "Sumber live bracket komunitas dikosongkan"
        });
        return json({ message: normalizedBracketUrl ? "Sumber bracket berhasil diperbarui" : "Sumber bracket berhasil dihapus", url: normalizedBracketUrl }, 200, origin);
      }

      if (url.pathname === "/api/content" && request.method === "PUT") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const parsed = await readBody(); if (parsed.error) return parsed.error;
        const allowedKeys = new Set(["hero_eyebrow","hero_title_line1","hero_title_line2","hero_title_accent","hero_tagline","stat_founded","stat_members","stat_tournaments","stat_record","intro_title","intro_paragraph_1","intro_paragraph_2","philosophy_text","team_title","team_subtitle","community_title","community_subtitle","community_hero_title","community_hero_description","community_stories_title","community_stories_intro","community_join_title","community_join_description","community_join_button","community_directory_intro","community_bracket_section_title","community_bracket_intro","about_eyebrow","about_paragraph_1","about_paragraph_2","vision_text","mission_text","values_text","timeline_2023_title","timeline_2023_desc","timeline_2024_title","timeline_2024_desc","timeline_2025_title","timeline_2025_desc","timeline_2026_title","timeline_2026_desc","contact_intro","contact_instagram_url","contact_tiktok_url","contact_discord_url","contact_email_url","marquee_config"]);
        const entries = Object.entries(parsed.body);
        if (!entries.length || entries.length > allowedKeys.size || entries.some(([k,v]) => !allowedKeys.has(k) || typeof v !== "string" || v.length > 5000)) return json({ error: "Konten tidak valid" }, 400, origin);
        for (const [key, value] of entries) await db.prepare("INSERT INTO site_content (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").bind(key, value).run();
        await writeAudit({ actor: auth.actor, action: "site_content_update", entity: "site_content", summary: "Konten halaman website diperbarui", details: { keys: entries.map(([key]) => key) } });
        return json({ message: "Konten halaman diperbarui" }, 200, origin);
      }

      if (url.pathname === "/api/attendance/all" && request.method === "GET") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        return json(await all(db, "SELECT a.id, a.user_id, a.session_date, a.status, a.note, u.full_name, u.role FROM attendance a JOIN users u ON u.id = a.user_id ORDER BY a.session_date DESC, u.full_name ASC, a.id DESC LIMIT 200"), 200, origin);
      }
      if (url.pathname === "/api/admin/attendance" && request.method === "POST") {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const parsed = await readBody(); if (parsed.error) return parsed.error;
        const b = parsed.body, userId = Number(b.user_id);
        if (!Number.isInteger(userId) || userId <= 0 || !validDate(b.session_date) || !["hadir","izin","alpha"].includes(b.status) || String(b.note || "").length > 500) return json({ error: "Data absensi tidak valid" }, 400, origin);
        const exists = await db.prepare("SELECT id FROM users WHERE id = ?").bind(userId).first();
        if (!exists) return json({ error: "Anggota tidak ditemukan" }, 404, origin);
        const result = await db.prepare("INSERT INTO attendance (user_id, session_date, status, note) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, session_date) DO UPDATE SET status = excluded.status, note = excluded.note").bind(userId, b.session_date, b.status, String(b.note || "").trim() || null).run();
        await writeAudit({ actor: auth.actor, action: "attendance_upsert", entity: "attendance", entityId: result.meta.last_row_id, summary: "Absensi anggota disimpan", details: { user_id: userId, session_date: b.session_date, status: b.status } });
        return json({ id: result.meta.last_row_id || null, message: "Absensi tersimpan" }, 200, origin);
      }
      const attendanceIdMatch = url.pathname.match(/^\/api\/admin\/attendance\/(\d+)$/);
      if (attendanceIdMatch && ["PUT","DELETE"].includes(request.method)) {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const id = Number(attendanceIdMatch[1]);
        if (request.method === "DELETE") {
          const result = await db.prepare("DELETE FROM attendance WHERE id = ?").bind(id).run();
          if (!result.meta.changes) return json({ error: "Data absensi tidak ditemukan" }, 404, origin);
          await writeAudit({ actor: auth.actor, action: "attendance_delete", entity: "attendance", entityId: id, summary: "Data absensi dihapus" });
          return json({ message: "Absensi dihapus" }, 200, origin);
        }
        const parsed = await readBody(); if (parsed.error) return parsed.error;
        const b = parsed.body;
        if (!validDate(b.session_date) || !["hadir","izin","alpha"].includes(b.status) || String(b.note || "").length > 500) return json({ error: "Data absensi tidak valid" }, 400, origin);
        const result = await db.prepare("UPDATE attendance SET session_date = ?, status = ?, note = ? WHERE id = ?").bind(b.session_date, b.status, String(b.note || "").trim() || null, id).run();
        if (!result.meta.changes) return json({ error: "Data absensi tidak ditemukan" }, 404, origin);
        await writeAudit({ actor: auth.actor, action: "attendance_update", entity: "attendance", entityId: id, summary: "Data absensi diperbarui", details: { session_date: b.session_date, status: b.status } });
        return json({ message: "Absensi diperbarui" }, 200, origin);
      }

      // Authentication & self-service profile endpoints (Cloudflare Workers + D1)
      if (request.method === "POST" && ["/api/register", "/api/login"].includes(url.pathname)) {
        if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) return json({ error: "JWT_SECRET belum dikonfigurasi dengan aman" }, 503, origin);
        const rateLimitAllowed = await applyAuthRateLimit(request, env);
        if (rateLimitAllowed === null) return json({ error: "Rate limiter AUTH_LIMIT belum dikonfigurasi. Hubungi administrator." }, 503, origin);
        if (!rateLimitAllowed) return json({ error: "Terlalu banyak percobaan. Coba lagi nanti." }, 429, origin);
        let body;
        try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const username = String(body.username || "").trim();
        const password = String(body.password || "");
        if (!username || !password) return json({ error: "Username dan password wajib diisi" }, 400, origin);

        if (url.pathname === "/api/register") {
          const fullName = String(body.full_name || "").trim();
          const gameRole = body.game_role || null;
          const rank = body.rank || null;
          const ign = String(body.ign || "").trim() || null;
          const inGamePlayerId = String(body.in_game_player_id || "").trim();
          const age = body.age === "" || body.age === undefined || body.age === null ? null : Number(body.age);
          if (!fullName) return json({ error: "Nama lengkap wajib diisi" }, 400, origin);
          if (!inGamePlayerId || inGamePlayerId.length > 80) return json({ error: "Game ID wajib diisi (maksimal 80 karakter)" }, 400, origin);
          if (username.length < 3 || username.length > 32 || !/^[a-zA-Z0-9_.-]+$/.test(username)) return json({ error: "Username 3-32 karakter; gunakan huruf, angka, titik, garis bawah, atau tanda hubung" }, 400, origin);
          if (password.length < 8) return json({ error: "Password minimal 8 karakter" }, 400, origin);
          if (gameRole && !VALID_GAME_ROLES.includes(gameRole)) return json({ error: "Role tidak valid" }, 400, origin);
          if (rank && !VALID_RANKS.includes(rank)) return json({ error: "Rank tidak valid" }, 400, origin);
          if (age !== null && (!Number.isInteger(age) || age < 5 || age > 100)) return json({ error: "Usia tidak valid" }, 400, origin);
          const existing = await db.prepare("SELECT id FROM users WHERE username = ?").bind(username).first();
          if (existing) return json({ error: "Username sudah dipakai" }, 409, origin);
          const passwordHash = await bcrypt.hash(password, 10);
          try {
            const result = await db.prepare("INSERT INTO users (username, password_hash, full_name, role, game_role, ign, in_game_player_id, age, rank_tier) VALUES (?, ?, ?, 'community', ?, ?, ?, ?, ?)")
              .bind(username, passwordHash, fullName, gameRole, ign, inGamePlayerId, age, rank).run();
            return json({ id: result.meta.last_row_id, message: "Registrasi berhasil" }, 201, origin);
          } catch (error) {
            if (String(error).includes("UNIQUE")) return json({ error: "Username sudah dipakai" }, 409, origin);
            throw error;
          }
        }

        const user = await db.prepare("SELECT id, username, role, password_hash, token_version FROM users WHERE username = ?").bind(username).first();
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
          await writeAudit({ actor: user || { username }, action: "login_failed", entity: "auth", summary: "Percobaan login gagal", status: "failed", details: { username } });
          return json({ error: "Username atau password salah" }, 401, origin);
        }
        const token = await signToken({ id: user.id, username: user.username, role: user.role, ver: Number(user.token_version || 0), iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000) + 604800 }, env.JWT_SECRET);
        if (user.role === "admin") await writeAudit({ actor: user, action: "admin_login", entity: "auth", summary: "Admin berhasil login" });
        return json({ token }, 200, origin);
      }

      // Profile media upload: authenticated 3SPADA token; object path is server-generated.
      const profileMediaMatch = url.pathname.match(/^\/api\/me\/(profile-photo|profile-banner)$/);
      if (profileMediaMatch && request.method === "POST") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401, origin);
        if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "Konfigurasi Supabase Storage belum dipasang di Worker" }, 503, origin);
        const requestBytes = await readLimitedBody(request, 2 * 1024 * 1024 + 64 * 1024);
        if (!requestBytes) return json({ error: "Ukuran upload maksimal 2 MB" }, 413, origin);
        let form;
        try {
          form = await new Response(requestBytes, { headers: { "Content-Type": request.headers.get("Content-Type") || "" } }).formData();
        } catch { return json({ error: "Format upload tidak valid" }, 400, origin); }
        const file = form.get("file");
        if (!(file instanceof File)) return json({ error: "File gambar wajib dipilih" }, 400, origin);
        if (file.size < 1 || file.size > 2 * 1024 * 1024) return json({ error: "Ukuran gambar maksimal 2 MB" }, 400, origin);
        const bytes = new Uint8Array(await file.arrayBuffer());
        let mime = null, extension = null;
        if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) { mime = "image/jpeg"; extension = "jpg"; }
        else if (bytes.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>bytes[i]===v)) { mime = "image/png"; extension = "png"; }
        else if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") { mime = "image/webp"; extension = "webp"; }
        if (!mime) return json({ error: "Isi file tidak dikenali sebagai JPG, PNG, atau WebP" }, 415, origin);
        const imageValidation = await validateImageBytes(bytes, mime);
        if (!imageValidation.valid) return json({ error: "Gambar rusak, tidak dapat dibaca, atau dimensinya melewati batas 4096 × 4096 dan 8 megapiksel" }, 400, origin);
        const kind = profileMediaMatch[1] === "profile-photo" ? "photo" : "banner";
        const objectPath = "users/" + String(user.id) + "/" + kind + "-" + Date.now() + "-" + crypto.randomUUID() + "." + extension;
        const bucket = env.SUPABASE_PROFILE_BUCKET || "profile-staging";
        const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
        const uploadUrl = env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/" + bucket + "/" + encodedPath;
        const column = kind === "photo" ? "photo_url" : "banner_url";
        const previous = await db.prepare("SELECT " + column + " AS media_url FROM users WHERE id = ?").bind(user.id).first();
        const storageResponse = await fetch(uploadUrl, {
          method: "POST",
          headers: {
            "apikey": env.SUPABASE_SERVICE_ROLE_KEY,
            "Authorization": "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
            "Content-Type": mime,
            "Cache-Control": "public, max-age=31536000"
          },
          body: bytes
        });
        if (!storageResponse.ok) {
          console.error("Profile media upload failed:", storageResponse.status);
          return json({ error: "Supabase Storage gagal menerima gambar" }, 502, origin);
        }
        const publicUrl = env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/public/" + bucket + "/" + encodedPath;
        try {
          const update = await db.prepare("UPDATE users SET " + column + " = ? WHERE id = ?").bind(publicUrl, user.id).run();
          if (!Number(update.meta?.changes || 0)) throw new Error("Profil pengguna tidak ditemukan saat menyimpan media");
        } catch (error) {
          try {
            await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/" + bucket + "/" + encodedPath, {
              method: "DELETE",
              headers: { "apikey": env.SUPABASE_SERVICE_ROLE_KEY, "Authorization": "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY }
            });
          } catch (cleanupError) {
            console.error("New profile media cleanup failed:", cleanupError);
          }
          throw error;
        }

        // Delete only the previous object generated for this user's same media slot.
        // Never follow or delete arbitrary URLs stored in the database.
        const previousUrl = previous?.media_url;
        if (previousUrl && previousUrl !== publicUrl) {
          try {
            const parsedPrevious = new URL(previousUrl);
            const expectedOrigin = new URL(env.SUPABASE_URL).origin;
            const expectedPrefix = "/storage/v1/object/public/" + bucket + "/";
            const relativePath = parsedPrevious.pathname.startsWith(expectedPrefix)
              ? decodeURIComponent(parsedPrevious.pathname.slice(expectedPrefix.length))
              : "";
            const safePreviousPath = new RegExp("^users/" + String(user.id) + "/" + kind + "-[0-9]+-[0-9a-f-]+\\.(jpg|png|webp)$", "i").test(relativePath);
            if (parsedPrevious.origin === expectedOrigin && !parsedPrevious.search && !parsedPrevious.hash && safePreviousPath) {
              const deletePath = relativePath.split("/").map(encodeURIComponent).join("/");
              const cleanupResponse = await fetch(env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/" + bucket + "/" + deletePath, {
                method: "DELETE",
                headers: { "apikey": env.SUPABASE_SERVICE_ROLE_KEY, "Authorization": "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY }
              });
              if (!cleanupResponse.ok && cleanupResponse.status !== 404) {
                console.error("Previous profile media cleanup failed:", cleanupResponse.status);
              }
            }
          } catch (cleanupError) {
            console.error("Previous profile media cleanup failed:", cleanupError);
          }
        }
        return json({ message: "Gambar berhasil diunggah", url: publicUrl, type: kind }, 201, origin);
      }

      // Journalist article image upload. Server validates bytes and chooses the object path.
      if (url.pathname === "/api/journalist/media" && request.method === "POST") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        if (actor.role !== "journalist") return json({ error: "Upload khusus Jurnalis" }, 403, origin);
        if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "Konfigurasi media belum tersedia" }, 503, origin);
        const requestBytes = await readLimitedBody(request, 2 * 1024 * 1024 + 64 * 1024);
        if (!requestBytes) return json({ error: "Ukuran upload maksimal 2 MB" }, 413, origin);
        let form;
        try { form = await new Response(requestBytes, { headers: { "Content-Type": request.headers.get("Content-Type") || "" } }).formData(); }
        catch { return json({ error: "Format upload tidak valid" }, 400, origin); }
        const file = form.get("file");
        if (!(file instanceof File) || file.size < 1 || file.size > 2 * 1024 * 1024) return json({ error: "File gambar wajib dipilih dan maksimal 2 MB" }, 400, origin);
        const bytes = new Uint8Array(await file.arrayBuffer());
        let mime = null, extension = null;
        if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) { mime = "image/jpeg"; extension = "jpg"; }
        else if (bytes.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>bytes[i]===v)) { mime = "image/png"; extension = "png"; }
        else if (bytes.length >= 12 && String.fromCharCode(...bytes.slice(0,4)) === "RIFF" && String.fromCharCode(...bytes.slice(8,12)) === "WEBP") { mime = "image/webp"; extension = "webp"; }
        if (!mime) return json({ error: "Format gambar harus JPG, PNG, atau WebP" }, 415, origin);
        const imageValidation = await validateImageBytes(bytes, mime);
        if (!imageValidation.valid) return json({ error: "Gambar rusak atau dimensi melewati 4096 × 4096 dan 8 megapiksel" }, 400, origin);
        const bucket = env.SUPABASE_PROFILE_BUCKET || "profile-staging";
        const objectPath = "journalists/" + String(actor.id) + "/articles/" + crypto.randomUUID() + "." + extension;
        const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
        const uploadUrl = env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/" + bucket + "/" + encodedPath;
        const uploaded = await fetch(uploadUrl, { method: "POST", headers: { "apikey": env.SUPABASE_SERVICE_ROLE_KEY, "Authorization": "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY, "Content-Type": mime, "Cache-Control": "public, max-age=31536000" }, body: bytes });
        if (!uploaded.ok) { console.error("Journalist media upload failed:", uploaded.status); return json({ error: "Penyimpanan gambar gagal menerima file" }, 502, origin); }
        const publicUrl = env.SUPABASE_URL.replace(/\/$/, "") + "/storage/v1/object/public/" + bucket + "/" + encodedPath;
        await writeAudit({ actor, action: "journalist_media_upload", entity: "journalist_media", summary: "Jurnalis mengunggah gambar artikel" });
        return json({ message: "Gambar berhasil diunggah", url: publicUrl }, 201, origin);
      }
      if (url.pathname === "/api/training/players" && request.method === "GET") {
        const manager = await requireManager();
        if (manager.error) return manager.error;
        const actor = manager.actor;
        if (actor.role === "staff" && actor.division_id == null) return json({ error: "Akun Manager belum memiliki divisi penugasan" }, 403, origin);
        const rows = actor.role === "admin"
          ? await all(db, "SELECT id, full_name, ign, role, division_id FROM users WHERE role IN ('player','community') AND is_journalist=0 ORDER BY full_name ASC")
          : await all(db, "SELECT id, full_name, ign, role, division_id FROM users WHERE role IN ('player','community') AND is_journalist=0 AND division_id=? ORDER BY full_name ASC", actor.division_id);
        return json(rows, 200, origin);
      }

      // Personal training: every read/write is scoped to the authenticated owner or manager.
      if (url.pathname === "/api/training/schedules" && (request.method === "GET" || request.method === "POST")) {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        if (request.method === "GET") {
          let rows;
          if (actor.role === "admin") {
            rows = await all(db, "SELECT s.*, u.full_name AS player_name, u.ign AS player_ign, c.full_name AS creator_name FROM training_schedules s JOIN users u ON u.id=s.player_id JOIN users c ON c.id=s.created_by ORDER BY s.scheduled_at_utc DESC LIMIT 200");
          } else if (actor.role === "staff" && actor.staff_level === "manager") {
            rows = await all(db, "SELECT s.*, u.full_name AS player_name, u.ign AS player_ign, c.full_name AS creator_name FROM training_schedules s JOIN users u ON u.id=s.player_id JOIN users c ON c.id=s.created_by WHERE s.created_by=? OR s.player_id IN (SELECT id FROM users WHERE division_id=?) ORDER BY s.scheduled_at_utc DESC LIMIT 200", actor.id, actor.division_id);
          } else if (actor.role === "player" || actor.role === "community") {
            rows = await all(db, "SELECT s.*, u.full_name AS player_name, u.ign AS player_ign, c.full_name AS creator_name FROM training_schedules s JOIN users u ON u.id=s.player_id JOIN users c ON c.id=s.created_by WHERE s.player_id=? ORDER BY s.scheduled_at_utc DESC LIMIT 200", actor.id);
          } else {
            return json({ error: "Akses jadwal latihan tidak diizinkan" }, 403, origin);
          }
          return json(rows, 200, origin);
        }

        const parsed = await readBody();
        if (parsed.error) return parsed.error;
        const b = parsed.body || {};
        const scheduleType = String(b.schedule_type || "self_training");
        let playerId;
        if (scheduleType === "manager_assigned") {
          const manager = await requireManager();
          if (manager.error) return manager.error;
          playerId = Number(b.player_id);
        } else if (scheduleType === "self_training") {
          if (!["player", "community"].includes(actor.role)) return json({ error: "Hanya Player/Community yang dapat membuat jadwal latihan mandiri" }, 403, origin);
          playerId = actor.id;
        } else {
          return json({ error: "Jenis jadwal tidak valid" }, 400, origin);
        }
        if (!Number.isInteger(playerId) || playerId <= 0) return json({ error: "Pilih pemain/anggota yang valid" }, 400, origin);
        const target = await db.prepare("SELECT id, role, division_id FROM users WHERE id=? AND role IN ('player','community') AND is_journalist=0").bind(playerId).first();
        if (!target) return json({ error: "Pemain/anggota tidak ditemukan" }, 404, origin);
        if (scheduleType === "manager_assigned" && actor.role === "staff" && actor.division_id == null) return json({ error: "Akun Manager belum memiliki divisi penugasan" }, 403, origin);
        if (scheduleType === "manager_assigned" && actor.role === "staff" && actor.division_id != null && Number(target.division_id) !== Number(actor.division_id)) return json({ error: "Manager hanya dapat menetapkan jadwal untuk anggota dalam divisinya" }, 403, origin);
        if (scheduleType === "manager_assigned" && actor.role === "staff" && actor.staff_level !== "manager") {
          return json({ error: "Hanya Manager/Admin yang dapat menetapkan jadwal" }, 403, origin);
        }
        const title = String(b.title || "").trim();
        const trainingType = String(b.training_type || "").trim();
        const description = String(b.description || "").trim();
        const scheduledDate = new Date(String(b.scheduled_at_utc || ""));
        const timezone = String(b.timezone || "Asia/Jakarta").trim();
        const duration = Number(b.duration_minutes ?? 60);
        try { new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format(new Date()); }
        catch { return json({ error: "Zona waktu tidak valid" }, 400, origin); }
        if (title.length < 3 || title.length > 100 || !trainingType || trainingType.length > 60 ||
            description.length > 1000 || !Number.isFinite(scheduledDate.getTime()) ||
            scheduledDate.getTime() < Date.now() - 60000 || scheduledDate.getTime() > Date.now() + 90 * 86400000 ||
            !Number.isInteger(duration) || duration < 5 || duration > 480) {
          return json({ error: "Data jadwal tidak valid. Jadwal harus 1-90 hari ke depan dan durasi 5-480 menit." }, 400, origin);
        }
        const scheduledAt = scheduledDate.toISOString();
        const created = await db.prepare("INSERT INTO training_schedules (created_by, player_id, schedule_type, title, training_type, description, scheduled_at_utc, timezone, duration_minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
          .bind(actor.id, playerId, scheduleType, title, trainingType, description || null, scheduledAt, timezone, duration).run();
        const scheduleId = Number(created.meta?.last_row_id);
        const offsets = [1440, 60, 15, 0].filter(offset => scheduledDate.getTime() - offset * 60000 > Date.now());
        const jobs = offsets.map(offset => db.prepare("INSERT OR IGNORE INTO training_reminder_jobs (schedule_id, user_id, reminder_offset_minutes, due_at_utc) VALUES (?, ?, ?, ?)")
          .bind(scheduleId, playerId, offset, new Date(scheduledDate.getTime() - offset * 60000).toISOString()));
        await db.batch(jobs);
        await writeAudit({ actor, action: "training_schedule_create", entity: "training_schedule", entityId: scheduleId, summary: "Jadwal latihan dibuat", details: { player_id: playerId, schedule_type: scheduleType } });
        return json({ id: scheduleId, message: "Jadwal latihan berhasil dibuat" }, 201, origin);
      }

      const trainingScheduleMatch = url.pathname.match(/^\/api\/training\/schedules\/(\d+)$/);
      if (trainingScheduleMatch && request.method === "PATCH") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        const scheduleId = Number(trainingScheduleMatch[1]);
        const schedule = await db.prepare("SELECT id, created_by, player_id, schedule_type, status FROM training_schedules WHERE id=?").bind(scheduleId).first();
        if (!schedule) return json({ error: "Jadwal tidak ditemukan" }, 404, origin);
        const isOwner = Number(schedule.player_id) === Number(actor.id) && ["player", "community"].includes(actor.role);
        const isCreator = Number(schedule.created_by) === Number(actor.id) && actor.role === "staff" && actor.staff_level === "manager";
        const isAdmin = actor.role === "admin";
        if (!isOwner && !isCreator && !isAdmin) return json({ error: "Tidak memiliki akses ke jadwal ini" }, 403, origin);
        const parsed = await readBody();
        if (parsed.error) return parsed.error;
        const nextStatus = String(parsed.body?.status || "");
        if (!["completed", "cancelled"].includes(nextStatus)) return json({ error: "Status hanya dapat diubah menjadi completed atau cancelled" }, 400, origin);
        await db.batch([
          db.prepare("UPDATE training_schedules SET status=?, updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(nextStatus, scheduleId),
          db.prepare("UPDATE training_reminder_jobs SET status='cancelled' WHERE schedule_id=? AND status='pending'").bind(scheduleId),
          db.prepare("UPDATE whatsapp_message_outbox SET status='cancelled', updated_at=CURRENT_TIMESTAMP WHERE schedule_id=? AND status='pending'").bind(scheduleId)
        ]);
        await writeAudit({ actor, action: "training_schedule_status", entity: "training_schedule", entityId: scheduleId, summary: "Status jadwal latihan diperbarui", details: { status: nextStatus } });
        return json({ message: "Status jadwal diperbarui" }, 200, origin);
      }

      if (url.pathname === "/api/training/reminder-preferences" && (request.method === "GET" || request.method === "PUT")) {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        if (request.method === "GET") {
          const prefs = await db.prepare("SELECT enabled, remind_1440, remind_60, remind_15, remind_0 FROM training_reminder_preferences WHERE user_id=?").bind(actor.id).first();
          return json(prefs || { enabled: 1, remind_1440: 1, remind_60: 1, remind_15: 1, remind_0: 1 }, 200, origin);
        }
        const parsed = await readBody();
        if (parsed.error) return parsed.error;
        const b = parsed.body || {};
        const values = ["enabled", "remind_1440", "remind_60", "remind_15", "remind_0"].map(key => b[key] === undefined ? 1 : (b[key] === true || b[key] === 1 ? 1 : b[key] === false || b[key] === 0 ? 0 : -1));
        if (values.some(value => value < 0)) return json({ error: "Preferensi pengingat tidak valid" }, 400, origin);
        await db.prepare("INSERT INTO training_reminder_preferences (user_id, enabled, remind_1440, remind_60, remind_15, remind_0, updated_at) VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled, remind_1440=excluded.remind_1440, remind_60=excluded.remind_60, remind_15=excluded.remind_15, remind_0=excluded.remind_0, updated_at=CURRENT_TIMESTAMP")
          .bind(actor.id, ...values).run();
        return json({ message: "Preferensi pengingat disimpan" }, 200, origin);
      }

      if (url.pathname === "/api/notifications" && request.method === "GET") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        const rows = await all(db, "SELECT id, notification_type, title, message, action_url, read_at, created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 50", actor.id);
        return json(rows, 200, origin);
      }
      const notificationReadMatch = url.pathname.match(/^\/api\/notifications\/(\d+)\/read$/);
      if (notificationReadMatch && request.method === "POST") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        const result = await db.prepare("UPDATE notifications SET read_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?")
          .bind(Number(notificationReadMatch[1]), actor.id).run();
        if (!result.meta?.changes) return json({ error: "Notifikasi tidak ditemukan" }, 404, origin);
        return json({ message: "Notifikasi ditandai dibaca" }, 200, origin);
      }

      if (url.pathname === "/api/me/whatsapp" && request.method === "GET") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        const contact = await db.prepare("SELECT phone_e164, verified_at, opted_in_at, opted_out_at FROM whatsapp_contacts WHERE user_id=?").bind(actor.id).first();
        const phone = contact?.phone_e164 || "";
        const masked = phone ? phone.slice(0, 4) + "••••" + phone.slice(-3) : "";
        return json({
          phone_masked: masked,
          verified: Boolean(contact?.verified_at),
          opted_in: Boolean(contact?.opted_in_at && (!contact?.opted_out_at || contact.opted_out_at < contact.opted_in_at))
        }, 200, origin);
      }

      if (url.pathname === "/api/me/whatsapp/verification" && request.method === "POST") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        const parsed = await readBody();
        if (parsed.error) return parsed.error;
        const phone = String(parsed.body?.phone_e164 || "").trim();
        const consent = parsed.body?.consent === true;
        if (!/^\+[1-9]\d{7,14}$/.test(phone)) return json({ error: "Nomor harus menggunakan format internasional E.164, contoh +6281234567890" }, 400, origin);
        if (!consent) return json({ error: "Persetujuan menerima pengingat WhatsApp wajib diberikan" }, 400, origin);
        const apiVersion = String(env.WHATSAPP_API_VERSION || "v27.0");
        if (!/^v\d+\.\d+$/.test(apiVersion) || !env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID ||
            !env.WHATSAPP_OTP_SECRET || !env.WHATSAPP_OTP_TEMPLATE) {
          return json({ error: "Integrasi WhatsApp staging belum dikonfigurasi oleh Admin" }, 503, origin);
        }
        const existing = await db.prepare("SELECT user_id FROM whatsapp_contacts WHERE phone_e164=? AND user_id<>?").bind(phone, actor.id).first();
        if (existing) return json({ error: "Nomor WhatsApp tersebut sudah terhubung ke akun lain" }, 409, origin);
        const rate = await db.prepare("SELECT COUNT(*) AS total, MAX(created_at) AS last_created FROM whatsapp_verification_challenges WHERE user_id=? AND created_at >= datetime('now','-1 hour')").bind(actor.id).first();
        if (Number(rate?.total || 0) >= 5) return json({ error: "Batas permintaan kode tercapai. Coba lagi satu jam lagi." }, 429, origin);
        if (rate?.last_created && Date.now() - new Date(String(rate.last_created).replace(" ", "T") + "Z").getTime() < 60000) {
          return json({ error: "Tunggu satu menit sebelum meminta kode baru." }, 429, origin);
        }
        const random = new Uint32Array(1);
        crypto.getRandomValues(random);
        const otp = String(random[0] % 1000000).padStart(6, "0");
        const key = await crypto.subtle.importKey("raw", encoder.encode(env.WHATSAPP_OTP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
        const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(String(actor.id) + ":" + phone + ":" + otp));
        const codeHash = b64url(digest);
        const expiresAt = new Date(Date.now() + 5 * 60000).toISOString();
        await db.batch([
          db.prepare("UPDATE whatsapp_verification_challenges SET used_at=CURRENT_TIMESTAMP WHERE user_id=? AND used_at IS NULL").bind(actor.id),
          db.prepare("INSERT INTO whatsapp_verification_challenges (user_id, phone_e164, code_hash, expires_at) VALUES (?, ?, ?, ?)").bind(actor.id, phone, codeHash, expiresAt)
        ]);
        const sendResponse = await fetch("https://graph.facebook.com/" + apiVersion + "/" + encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID) + "/messages", {
          method: "POST",
          headers: { "Authorization": "Bearer " + env.WHATSAPP_ACCESS_TOKEN, "Content-Type": "application/json" },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            to: phone.slice(1),
            type: "template",
            template: {
              name: env.WHATSAPP_OTP_TEMPLATE,
              language: { code: env.WHATSAPP_OTP_TEMPLATE_LANGUAGE || "id" },
              components: [{ type: "body", parameters: [{ type: "text", text: otp }] }]
            }
          })
        });
        const sendData = await sendResponse.json().catch(() => ({}));
        if (!sendResponse.ok || !sendData.messages?.[0]?.id) {
          await db.prepare("UPDATE whatsapp_verification_challenges SET used_at=CURRENT_TIMESTAMP WHERE user_id=? AND code_hash=?").bind(actor.id, codeHash).run();
          console.error("WhatsApp OTP send rejected:", Number(sendData?.error?.code || sendResponse.status));
          return json({ error: "Meta belum menerima pesan verifikasi. Periksa template OTP dan konfigurasi WhatsApp Business." }, 502, origin);
        }
        return json({ message: "Kode verifikasi dikirim melalui WhatsApp. Kode berlaku 5 menit." }, 200, origin);
      }

      if (url.pathname === "/api/me/whatsapp/verify" && request.method === "POST") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        const parsed = await readBody();
        if (parsed.error) return parsed.error;
        const otp = String(parsed.body?.code || "").trim();
        if (!/^\d{6}$/.test(otp)) return json({ error: "Kode verifikasi harus terdiri dari 6 angka" }, 400, origin);
        if (!env.WHATSAPP_OTP_SECRET) return json({ error: "Verifikasi WhatsApp belum dikonfigurasi" }, 503, origin);
        const now = new Date().toISOString();
        const challenge = await db.prepare("SELECT id, phone_e164, code_hash, attempts FROM whatsapp_verification_challenges WHERE user_id=? AND used_at IS NULL AND expires_at>? ORDER BY id DESC LIMIT 1").bind(actor.id, now).first();
        if (!challenge || Number(challenge.attempts) >= 5) return json({ error: "Kode tidak tersedia atau sudah kedaluwarsa. Minta kode baru." }, 400, origin);
        const key = await crypto.subtle.importKey("raw", encoder.encode(env.WHATSAPP_OTP_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
        const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(String(actor.id) + ":" + challenge.phone_e164 + ":" + otp));
        const candidate = b64url(digest);
        let diff = candidate.length ^ String(challenge.code_hash).length;
        for (let i = 0; i < Math.max(candidate.length, String(challenge.code_hash).length); i++) {
          diff |= (candidate.charCodeAt(i) || 0) ^ (String(challenge.code_hash).charCodeAt(i) || 0);
        }
        if (diff !== 0) {
          await db.prepare("UPDATE whatsapp_verification_challenges SET attempts=MIN(attempts+1,5), used_at=CASE WHEN attempts+1>=5 THEN CURRENT_TIMESTAMP ELSE used_at END WHERE id=?").bind(challenge.id).run();
          return json({ error: "Kode verifikasi salah" }, 400, origin);
        }
        const consumed = await db.prepare("UPDATE whatsapp_verification_challenges SET used_at=CURRENT_TIMESTAMP WHERE id=? AND used_at IS NULL AND expires_at>?")
          .bind(challenge.id, now).run();
        if (!consumed.meta?.changes) return json({ error: "Kode sudah digunakan atau kedaluwarsa. Minta kode baru." }, 409, origin);
        await db.prepare("INSERT INTO whatsapp_contacts (user_id, phone_e164, verified_at, opted_in_at, opted_out_at, consent_source, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, NULL, 'dashboard_explicit_opt_in', CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET phone_e164=excluded.phone_e164, verified_at=CURRENT_TIMESTAMP, opted_in_at=CURRENT_TIMESTAMP, opted_out_at=NULL, consent_source=excluded.consent_source, updated_at=CURRENT_TIMESTAMP")
          .bind(actor.id, challenge.phone_e164).run();
        return json({ message: "Nomor WhatsApp berhasil diverifikasi. Pengingat WhatsApp aktif." }, 200, origin);
      }

      if (url.pathname === "/api/me/whatsapp/opt-out" && request.method === "POST") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Belum login" }, 401, origin);
        await db.batch([
          db.prepare("UPDATE whatsapp_contacts SET opted_out_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP WHERE user_id=?").bind(actor.id),
          db.prepare("UPDATE whatsapp_message_outbox SET status='cancelled', updated_at=CURRENT_TIMESTAMP WHERE user_id=? AND status IN ('pending','failed')").bind(actor.id)
        ]);
        return json({ message: "Pengingat WhatsApp dinonaktifkan" }, 200, origin);
      }


      // Strategy Hub access policy: authenticated Admin, Staff, Player, and Community only.
      // Each future Strategy Hub data endpoint must enforce the same role/ownership policy server-side.
      if (url.pathname === "/api/strategy/access" && request.method === "GET") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Login diperlukan untuk mengakses Strategy Hub" }, 401, origin);
        const allowedRoles = ["admin", "staff", "player", "community"];
        if (!allowedRoles.includes(actor.role)) {
          await writeAudit({ actor, action: "strategy_hub_access_denied", entity: "authorization", summary: "Akses Strategy Hub ditolak", status: "failed", details: { role: actor.role } });
          return json({ error: "Role akun tidak memiliki akses ke Strategy Hub" }, 403, origin);
        }
        const isAdmin = actor.role === "admin";
        return json({
          role: actor.role,
          capabilities: {
            enter_strategy_hub: true,
            view_character_database: isAdmin,
            manage_character_database: isAdmin,
            use_published_characters_in_builder: true,
            create_strategy_board: true,
            view_shared_boards: true,
            create_team_plans: true
          }
        }, 200, origin);
      }

      if (url.pathname === "/api/me" && request.method === "GET") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401, origin);
        const profile = await db.prepare("SELECT u.id, u.username, u.full_name, CASE WHEN u.is_journalist = 1 THEN 'journalist' ELSE u.role END AS role, u.staff_level, u.game_role, u.ign, u.in_game_player_id, u.photo_url, u.banner_url, u.age, u.bio, u.profile_links, u.rank_tier AS rank, u.joined_at, d.name AS division_name FROM users u LEFT JOIN divisions d ON d.id = u.division_id WHERE u.id = ?").bind(user.id).first();
        if (!profile) return json({ error: "User tidak ditemukan" }, 404, origin);
        try { profile.profile_links = JSON.parse(profile.profile_links || "[]"); } catch { profile.profile_links = []; }
        return json(profile, 200, origin);
      }

      if (url.pathname === "/api/me" && request.method === "PUT") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401, origin);
        let body;
        try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const fullName = String(body.full_name || "").trim();
        const ign = String(body.ign || "").trim() || null;
        const gameRole = body.game_role || null;
        const rank = body.rank || null;
        const age = body.age === "" || body.age === undefined || body.age === null ? null : Number(body.age);
        const bio = String(body.bio || "").trim();
        if (!fullName || fullName.length > 100) return json({ error: "Nama lengkap wajib diisi (maksimal 100 karakter)" }, 400, origin);
        if (ign && ign.length > 40) return json({ error: "IGN maksimal 40 karakter" }, 400, origin);
        if (gameRole && !VALID_GAME_ROLES.includes(gameRole)) return json({ error: "Role tidak valid" }, 400, origin);
        if (rank && !VALID_RANKS.includes(rank)) return json({ error: "Rank tidak valid" }, 400, origin);
        if (age !== null && (!Number.isInteger(age) || age < 5 || age > 100)) return json({ error: "Usia tidak valid" }, 400, origin);
        if (bio.length > 280) return json({ error: "Bio maksimal 280 karakter" }, 400, origin);
        let profileLinksJson = null;
        if (body.profile_links !== undefined) {
          const allowedPlatforms = new Set(["instagram", "tiktok", "youtube", "twitch", "discord", "x", "facebook", "linkedin", "website"]);
          if (!Array.isArray(body.profile_links) || body.profile_links.length > 5) return json({ error: "Maksimal 5 tautan profil" }, 400, origin);
          const normalized = [];
          const seenUrls = new Set();
          for (const item of body.profile_links) {
            if (!item || typeof item !== "object" || !allowedPlatforms.has(String(item.platform || ""))) return json({ error: "Platform tautan tidak valid" }, 400, origin);
            const rawUrl = String(item.url || "").trim();
            if (rawUrl.length > 500) return json({ error: "URL tautan terlalu panjang" }, 400, origin);
            let parsedUrl;
            try { parsedUrl = new URL(rawUrl); } catch { return json({ error: "Format URL tautan tidak valid" }, 400, origin); }
            if (parsedUrl.protocol !== "https:" || !parsedUrl.hostname || parsedUrl.username || parsedUrl.password ||
                parsedUrl.hostname === "localhost" || /\.(local|localhost|internal)$/i.test(parsedUrl.hostname) || !parsedUrl.hostname.includes(".") || /^[0-9.]+$/.test(parsedUrl.hostname) || parsedUrl.hostname.startsWith("[")) {
              return json({ error: "Tautan harus berupa alamat HTTPS publik yang valid" }, 400, origin);
            }
            const safeUrl = parsedUrl.toString();
            if (seenUrls.has(safeUrl)) return json({ error: "Tautan yang sama tidak boleh ditambahkan dua kali" }, 400, origin);
            seenUrls.add(safeUrl);
            normalized.push({ platform: String(item.platform), url: safeUrl });
          }
          profileLinksJson = JSON.stringify(normalized);
        }
        // photo_url/banner_url are changed only by the authenticated Storage upload endpoints.
        await db.prepare("UPDATE users SET full_name = ?, ign = ?, game_role = ?, age = ?, rank_tier = ?, bio = ?, profile_links = COALESCE(?, profile_links) WHERE id = ?")
          .bind(fullName, ign, gameRole, age, rank, bio || null, profileLinksJson, user.id).run();
        return json({ message: "Profil diperbarui" }, 200, origin);
      }

      if (url.pathname === "/api/me/password" && request.method === "PUT") {
        const user = await getAuthUser(request, env);
        if (!user) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401, origin);
        let body;
        try { body = await request.json(); } catch { return json({ error: "Format JSON tidak valid" }, 400, origin); }
        const current = String(body.current_password || "");
        const next = String(body.new_password || "");
        if (!current || next.length < 8) return json({ error: "Password lama wajib diisi dan password baru minimal 8 karakter" }, 400, origin);
        const row = await db.prepare("SELECT password_hash FROM users WHERE id = ?").bind(user.id).first();
        if (!row || !(await bcrypt.compare(current, row.password_hash))) return json({ error: "Password lama salah" }, 401, origin);
        const hash = await bcrypt.hash(next, 10);
        await db.prepare("UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?").bind(hash, user.id).run();
        return json({ message: "Password berhasil diganti. Silakan login kembali." }, 200, origin);
      }

      if (request.method === "GET" && url.pathname === "/api/community-bracket/data") {
        const row = await db.prepare("SELECT value FROM site_content WHERE key = ?").bind("community_bracket_url").first();
        const sourceUrl = normalizeChallongeUrl(row?.value, { allowLegacyHttp: true });
        if (!sourceUrl) return json({ url: "" }, 200, origin);
        const source = new URL(sourceUrl);
        if (!env.CHALLONGE_API_KEY) return json({ error: "Challonge API v1 key belum dikonfigurasi" }, 503, origin);
        const slug = source.pathname.split("/").filter(Boolean).pop();
        if (!slug || slug.toLowerCase() === "id") return json({ error: "ID turnamen Challonge tidak ditemukan" }, 400, origin);

        // API v1 GET endpoints can read public tournaments outside the API-key owner's account.
        // Keep the API key server-side; never expose it to the browser.
        const apiRoot = "https://api.challonge.com/v1/tournaments/" + encodeURIComponent(slug);
        const apiUrl = (suffix = "") => {
          const target = new URL(apiRoot + suffix + ".json");
          target.searchParams.set("api_key", env.CHALLONGE_API_KEY);
          return target.toString();
        };
        const [tournamentResponse, matchesResponse, participantsResponse] = await Promise.all([
          fetch(apiUrl()),
          fetch(apiUrl("/matches")),
          fetch(apiUrl("/participants"))
        ]);
        const failed = [tournamentResponse, matchesResponse, participantsResponse].find(response => !response.ok);
        if (failed) {
          const resource = failed === tournamentResponse ? "tournament" : failed === matchesResponse ? "matches" : "participants";
          let detail = "";
          try { detail = (await failed.text()).slice(0, 300); } catch {}
          return json({
            error: "Challonge API v1 gagal mengambil " + resource + " (HTTP " + failed.status + ").",
            failed_resource: resource,
            upstream_status: failed.status,
            detail: detail || undefined
          }, 502, origin);
        }
        const [tournamentPayload, matchesPayload, participantsPayload] = await Promise.all([
          tournamentResponse.json(), matchesResponse.json(), participantsResponse.json()
        ]);
        const tournament = tournamentPayload.tournament || tournamentPayload;
        const unwrap = (payload, key) => Array.isArray(payload) ? payload.map(item => item?.[key] || item).filter(Boolean) : [];
        const participantRows = unwrap(participantsPayload, "participant");
        const matchRows = unwrap(matchesPayload, "match");
        const participants = participantRows.map(item => ({
          id: item.id,
          name: item.name || item.username || "TBD",
          seed: item.seed ?? null
        }));
        const matches = matchRows.map(item => ({
          id: item.id,
          round: item.round,
          identifier: item.identifier || "",
          player1_id: item.player1_id ?? null,
          player2_id: item.player2_id ?? null,
          winner_id: item.winner_id ?? null,
          scores: item.scores_csv || item.scores || "",
          state: item.state || (item.winner_id ? "complete" : "pending"),
          order: item.suggested_play_order || item.match_number || 0
        }));
        return json({
          url: source.toString(),
          tournament: {
            name: tournament.name || "Community Tournament",
            state: tournament.state || "",
            tournament_type: tournament.tournament_type || ""
          },
          participants,
          matches,
          updated_at: new Date().toISOString()
        }, 200, origin);
      }

      if (request.method === "GET" && url.pathname === "/api/community-bracket") {
        const row = await db.prepare("SELECT value FROM site_content WHERE key = ?").bind("community_bracket_url").first();
        return json({ url: normalizeChallongeUrl(row?.value, { allowLegacyHttp: true }) }, 200, origin);
      }

      if (request.method === "GET" && ["/api/site-content", "/api/content"].includes(url.pathname)) {
        const publicContentKeys = [
          "hero_eyebrow","hero_title_line1","hero_title_line2","hero_title_accent","hero_tagline",
          "stat_founded","stat_members","stat_tournaments","stat_record",
          "intro_title","intro_paragraph_1","intro_paragraph_2","philosophy_text",
          "team_title","team_subtitle","community_title","community_subtitle",
          "community_hero_title","community_hero_description","community_stories_title","community_stories_intro",
          "community_join_title","community_join_description","community_join_button","community_directory_intro",
          "community_bracket_section_title","community_bracket_intro",
          "about_eyebrow","about_paragraph_1","about_paragraph_2","vision_text","mission_text","values_text",
          "timeline_2023_title","timeline_2023_desc","timeline_2024_title","timeline_2024_desc",
          "timeline_2025_title","timeline_2025_desc","timeline_2026_title","timeline_2026_desc",
          "contact_intro","contact_instagram_url","contact_tiktok_url","contact_discord_url","contact_email_url",
          "marquee_config"
        ];
        const placeholders = publicContentKeys.map(() => "?").join(", ");
        const rows = await all(db,
          "SELECT key, value FROM site_content WHERE key IN (" + placeholders + ") ORDER BY key",
          ...publicContentKeys
        );
        return json(Object.fromEntries(rows.map(row => [row.key, row.value])), 200, origin);
      }


      if (request.method === "GET" && url.pathname === "/api/reports/top10") {
        // Public leaderboard is match-only. Attendance is personal/internal data
        // and must not influence a publicly visible score.
        const leaders = await all(db,
          "SELECT u.id, u.full_name, u.ign, u.game_role, COUNT(m.id) AS total_matches, ROUND(AVG(m.rating), 1) AS avg_rating " +
          "FROM users u JOIN match_stats m ON m.user_id = u.id " +
          "WHERE u.role IN ('player', 'community') AND u.is_journalist=0 " +
          "GROUP BY u.id, u.full_name, u.ign, u.game_role " +
          "ORDER BY avg_rating DESC, total_matches DESC, u.id ASC LIMIT 10"
        );
        const top10 = leaders.map((r, i) => ({
          rank: i + 1,
          id: r.id,
          full_name: r.full_name,
          ign: r.ign,
          game_role: r.game_role,
          overall_score: Number(r.avg_rating || 0),
          avg_rating: Number(r.avg_rating || 0),
          total_matches: Number(r.total_matches || 0)
        }));
        return json(top10, 200, origin);
      }

      if (request.method === "GET" && url.pathname === "/api/dashboard/analytics") {
        const requestedMonths = Number(url.searchParams.get("months") || 6);
        const months = requestedMonths === 12 ? 12 : 6;
        const totals = await db.prepare("SELECT SUM(CASE WHEN role IN ('player','staff') THEN 1 ELSE 0 END) AS total_members, SUM(CASE WHEN role = 'player' THEN 1 ELSE 0 END) AS total_players, SUM(CASE WHEN role = 'staff' THEN 1 ELSE 0 END) AS total_staff, SUM(CASE WHEN role = 'community' AND is_journalist=0 THEN 1 ELSE 0 END) AS total_community FROM users").first();
        const divisions = await db.prepare("SELECT COUNT(*) AS active_divisions FROM divisions WHERE status = 'active'").first();
        const growthRows = await all(db, "SELECT substr(COALESCE(joined_at, created_at), 1, 7) AS month, role, COUNT(*) AS total FROM users WHERE role IN ('player','staff') AND substr(COALESCE(joined_at, created_at), 1, 7) >= strftime('%Y-%m', 'now', 'start of month', ? || ' months') GROUP BY month, role ORDER BY month ASC", String(-(months - 1)));
        const monthKeys = [];
        const current = new Date();
        current.setUTCDate(1);
        for (let i = months - 1; i >= 0; i--) {
          const d = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() - i, 1));
          monthKeys.push(d.toISOString().slice(0, 7));
        }
        const growth = monthKeys.map(month => {
          const rows = growthRows.filter(row => row.month === month);
          return { month, player: Number(rows.find(row => row.role === "player")?.total || 0), staff: Number(rows.find(row => row.role === "staff")?.total || 0) };
        });
        return json({
          totals: {
            total_members: Number(totals?.total_members || 0),
            active_divisions: Number(divisions?.active_divisions || 0),
            total_players: Number(totals?.total_players || 0),
            total_staff: Number(totals?.total_staff || 0),
            total_community: Number(totals?.total_community || 0)
          },
          growth,
          period_months: months
        }, 200, origin);
      }

      if (request.method === "GET" && url.pathname === "/api/journalist/rankings") {
        const rows = await all(db, "SELECT ROW_NUMBER() OVER (ORDER BY COUNT(n.id) DESC, MAX(n.published_at) DESC, COALESCE(NULLIF(u.full_name,''),u.username) ASC) AS rank, u.id, u.username, u.full_name, u.photo_url, COUNT(n.id) AS published_count, SUM(CASE WHEN n.article_type='news' THEN 1 ELSE 0 END) AS news_count, SUM(CASE WHEN n.article_type='journal' THEN 1 ELSE 0 END) AS journal_count, SUM(CASE WHEN n.article_type='tips' THEN 1 ELSE 0 END) AS tips_count, MAX(n.published_at) AS last_published_at FROM users u JOIN news_articles n ON n.author_user_id=u.id WHERE u.is_journalist=1 AND n.status='published' AND n.published_at IS NOT NULL GROUP BY u.id ORDER BY published_count DESC, last_published_at DESC, COALESCE(NULLIF(u.full_name,''),u.username) ASC LIMIT 10");
        return json(rows.map(row => ({ ...row, rank_title: Number(row.published_count)>=30 ? "Senior Editor" : Number(row.published_count)>=15 ? "Senior Reporter" : Number(row.published_count)>=5 ? "Reporter" : "Contributor" })), 200, origin);
      }
      if (request.method === "GET" && url.pathname === "/api/news") {
        const rows = await all(db, "SELECT n.id, n.title, n.slug, n.summary, n.body, n.cover_url, n.category, n.article_type, n.published_at, u.username AS author_username, u.full_name AS author_name, CASE WHEN u.is_journalist=1 THEN 'journalist' ELSE u.role END AS author_role FROM news_articles n LEFT JOIN users u ON u.id=n.author_user_id WHERE n.status='published' AND n.published_at IS NOT NULL ORDER BY n.published_at DESC, n.id DESC LIMIT 50");
        return json(rows, 200, origin);
      }

      if (request.method === "GET" && url.pathname === "/api/community-stories") {
        const rows = await all(db, "SELECT s.id, s.user_id, u.full_name, u.role, u.ign, COALESCE(NULLIF(s.photo_url, ''), u.photo_url) AS photo_url, s.role_label, s.story_text, s.story_quote, s.sort_order, s.is_featured FROM community_stories s JOIN users u ON u.id = s.user_id WHERE s.is_published = 1 ORDER BY s.is_featured DESC, s.sort_order ASC, s.id ASC");
        // Do not reveal whether unpublished/draft stories exist.
        return json({ managed: rows.length > 0, stories: rows.map(row => ({ ...row, storyRole: row.role === "community" ? "community" : row.role === "player" ? "player" : row.role === "journalist" ? "journalist" : "staff", community_story: row.story_text, story_quote: row.story_quote, is_featured: Boolean(row.is_featured) })) }, 200, origin);
      }

      // Member-managed Last Tournament showcase. One current entry per member.
      if (url.pathname === "/api/me/last-tournament" && request.method === "GET") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401, origin);
        const row = await db.prepare("SELECT name, organizer, event_date, game_title, team_name, result, caption, image_url, updated_at FROM member_last_tournaments WHERE user_id=?").bind(actor.id).first();
        return json({ tournament: row || null }, 200, origin);
      }
      if (url.pathname === "/api/me/last-tournament" && request.method === "DELETE") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401, origin);
        const previous = await db.prepare("SELECT image_url FROM member_last_tournaments WHERE user_id=?").bind(actor.id).first();
        await db.prepare("DELETE FROM member_last_tournaments WHERE user_id=?").bind(actor.id).run();
        if (previous?.image_url && env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
          try {
            const old = new URL(previous.image_url);
            const bucket = env.SUPABASE_PROFILE_BUCKET || "profile-staging";
            const prefix = "/storage/v1/object/public/" + bucket + "/";
            const path = old.pathname.startsWith(prefix) ? decodeURIComponent(old.pathname.slice(prefix.length)) : "";
            if (old.origin === new URL(env.SUPABASE_URL).origin && !old.search && !old.hash &&
                new RegExp("^users/" + actor.id + "/tournaments/last-[0-9]+-[0-9a-f-]+\\.(jpg|png|webp)$","i").test(path)) {
              const encoded = path.split("/").map(encodeURIComponent).join("/");
              await fetch(env.SUPABASE_URL.replace(/\/$/,"") + "/storage/v1/object/" + bucket + "/" + encoded,{method:"DELETE",headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY}});
            }
          } catch (error) { console.warn("Last Tournament image cleanup skipped:", String(error?.message||error).slice(0,120)); }
        }
        return json({ message: "Dokumentasi Last Tournament dihapus" }, 200, origin);
      }
      if (url.pathname === "/api/me/last-tournament" && request.method === "POST") {
        const actor = await getAuthUser(request, env);
        if (!actor) return json({ error: "Sesi tidak valid, silakan login ulang" }, 401, origin);
        if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ error: "Konfigurasi Supabase Storage belum dipasang di Worker" }, 503, origin);
        const requestBytes = await readLimitedBody(request, 2 * 1024 * 1024 + 96 * 1024);
        if (!requestBytes) return json({ error: "Ukuran upload maksimal 2 MB" }, 413, origin);
        let form;
        try { form = await new Response(requestBytes,{headers:{"Content-Type":request.headers.get("Content-Type")||""}}).formData(); }
        catch { return json({ error: "Format upload tidak valid" }, 400, origin); }
        const file=form.get("file");
        if (!(file instanceof File) || file.size<1 || file.size>2*1024*1024) return json({error:"Dokumentasi gambar wajib dipilih, maksimal 2 MB"},400,origin);
        const bytes=new Uint8Array(await file.arrayBuffer());
        let mime=null,extension=null;
        if(bytes.length>=3&&bytes[0]===0xff&&bytes[1]===0xd8&&bytes[2]===0xff){mime="image/jpeg";extension="jpg";}
        else if(bytes.length>=8&&[0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>bytes[i]===v)){mime="image/png";extension="png";}
        else if(bytes.length>=12&&String.fromCharCode(...bytes.slice(0,4))==="RIFF"&&String.fromCharCode(...bytes.slice(8,12))==="WEBP"){mime="image/webp";extension="webp";}
        if(!mime)return json({error:"File harus JPG, PNG, atau WebP"},415,origin);
        const imageValidation=await validateImageBytes(bytes,mime);
        if(!imageValidation.valid)return json({error:"Gambar tidak valid atau melewati batas 4096 × 4096 dan 8 megapiksel"},400,origin);
        const name=String(form.get("name")||"").trim().slice(0,120);
        const organizer=String(form.get("organizer")||"").trim().slice(0,120);
        const eventDate=String(form.get("event_date")||"");
        const gameTitle=String(form.get("game_title")||"").trim().slice(0,80);
        const teamName=String(form.get("team_name")||"").trim().slice(0,100);
        const result=String(form.get("result")||"").trim().slice(0,100);
        const caption=String(form.get("caption")||"").trim().slice(0,500);
        if(name.length<2)return json({error:"Nama turnamen wajib diisi"},400,origin);
        if(!validDate(eventDate))return json({error:"Tanggal turnamen tidak valid"},400,origin);
        const bucket=env.SUPABASE_PROFILE_BUCKET||"profile-staging";
        const objectPath="users/"+actor.id+"/tournaments/last-"+Date.now()+"-"+crypto.randomUUID()+"."+extension;
        const encoded=objectPath.split("/").map(encodeURIComponent).join("/");
        const uploadUrl=env.SUPABASE_URL.replace(/\/$/,"")+"/storage/v1/object/"+bucket+"/"+encoded;
        const uploaded=await fetch(uploadUrl,{method:"POST",headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY,"Content-Type":mime,"Cache-Control":"public, max-age=31536000"},body:bytes});
        if(!uploaded.ok){console.error("Last Tournament upload failed:",uploaded.status);return json({error:"Supabase Storage gagal menerima dokumentasi"},502,origin);}
        const imageUrl=env.SUPABASE_URL.replace(/\/$/,"")+"/storage/v1/object/public/"+bucket+"/"+encoded;
        const previous=await db.prepare("SELECT image_url FROM member_last_tournaments WHERE user_id=?").bind(actor.id).first();
        try {
          await db.prepare("INSERT INTO member_last_tournaments (user_id,name,organizer,event_date,game_title,team_name,result,caption,image_url,updated_at) VALUES (?,?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(user_id) DO UPDATE SET name=excluded.name,organizer=excluded.organizer,event_date=excluded.event_date,game_title=excluded.game_title,team_name=excluded.team_name,result=excluded.result,caption=excluded.caption,image_url=excluded.image_url,updated_at=CURRENT_TIMESTAMP")
            .bind(actor.id,name,organizer||null,eventDate,gameTitle||null,teamName||null,result||null,caption||null,imageUrl).run();
        } catch(error) {
          try { await fetch(uploadUrl,{method:"DELETE",headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY}}); } catch {}
          throw error;
        }
        if(previous?.image_url&&previous.image_url!==imageUrl){
          try{
            const old=new URL(previous.image_url),expected=new URL(env.SUPABASE_URL).origin,prefix="/storage/v1/object/public/"+bucket+"/";
            const oldPath=old.pathname.startsWith(prefix)?decodeURIComponent(old.pathname.slice(prefix.length)):"";
            if(old.origin===expected&&!old.search&&!old.hash&&new RegExp("^users/"+actor.id+"/tournaments/last-[0-9]+-[0-9a-f-]+\\.(jpg|png|webp)$","i").test(oldPath)){
              const encodedOld=oldPath.split("/").map(encodeURIComponent).join("/");
              await fetch(env.SUPABASE_URL.replace(/\/$/,"")+"/storage/v1/object/"+bucket+"/"+encodedOld,{method:"DELETE",headers:{apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:"Bearer "+env.SUPABASE_SERVICE_ROLE_KEY}});
            }
          }catch(error){console.warn("Previous Last Tournament cleanup skipped:",String(error?.message||error).slice(0,120));}
        }
        return json({message:"Last Tournament berhasil disimpan",tournament:{name,organizer,event_date:eventDate,game_title:gameTitle,team_name:teamName,result,caption,image_url:imageUrl}},200,origin);
      }

      // Admin-managed official career records. Members cannot self-assign verified history.
      const careerAdminMatch = url.pathname.match(/^\/api\/admin\/member-career\/(\d+)\/(competitions|achievements)(?:\/(\d+))?$/);
      if (careerAdminMatch && ["GET","POST","DELETE"].includes(request.method)) {
        const auth = await requireAdmin(); if (auth.error) return auth.error;
        const memberId = Number(careerAdminMatch[1]), kind = careerAdminMatch[2], recordId = careerAdminMatch[3] ? Number(careerAdminMatch[3]) : null;
        const member = await db.prepare("SELECT id, role FROM users WHERE id=? AND role IN ('player','community') AND is_journalist=0").bind(memberId).first();
        if (!member) return json({ error: "Anggota tidak ditemukan" }, 404, origin);
        const table = kind === "competitions" ? "member_competition_history" : "member_achievements";
        if (request.method === "GET") {
          const rows = kind === "competitions"
            ? await all(db, "SELECT id, name, event_type, event_date AS date, team_name, result, description FROM member_competition_history WHERE user_id=? ORDER BY event_date DESC, id DESC LIMIT 100", memberId)
            : await all(db, "SELECT id, title, achievement_date AS date, description FROM member_achievements WHERE user_id=? ORDER BY achievement_date DESC, id DESC LIMIT 100", memberId);
          return json({ rows }, 200, origin);
        }
        if (request.method === "DELETE") {
          if (!recordId) return json({ error: "ID catatan wajib diisi" }, 400, origin);
          const deleted = await db.prepare("DELETE FROM " + table + " WHERE id=? AND user_id=?").bind(recordId,memberId).run();
          if (!Number(deleted.meta?.changes || 0)) return json({ error: "Catatan tidak ditemukan" }, 404, origin);
          await writeAudit({actor:auth.actor,action:"member_career_record_delete",entity:kind,entityId:String(recordId),summary:"Riwayat karier resmi anggota dihapus",details:{member_id:memberId}});
          return json({message:"Catatan riwayat dihapus"},200,origin);
        }
        const parsed = await readBody(); if(parsed.error)return parsed.error;
        const b=parsed.body||{};
        const name=String(kind==="competitions"?(b.name||""):(b.title||"")).trim().slice(0,160);
        const date=String(b.date||"");
        const team=String(b.team_name||"").trim().slice(0,120);
        const result=String(b.result||"").trim().slice(0,120);
        const description=String(b.description||"").trim().slice(0,1000);
        if(name.length<2||!validDate(date))return json({error:"Nama dan tanggal yang valid wajib diisi"},400,origin);
        if(kind==="competitions"){
          const eventType=String(b.event_type||"Tournament").trim();
          if (!["Tournament","League","Qualifier","Showmatch","Other"].includes(eventType)) return json({error:"Jenis event tidak valid"},400,origin);
          await db.prepare("INSERT INTO member_competition_history (user_id,name,event_type,event_date,team_name,result,description,created_by) VALUES (?,?,?,?,?,?,?,?)")
            .bind(memberId,name,eventType,date,team||null,result||null,description||null,auth.actor.id).run();
        } else {
          await db.prepare("INSERT INTO member_achievements (user_id,title,achievement_date,description,created_by) VALUES (?,?,?,?,?)")
            .bind(memberId,name,date,description||null,auth.actor.id).run();
        }
        await writeAudit({actor:auth.actor,action:"member_career_record_create",entity:kind,summary:"Riwayat karier resmi anggota ditambahkan",details:{member_id:memberId,name,date}});
        return json({message:"Riwayat resmi anggota berhasil ditambahkan"},201,origin);
      }

      // Public member profile: explicit allowlist only; never expose account/security fields.
      const publicProfileMatch = url.pathname.match(/^\/api\/public\/profile\/([a-zA-Z0-9._-]{2,40})(?:\/(followers|following|follow|visit|recent-visitors))?$/);
      if (publicProfileMatch) {
        const profileUsername = publicProfileMatch[1].toLowerCase();
        const action = publicProfileMatch[2] || "";
        const target = await db.prepare(
          "SELECT u.id, u.username, u.full_name, CASE WHEN u.is_journalist=1 THEN 'journalist' ELSE u.role END AS role, u.game_role, u.rank_tier, u.ign, u.photo_url, u.banner_url, u.bio, u.profile_links, u.joined_at, d.name AS division_name FROM users u LEFT JOIN divisions d ON d.id=u.division_id WHERE lower(u.username)=? AND (u.role IN ('player','community') OR u.is_journalist=1)"
        ).bind(profileUsername).first();
        // Uniform 404 for unavailable, ineligible, or non-public account types.
        if (!target) return json({ error: "Profil tidak ditemukan" }, 404, origin);

        if (action === "visit" && request.method === "POST") {
          if (!env.JWT_SECRET) return json({ error: "Pencatatan kunjungan belum dikonfigurasi" }, 503, origin);
          const visitor = await getAuthUser(request, env);
          if (visitor?.id === target.id) {
            return json({ message: "Kunjungan profil sendiri tidak dihitung" }, 200, origin);
          }

          // Never trust a client-generated visitor key: it can be reset to inflate
          // unique visits. Use a keyed digest so raw IP addresses are never stored.
          const visitorIdentity = visitor
            ? "user:" + visitor.id
            : "ip:" + (request.headers.get("CF-Connecting-IP") || "unknown");
          const key = await crypto.subtle.importKey(
            "raw",
            encoder.encode(env.JWT_SECRET),
            { name: "HMAC", hash: "SHA-256" },
            false,
            ["sign"]
          );
          const digest = await crypto.subtle.sign(
            "HMAC",
            key,
            encoder.encode("3spada-profile-visitor:v1:" + visitorIdentity)
          );
          const visitorHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");

          await db.prepare("INSERT INTO profile_visits (profile_user_id, visitor_hash, first_seen_at, last_seen_at) VALUES (?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT(profile_user_id, visitor_hash) DO UPDATE SET last_seen_at=CURRENT_TIMESTAMP")
            .bind(target.id, visitorHash).run();
          if (visitor) {
            await db.prepare("INSERT INTO profile_recent_visitors (profile_user_id, visitor_user_id, last_seen_at) VALUES (?, ?, CURRENT_TIMESTAMP) ON CONFLICT(profile_user_id, visitor_user_id) DO UPDATE SET last_seen_at=CURRENT_TIMESTAMP")
              .bind(target.id, visitor.id).run();
          }
          return json({ message: "Kunjungan tercatat" }, 200, origin);
        }

        if (action === "follow" && (request.method === "POST" || request.method === "DELETE")) {
          const actor = await getAuthUser(request, env);
          if (!actor) return json({ error: "Login diperlukan untuk mengikuti profil" }, 401, origin);
          if (actor.id === target.id) return json({ error: "Kamu tidak dapat mengikuti profil sendiri" }, 400, origin);
          if (request.method === "POST") {
            await db.prepare("INSERT INTO profile_follows (follower_user_id, followed_user_id) VALUES (?, ?) ON CONFLICT(follower_user_id, followed_user_id) DO NOTHING")
              .bind(actor.id, target.id).run();
          } else {
            await db.prepare("DELETE FROM profile_follows WHERE follower_user_id=? AND followed_user_id=?")
              .bind(actor.id, target.id).run();
          }
          const counts = await db.prepare("SELECT (SELECT COUNT(*) FROM profile_follows WHERE followed_user_id=?) AS followers_count, (SELECT COUNT(*) FROM profile_follows WHERE follower_user_id=?) AS following_count")
            .bind(target.id, target.id).first();
          return json({ following: request.method === "POST", ...counts }, 200, origin);
        }

        if (action === "recent-visitors" && request.method === "GET") {
          const actor = await getAuthUser(request, env);
          if (!actor || actor.id !== target.id) return json({ error: "Daftar pengunjung hanya dapat dilihat pemilik profil" }, 403, origin);
          const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 30));
          const rows = await all(db,
            "SELECT u.username, u.ign, u.full_name, u.photo_url, CASE WHEN u.is_journalist=1 THEN 'journalist' ELSE u.role END AS role, v.last_seen_at FROM profile_recent_visitors v JOIN users u ON u.id=v.visitor_user_id WHERE v.profile_user_id=? ORDER BY v.last_seen_at DESC LIMIT ?",
            target.id, limit);
          return json({ users: rows, limit }, 200, origin);
        }

        if ((action === "followers" || action === "following") && request.method === "GET") {
          const actor = await getAuthUser(request, env);
          const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 30));
          const cursor = Math.max(0, Number(url.searchParams.get("offset")) || 0);
          const relation = action === "followers" ? "follower_user_id" : "followed_user_id";
          const join = action === "followers" ? "followed_user_id" : "follower_user_id";
          const rows = await all(db,
            "SELECT u.username, u.ign, u.full_name, u.photo_url, CASE WHEN u.is_journalist=1 THEN 'journalist' ELSE u.role END AS role FROM profile_follows f JOIN users u ON u.id=f." + relation +
            " WHERE f." + join + "=? ORDER BY f.created_at DESC LIMIT ? OFFSET ?",
            target.id, limit, cursor);
          return json({ users: rows, limit, offset: cursor }, 200, origin);
        }

        if (!action && request.method === "GET") {
          const actor = await getAuthUser(request, env);
          const counts = await db.prepare(
            "SELECT (SELECT COUNT(*) FROM profile_visits WHERE profile_user_id=?) AS visitors_count, (SELECT COUNT(*) FROM profile_follows WHERE followed_user_id=?) AS followers_count, (SELECT COUNT(*) FROM profile_follows WHERE follower_user_id=?) AS following_count"
          ).bind(target.id, target.id, target.id).first();
          const following = actor && actor.id !== target.id
            ? Boolean(await db.prepare("SELECT 1 AS yes FROM profile_follows WHERE follower_user_id=? AND followed_user_id=?").bind(actor.id, target.id).first())
            : false;
          let links = [];
          try { links = JSON.parse(target.profile_links || "[]"); } catch { links = []; }
          return json({
            profile: {
              username: target.username, full_name: target.full_name, ign: target.ign,
              role: target.role, game_role: target.game_role, rank: target.rank_tier,
              photo_url: target.photo_url, banner_url: target.banner_url, bio: target.bio,
              profile_links: Array.isArray(links) ? links : [], division_name: target.division_name,
              joined_at: target.joined_at, visitors_count: counts?.visitors_count || 0,
              followers_count: counts?.followers_count || 0, following_count: counts?.following_count || 0,
              is_following: following, is_owner: Boolean(actor && actor.id === target.id),
              team_history: [...(target.division_name ? [{team_name:target.division_name, date:null, note:"Saat ini", is_current:true}] : []), ...await all(db, "SELECT CASE WHEN h.to_division_id IS NULL THEN old_div.name ELSE new_div.name END AS team_name, old_div.name AS from_team, new_div.name AS to_team, h.changed_at AS date, h.note, 0 AS is_current FROM division_membership_history h LEFT JOIN divisions old_div ON old_div.id=h.from_division_id LEFT JOIN divisions new_div ON new_div.id=h.to_division_id WHERE h.member_id=? ORDER BY h.changed_at DESC, h.id DESC LIMIT 50", target.id)],
              competition_history: await all(db, "SELECT name, event_type, event_date AS date, team_name, result, description FROM member_competition_history WHERE user_id=? ORDER BY event_date DESC, id DESC LIMIT 50", target.id),
              achievements: await all(db, "SELECT title, achievement_date AS date, description FROM member_achievements WHERE user_id=? ORDER BY achievement_date DESC, id DESC LIMIT 50", target.id),
              last_tournament: await db.prepare("SELECT name, organizer, event_date AS date, game_title, team_name, result, caption, image_url, updated_at FROM member_last_tournaments WHERE user_id=?").bind(target.id).first()
            }
          }, 200, origin);
        }
        return json({ error: "Metode tidak diizinkan" }, 405, origin);
      }

      const publicQueries = {
        "/api/events": "SELECT id, event_date, name, location, tag FROM events ORDER BY event_date ASC",
        "/api/team-matches": "SELECT id, match_date, opponent, score, result FROM team_matches ORDER BY match_date DESC",
        "/api/matches": "SELECT id, match_date, opponent, score, result FROM team_matches ORDER BY match_date DESC",
        "/api/sponsors": "SELECT id, name, kind FROM sponsors ORDER BY id ASC",
        "/api/achievements": "SELECT id, title, description, year FROM achievements ORDER BY year DESC, id DESC",
        "/api/roster": "SELECT u.id, u.username, u.full_name, u.role, u.game_role, u.rank_tier AS rank, u.ign, u.photo_url, u.profile_links, u.division_id, d.name AS division_name, d.slug AS division_slug, d.color AS division_color FROM users u LEFT JOIN divisions d ON d.id = u.division_id AND d.status = 'active' WHERE u.role IN ('player','staff','admin') AND u.is_journalist=0 ORDER BY d.sort_order, d.name, u.role DESC, u.full_name ASC",
        "/api/community-roster": "SELECT id, username, full_name, game_role, rank_tier AS rank, ign, photo_url, profile_links FROM users WHERE role = 'community' AND is_journalist=0 ORDER BY full_name ASC"
      };
      if (request.method === "GET" && publicQueries[url.pathname]) {
        return json(await all(db, publicQueries[url.pathname]), 200, origin);
      }

      return json({ error: "Endpoint belum tersedia pada migrasi D1 tahap awal", path: url.pathname }, 404, origin);
    } catch (error) {
      console.error("3SPADA D1 API error:", error);
      return json({ error: "Terjadi kesalahan pada API" }, 500, origin);
    }
  },

  async scheduled(controller, env, ctx) {
    const tasks = [
      closeAttendanceThroughDate(env, controller.scheduledTime)
        .then(result => console.log("Attendance auto-close:", JSON.stringify(result)))
        .catch(error => { console.error("Attendance auto-close failed:", error); throw error; }),
      processTrainingReminders(env, controller.scheduledTime)
        .then(result => console.log("Training reminders:", JSON.stringify(result)))
        .catch(error => { console.error("Training reminders failed:", error); throw error; })
    ];
    await Promise.all(tasks);
  }
};
