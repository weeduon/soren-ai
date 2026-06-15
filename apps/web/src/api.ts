export type User = {
  id: string;
  email: string;
  role: "user" | "admin";
  displayName: string | null;
  ageConfirmed: boolean;
  membershipPlan: string;
  membershipExpiresAt: string;
  defaultCharacterId: string;
};

export type Character = {
  id: string;
  name: string;
  gender: string;
  archetype: string;
  avatar: string;
  description: string;
  tone: string;
};

export type ProviderStatus = {
  key: string;
  label: string;
  model: string;
  configured: boolean;
};

export type Conversation = {
  id: string;
  title: string;
  source: string;
  characterId: string;
  characterName: string;
  createdAt: string;
  updatedAt: string;
};

export type Message = {
  id: string;
  sender: "user" | "assistant";
  content: string;
  attachments: Array<{ id: string; name: string; mimeType: string; size: number; url: string }>;
  provider?: string;
  model?: string;
  createdAt: string;
};

export type AdminStats = {
  users: number;
  active_members: number;
  conversations: number;
  messages: number;
  unused_cards: number;
};

const API_BASE = import.meta.env.VITE_API_BASE || "";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new ApiError(data.error || "请求失败", response.status);
  }
  return data as T;
}

export async function uploadFile(file: File, token: string) {
  const form = new FormData();
  form.append("file", file);
  const response = await fetch(`${API_BASE}/api/uploads`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}` },
    body: form
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(data.error || "上传失败", response.status);
  return data.upload as { id: string; name: string; mimeType: string; size: number; url: string };
}

