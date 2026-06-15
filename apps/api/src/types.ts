import type { Request } from "express";

export type UserRole = "user" | "admin";

export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
  displayName: string | null;
  ageConfirmed: boolean;
  membershipPlan: string;
  membershipExpiresAt: string;
  defaultCharacterId: string;
  qqOpenId?: string | null;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

export interface Character {
  id: string;
  name: string;
  gender: string;
  archetype: string;
  avatar: string;
  description: string;
  systemPrompt: string;
  tone: string;
  enabled: boolean;
}

export interface UploadRecord {
  id: string;
  user_id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  storage_path: string;
  public_path: string;
}

export interface ChatInput {
  user: AuthUser;
  content: string;
  characterId?: string;
  conversationId?: string;
  provider?: string;
  attachmentIds?: string[];
  source?: "web" | "qq";
}

export interface ChatResult {
  conversationId: string;
  assistantMessage: string;
  provider: string;
  model: string;
}

