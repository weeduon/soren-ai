import fs from "node:fs";
import path from "node:path";
import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";
import { config } from "./config";
import { hashPassword, requireAdmin, requireAuth, signToken, toAuthUser, verifyPassword } from "./auth";
import { activateCardForUser, createCards, planDurations } from "./cards";
import { handleChat, listCharacters } from "./chat";
import { query } from "./db";
import { listProviderStatus } from "./llm";
import { handleOneBotEvent } from "./qq";
import type { AuthedRequest } from "./types";

const asyncHandler = (handler: (req: any, res: Response, next: NextFunction) => Promise<unknown>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next);
  };
};

fs.mkdirSync(config.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, config.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 12);
    cb(null, `${uuidv4()}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: config.maxUploadMb * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/") || file.mimetype.startsWith("video/")) cb(null, true);
    else cb(new Error("仅支持图片或视频"));
  }
});

export function createApp() {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: "3mb" }));
  app.use("/uploads", express.static(config.uploadDir));
  app.use(rateLimit({ windowMs: 60_000, limit: 120 }));

  app.get("/health", (_req, res) => {
    res.json({ ok: true, name: "Soren AI", time: new Date().toISOString() });
  });

  app.get("/api/meta", (_req, res) => {
    res.json({
      brand: "Soren AI",
      providers: listProviderStatus(),
      plans: planDurations
    });
  });

  app.post("/api/auth/register", asyncHandler(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const displayName = String(req.body.displayName || "").trim() || null;
    const ageConfirmed = Boolean(req.body.ageConfirmed);

    if (!email.includes("@")) throw new Error("请输入有效邮箱");
    if (password.length < 8) throw new Error("密码至少 8 位");
    if (!ageConfirmed) throw new Error("需要确认已年满 18 岁");

    const passwordHash = await hashPassword(password);
    const result = await query<{
      id: string;
      email: string;
      role: "user" | "admin";
      display_name: string | null;
      age_confirmed: boolean;
      membership_plan: string;
      membership_expires_at: string;
      default_character_id: string;
      qq_open_id: string | null;
    }>(
      `INSERT INTO users (email, password_hash, display_name, age_confirmed)
       VALUES ($1, $2, $3, TRUE)
       RETURNING id, email, role, display_name, age_confirmed, membership_plan,
                 membership_expires_at, default_character_id, qq_open_id`,
      [email, passwordHash, displayName]
    );
    const user = toAuthUser(result.rows[0]);
    res.json({ token: signToken(user), user });
  }));

  app.post("/api/auth/login", asyncHandler(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const result = await query<{
      id: string;
      email: string;
      password_hash: string;
      role: "user" | "admin";
      display_name: string | null;
      age_confirmed: boolean;
      membership_plan: string;
      membership_expires_at: string;
      default_character_id: string;
      qq_open_id: string | null;
    }>(
      `SELECT id, email, password_hash, role, display_name, age_confirmed,
              membership_plan, membership_expires_at, default_character_id, qq_open_id
       FROM users WHERE email = $1`,
      [email]
    );
    if (!result.rowCount || !(await verifyPassword(password, result.rows[0].password_hash))) {
      res.status(401).json({ error: "邮箱或密码错误" });
      return;
    }
    await query("UPDATE users SET last_login_at = now() WHERE id = $1", [result.rows[0].id]);
    const user = toAuthUser(result.rows[0]);
    res.json({ token: signToken(user), user });
  }));

  app.get("/api/me", requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
    res.json({ user: req.user, providers: listProviderStatus() });
  }));

  app.get("/api/characters", requireAuth, asyncHandler(async (_req, res) => {
    res.json({ characters: await listCharacters() });
  }));

  app.patch("/api/me/default-character", requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
    const characterId = String(req.body.characterId || "");
    await query("UPDATE users SET default_character_id = $1 WHERE id = $2", [characterId, req.user!.id]);
    res.json({ ok: true });
  }));

  app.post("/api/cards/activate", requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
    const result = await activateCardForUser(req.user!, String(req.body.code || ""));
    res.json(result);
  }));

  app.post("/api/uploads", requireAuth, upload.single("file"), asyncHandler(async (req: AuthedRequest, res) => {
    if (!req.file) throw new Error("没有收到文件");
    const publicPath = `/uploads/${req.file.filename}`;
    const result = await query<{ id: string }>(
      `INSERT INTO uploads (user_id, original_name, mime_type, size_bytes, storage_path, public_path)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [req.user!.id, req.file.originalname, req.file.mimetype, req.file.size, req.file.path, publicPath]
    );
    res.json({
      upload: {
        id: result.rows[0].id,
        name: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        url: publicPath
      }
    });
  }));

  app.get("/api/conversations", requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
    const result = await query(
      `SELECT c.id, c.title, c.source, c.character_id AS "characterId", ch.name AS "characterName",
              c.created_at AS "createdAt", c.updated_at AS "updatedAt"
       FROM conversations c
       JOIN characters ch ON ch.id = c.character_id
       WHERE c.user_id = $1
       ORDER BY c.updated_at DESC
       LIMIT 80`,
      [req.user!.id]
    );
    res.json({ conversations: result.rows });
  }));

  app.get("/api/conversations/:id/messages", requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
    const owner = await query("SELECT id FROM conversations WHERE id = $1 AND user_id = $2", [req.params.id, req.user!.id]);
    if (!owner.rowCount) throw new Error("对话不存在");
    const result = await query(
      `SELECT id, sender, content, attachments, provider, model, created_at AS "createdAt"
       FROM messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [req.params.id]
    );
    res.json({ messages: result.rows });
  }));

  app.post("/api/chat", requireAuth, asyncHandler(async (req: AuthedRequest, res) => {
    const result = await handleChat({
      user: req.user!,
      content: String(req.body.content || ""),
      characterId: req.body.characterId ? String(req.body.characterId) : undefined,
      conversationId: req.body.conversationId ? String(req.body.conversationId) : undefined,
      provider: req.body.provider ? String(req.body.provider) : undefined,
      attachmentIds: Array.isArray(req.body.attachmentIds) ? req.body.attachmentIds.map(String) : [],
      source: "web"
    });
    res.json(result);
  }));

  app.post("/api/qq/onebot", asyncHandler(async (req, res) => {
    if (config.qqWebhookSecret && req.headers["x-soren-qq-secret"] !== config.qqWebhookSecret) {
      res.status(401).json({ error: "invalid qq secret" });
      return;
    }
    const reply = await handleOneBotEvent(req.body);
    res.json({ ok: true, reply });
  }));

  app.get("/api/admin/stats", requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
    const result = await query(`
      SELECT
        (SELECT count(*)::int FROM users) AS users,
        (SELECT count(*)::int FROM users WHERE membership_expires_at > now()) AS active_members,
        (SELECT count(*)::int FROM conversations) AS conversations,
        (SELECT count(*)::int FROM messages) AS messages,
        (SELECT count(*)::int FROM activation_cards WHERE used_count < max_uses) AS unused_cards
    `);
    res.json({ stats: result.rows[0] });
  }));

  app.get("/api/admin/users", requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT id, email, role, display_name AS "displayName", age_confirmed AS "ageConfirmed",
              membership_plan AS "membershipPlan", membership_expires_at AS "membershipExpiresAt",
              qq_open_id AS "qqOpenId", created_at AS "createdAt", last_login_at AS "lastLoginAt"
       FROM users
       ORDER BY created_at DESC
       LIMIT 300`
    );
    res.json({ users: result.rows });
  }));

  app.get("/api/admin/conversations", requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT c.id, c.title, c.source, c.updated_at AS "updatedAt", u.email, ch.name AS "characterName",
              (SELECT count(*)::int FROM messages m WHERE m.conversation_id = c.id) AS "messageCount"
       FROM conversations c
       JOIN users u ON u.id = c.user_id
       JOIN characters ch ON ch.id = c.character_id
       ORDER BY c.updated_at DESC
       LIMIT 300`
    );
    res.json({ conversations: result.rows });
  }));

  app.get("/api/admin/conversations/:id/messages", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    const result = await query(
      `SELECT id, sender, content, attachments, provider, model, created_at AS "createdAt"
       FROM messages
       WHERE conversation_id = $1
       ORDER BY created_at ASC`,
      [req.params.id]
    );
    res.json({ messages: result.rows });
  }));

  app.get("/api/admin/cards", requireAuth, requireAdmin, asyncHandler(async (_req, res) => {
    const result = await query(
      `SELECT id, plan, duration_days AS "durationDays", max_uses AS "maxUses",
              used_count AS "usedCount", note, expires_at AS "expiresAt", created_at AS "createdAt"
       FROM activation_cards
       ORDER BY created_at DESC
       LIMIT 500`
    );
    res.json({ cards: result.rows });
  }));

  app.post("/api/admin/cards", requireAuth, requireAdmin, asyncHandler(async (req: AuthedRequest, res) => {
    const codes = await createCards(req.user!, {
      plan: String(req.body.plan || "monthly"),
      count: Number(req.body.count || 1),
      durationDays: req.body.durationDays ? Number(req.body.durationDays) : undefined,
      note: req.body.note ? String(req.body.note) : undefined
    });
    res.json({ codes });
  }));

  app.patch("/api/admin/characters/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    await query(
      `UPDATE characters
       SET name = COALESCE($2, name),
           description = COALESCE($3, description),
           system_prompt = COALESCE($4, system_prompt),
           tone = COALESCE($5, tone),
           enabled = COALESCE($6, enabled),
           updated_at = now()
       WHERE id = $1`,
      [
        req.params.id,
        req.body.name ?? null,
        req.body.description ?? null,
        req.body.systemPrompt ?? null,
        req.body.tone ?? null,
        typeof req.body.enabled === "boolean" ? req.body.enabled : null
      ]
    );
    res.json({ ok: true });
  }));

  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: error.message || "请求失败" });
  });

  return app;
}
