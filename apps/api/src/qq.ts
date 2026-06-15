import { randomBytes } from "node:crypto";
import { config } from "./config";
import { hashPassword, toAuthUser } from "./auth";
import { handleChat, listCharacters } from "./chat";
import { activateCardForUser } from "./cards";
import { query } from "./db";
import type { AuthUser } from "./types";

type OneBotEvent = {
  post_type?: string;
  message_type?: "private" | "group";
  user_id?: number;
  group_id?: number;
  message?: string | Array<{ type: string; data?: Record<string, string> }>;
  raw_message?: string;
  sender?: { nickname?: string };
};

function extractText(event: OneBotEvent) {
  if (typeof event.raw_message === "string" && event.raw_message.trim()) return event.raw_message.trim();
  if (typeof event.message === "string") return event.message.trim();
  if (Array.isArray(event.message)) {
    return event.message
      .map((part) => {
        if (part.type === "text") return part.data?.text || "";
        if (part.type === "image") return "[图片]";
        if (part.type === "video") return "[视频]";
        return "";
      })
      .join("")
      .trim();
  }
  return "";
}

async function getOrCreateQqUser(event: OneBotEvent): Promise<AuthUser> {
  const qqId = String(event.user_id || "");
  if (!qqId) throw new Error("无法识别 QQ 用户");

  const existing = await query<{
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
    `SELECT id, email, role, display_name, age_confirmed, membership_plan,
            membership_expires_at, default_character_id, qq_open_id
     FROM users WHERE qq_open_id = $1`,
    [qqId]
  );
  if (existing.rowCount) return toAuthUser(existing.rows[0]);

  const passwordHash = await hashPassword(randomBytes(18).toString("base64url"));
  const email = `qq_${qqId}@soren.local`;
  const created = await query<{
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
    `INSERT INTO users (email, password_hash, display_name, qq_open_id, age_confirmed)
     VALUES ($1, $2, $3, $4, FALSE)
     RETURNING id, email, role, display_name, age_confirmed, membership_plan,
               membership_expires_at, default_character_id, qq_open_id`,
    [email, passwordHash, event.sender?.nickname || `QQ ${qqId}`, qqId]
  );
  return toAuthUser(created.rows[0]);
}

async function sendOneBotReply(event: OneBotEvent, message: string) {
  if (!config.qqOneBotHttpUrl) return;
  const endpoint = event.message_type === "group" ? "send_group_msg" : "send_private_msg";
  const body = event.message_type === "group"
    ? { group_id: event.group_id, message }
    : { user_id: event.user_id, message };

  await fetch(`${config.qqOneBotHttpUrl.replace(/\/$/, "")}/${endpoint}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(config.qqOneBotAccessToken ? { authorization: `Bearer ${config.qqOneBotAccessToken}` } : {})
    },
    body: JSON.stringify(body)
  }).catch(() => undefined);
}

export async function handleOneBotEvent(event: OneBotEvent) {
  if (event.post_type && event.post_type !== "message") return "";
  if (!event.user_id || !event.message_type) return "";
  if (event.message_type === "group" && !config.qqEnableGroupChat) return "";

  const user = await getOrCreateQqUser(event);
  const text = extractText(event);
  if (!text) return "";

  let reply = "";

  if (text === "/帮助" || text.toLowerCase() === "/help") {
    reply = "Soren AI 指令：/成年确认、/角色、/切换 角色名、/激活 卡密。确认成年并有试用/会员后，直接发消息就可以聊天。";
  } else if (text === "/成年确认") {
    await query("UPDATE users SET age_confirmed = TRUE WHERE id = $1", [user.id]);
    reply = "已确认。你现在可以开始使用 Soren AI。";
  } else if (text === "/角色") {
    const characters = await listCharacters();
    reply = characters.map((item) => `${item.name}：${item.description}`).join("\n");
  } else if (text.startsWith("/切换")) {
    const name = text.replace("/切换", "").trim();
    const characters = await listCharacters();
    const target = characters.find((item) => item.id === name || item.name === name);
    if (!target) {
      reply = "没有找到这个角色。发送 /角色 查看可选角色。";
    } else {
      await query("UPDATE users SET default_character_id = $1 WHERE id = $2", [target.id, user.id]);
      reply = `已切换为：${target.name}`;
    }
  } else if (text.startsWith("/激活")) {
    const code = text.replace("/激活", "").trim();
    if (!code) {
      reply = "请发送：/激活 你的卡密";
    } else {
      const result = await activateCardForUser(user, code);
      reply = `激活成功：${result.plan}，到期时间 ${new Date(result.membershipExpiresAt).toLocaleString("zh-CN")}`;
    }
  } else {
    const result = await handleChat({
      user,
      content: text,
      characterId: user.defaultCharacterId,
      provider: undefined,
      source: "qq"
    });
    reply = result.assistantMessage;
  }

  await sendOneBotReply(event, reply);
  return reply;
}

