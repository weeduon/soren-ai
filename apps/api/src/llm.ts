import fs from "node:fs/promises";
import { config, isProviderKey, providers, type ProviderKey } from "./config";
import type { Character, UploadRecord } from "./types";

type ChatMessage =
  | { role: "system" | "assistant"; content: string }
  | { role: "user"; content: string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }> };

interface ProviderResponse {
  content: string;
  provider: ProviderKey;
  model: string;
  usage?: unknown;
}

export function getProvider(provider?: string): ProviderKey {
  if (isProviderKey(provider)) return provider;
  if (isProviderKey(config.defaultProvider)) return config.defaultProvider;
  return "openai";
}

export function listProviderStatus() {
  return Object.entries(providers).map(([key, provider]) => ({
    key,
    label: provider.label,
    model: provider.model,
    configured: Boolean(provider.apiKey)
  }));
}

function systemPrompt(character: Character) {
  return [
    character.systemPrompt,
    "产品名：Soren AI。",
    "输出要求：始终使用中文，语气自然像真实聊天；优先回应用户情绪，再推进对话；不要用条目化说教，除非用户明确要求。",
    "记忆要求：只能基于当前会话上下文和用户明确提供的信息来延续，不要编造现实经历或隐私。",
    "商业要求：如果用户询问会员、卡密或 QQ 使用，引导去 Soren AI 前台或使用 /激活 指令。"
  ].join("\n");
}

async function uploadToContentParts(content: string, uploads: UploadRecord[]) {
  const parts: Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }> = [
    { type: "text", text: content || "用户发送了附件。" }
  ];

  for (const upload of uploads) {
    if (upload.mime_type.startsWith("image/") && upload.size_bytes <= 18 * 1024 * 1024) {
      const bytes = await fs.readFile(upload.storage_path);
      parts.push({
        type: "image_url",
        image_url: {
          url: `data:${upload.mime_type};base64,${bytes.toString("base64")}`
        }
      });
    } else {
      parts.push({
        type: "text",
        text: `用户上传了一个附件：${upload.original_name}，类型 ${upload.mime_type}，大小 ${upload.size_bytes} bytes。`
      });
    }
  }

  return parts;
}

export async function callLlm(input: {
  provider?: string;
  character: Character;
  history: Array<{ sender: string; content: string }>;
  userContent: string;
  uploads: UploadRecord[];
}): Promise<ProviderResponse> {
  const providerKey = getProvider(input.provider);
  const provider = providers[providerKey];

  if (!provider.apiKey) {
    return {
      provider: providerKey,
      model: provider.model,
      content: `（演示模式）我已经收到你的消息了。当前还没有配置 ${provider.label} 的 API Key，所以我会先用预览回复陪你：你刚刚说的“${input.userContent || "附件"}”，我会记在这段对话里。配置模型密钥后，我就可以用“${input.character.name}”的完整人设继续回应。`
    };
  }

  const messages: ChatMessage[] = [
    { role: "system", content: systemPrompt(input.character) },
    ...input.history.slice(-24).map((item) => ({
      role: item.sender === "assistant" ? "assistant" as const : "user" as const,
      content: item.content
    }))
  ];

  messages.push({
    role: "user",
    content: input.uploads.length ? await uploadToContentParts(input.userContent, input.uploads) : input.userContent
  });

  const url = `${provider.baseUrl.replace(/\/$/, "")}/chat/completions`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${provider.apiKey}`
    },
    body: JSON.stringify({
      model: provider.model,
      messages,
      temperature: 0.88,
      top_p: 0.92,
      max_tokens: 1200
    })
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`模型接口错误：${response.status} ${text.slice(0, 400)}`);
  }

  const data = await response.json() as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: unknown;
  };

  return {
    provider: providerKey,
    model: provider.model,
    content: data.choices?.[0]?.message?.content?.trim() || "我在，但刚刚那一瞬间没有组织好语言。你再靠近一点说给我听？",
    usage: data.usage
  };
}

