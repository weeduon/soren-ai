import { query } from "./db";
import { isMembershipActive } from "./auth";
import { callLlm, getProvider } from "./llm";
import type { Character, ChatInput, ChatResult, UploadRecord } from "./types";

interface CharacterRow {
  id: string;
  name: string;
  gender: string;
  archetype: string;
  avatar: string;
  description: string;
  system_prompt: string;
  tone: string;
  enabled: boolean;
}

export function mapCharacter(row: CharacterRow): Character {
  return {
    id: row.id,
    name: row.name,
    gender: row.gender,
    archetype: row.archetype,
    avatar: row.avatar,
    description: row.description,
    systemPrompt: row.system_prompt,
    tone: row.tone,
    enabled: row.enabled
  };
}

export async function getCharacter(id: string) {
  const result = await query<CharacterRow>(
    `SELECT id, name, gender, archetype, avatar, description, system_prompt, tone, enabled
     FROM characters WHERE id = $1 AND enabled = TRUE`,
    [id]
  );
  return result.rowCount ? mapCharacter(result.rows[0]) : null;
}

export async function listCharacters() {
  const result = await query<CharacterRow>(
    `SELECT id, name, gender, archetype, avatar, description, system_prompt, tone, enabled
     FROM characters
     WHERE enabled = TRUE
     ORDER BY created_at ASC`
  );
  return result.rows.map(mapCharacter);
}

async function loadUploads(userId: string, ids: string[] = []) {
  if (!ids.length) return [];
  const result = await query<UploadRecord>(
    `SELECT id, user_id, original_name, mime_type, size_bytes, storage_path, public_path
     FROM uploads
     WHERE user_id = $1 AND id = ANY($2::uuid[])`,
    [userId, ids]
  );
  return result.rows;
}

export async function handleChat(input: ChatInput): Promise<ChatResult> {
  const trimmed = (input.content || "").trim();
  if (!trimmed && !input.attachmentIds?.length) {
    throw new Error("请输入消息或上传附件");
  }

  if (!input.user.ageConfirmed) {
    throw new Error("请先确认你已年满 18 岁");
  }

  if (!isMembershipActive(input.user)) {
    throw new Error("会员或试用已到期，请使用卡密激活");
  }

  const characterId = input.characterId || input.user.defaultCharacterId || "xiaonaigou";
  const character = await getCharacter(characterId);
  if (!character) {
    throw new Error("角色不存在或已停用");
  }

  const uploads = await loadUploads(input.user.id, input.attachmentIds || []);
  let conversationId = input.conversationId;

  if (conversationId) {
    const owner = await query<{ id: string }>(
      `SELECT id FROM conversations WHERE id = $1 AND user_id = $2`,
      [conversationId, input.user.id]
    );
    if (!owner.rowCount) {
      throw new Error("对话不存在");
    }
  } else {
    const title = trimmed ? trimmed.slice(0, 32) : `${character.name} 附件对话`;
    const conversation = await query<{ id: string }>(
      `INSERT INTO conversations (user_id, character_id, title, source)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [input.user.id, character.id, title, input.source || "web"]
    );
    conversationId = conversation.rows[0].id;
  }

  const attachmentPayload = uploads.map((upload) => ({
    id: upload.id,
    name: upload.original_name,
    mimeType: upload.mime_type,
    size: upload.size_bytes,
    url: upload.public_path
  }));

  const userMessage = await query<{ id: string }>(
    `INSERT INTO messages (conversation_id, user_id, sender, content, attachments)
     VALUES ($1, $2, 'user', $3, $4::jsonb)
     RETURNING id`,
    [conversationId, input.user.id, trimmed, JSON.stringify(attachmentPayload)]
  );

  const historyResult = await query<{ sender: string; content: string }>(
    `SELECT sender, content
     FROM messages
     WHERE conversation_id = $1 AND id <> $2
     ORDER BY created_at DESC
     LIMIT 24`,
    [conversationId, userMessage.rows[0].id]
  );
  const history = historyResult.rows.reverse();
  const provider = getProvider(input.provider);
  const answer = await callLlm({
    provider,
    character,
    history,
    userContent: trimmed,
    uploads
  });

  await query(
    `INSERT INTO messages (conversation_id, sender, content, provider, model, usage)
     VALUES ($1, 'assistant', $2, $3, $4, $5::jsonb)`,
    [conversationId, answer.content, answer.provider, answer.model, JSON.stringify(answer.usage || {})]
  );
  await query(
    `UPDATE conversations
     SET updated_at = now(), character_id = $1
     WHERE id = $2`,
    [character.id, conversationId]
  );

  return {
    conversationId,
    assistantMessage: answer.content,
    provider: answer.provider,
    model: answer.model
  };
}

