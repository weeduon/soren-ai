import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { NextFunction, Response } from "express";
import { config } from "./config";
import { query } from "./db";
import type { AuthUser, AuthedRequest } from "./types";

interface DbUser {
  id: string;
  email: string;
  role: "user" | "admin";
  display_name: string | null;
  age_confirmed: boolean;
  membership_plan: string;
  membership_expires_at: string;
  default_character_id: string;
  qq_open_id: string | null;
}

export function toAuthUser(row: DbUser): AuthUser {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    displayName: row.display_name,
    ageConfirmed: row.age_confirmed,
    membershipPlan: row.membership_plan,
    membershipExpiresAt: row.membership_expires_at,
    defaultCharacterId: row.default_character_id,
    qqOpenId: row.qq_open_id
  };
}

export function signToken(user: AuthUser) {
  return jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: "30d" });
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export function isMembershipActive(user: AuthUser) {
  return user.role === "admin" || new Date(user.membershipExpiresAt).getTime() > Date.now();
}

export async function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!token) {
      res.status(401).json({ error: "未登录" });
      return;
    }

    const payload = jwt.verify(token, config.jwtSecret) as { sub?: string };
    if (!payload.sub) {
      res.status(401).json({ error: "登录已失效" });
      return;
    }

    const result = await query<DbUser>(
      `SELECT id, email, role, display_name, age_confirmed, membership_plan,
              membership_expires_at, default_character_id, qq_open_id
       FROM users WHERE id = $1`,
      [payload.sub]
    );
    if (!result.rowCount) {
      res.status(401).json({ error: "账号不存在" });
      return;
    }

    req.user = toAuthUser(result.rows[0]);
    next();
  } catch {
    res.status(401).json({ error: "登录已失效" });
  }
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (req.user?.role !== "admin") {
    res.status(403).json({ error: "需要管理员权限" });
    return;
  }
  next();
}

