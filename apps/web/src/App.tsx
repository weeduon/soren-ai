import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bot,
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  Database,
  ImagePlus,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Users
} from "lucide-react";
import {
  api,
  uploadFile,
  type AdminStats,
  type Character,
  type Conversation,
  type Message,
  type ProviderStatus,
  type User
} from "./api";

type UploadItem = { id: string; name: string; mimeType: string; size: number; url: string };
type AdminTab = "overview" | "users" | "conversations" | "cards";

const tokenKey = "soren_token";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(value));
}

function membershipText(user: User | null) {
  if (!user) return "";
  const expires = new Date(user.membershipExpiresAt);
  const active = expires.getTime() > Date.now() || user.role === "admin";
  return active ? `${user.membershipPlan} · ${expires.toLocaleDateString("zh-CN")} 到期` : "试用/会员已到期";
}

function isActiveMember(user: User | null) {
  if (!user) return false;
  return user.role === "admin" || new Date(user.membershipExpiresAt).getTime() > Date.now();
}

export function App() {
  const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || "");
  const [user, setUser] = useState<User | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [provider, setProvider] = useState("openai");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [view, setView] = useState<"chat" | "admin">("chat");
  const [cardCode, setCardCode] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const selectedCharacterId = user?.defaultCharacterId || characters[0]?.id || "xiaonaigou";
  const selectedCharacter = useMemo(
    () => characters.find((item) => item.id === selectedCharacterId) || characters[0],
    [characters, selectedCharacterId]
  );

  async function bootstrap(nextToken = token) {
    if (!nextToken) return;
    try {
      const me = await api<{ user: User; providers: ProviderStatus[] }>("/api/me", {}, nextToken);
      const [characterData, conversationData] = await Promise.all([
        api<{ characters: Character[] }>("/api/characters", {}, nextToken),
        api<{ conversations: Conversation[] }>("/api/conversations", {}, nextToken)
      ]);
      setUser(me.user);
      setProviders(me.providers);
      setCharacters(characterData.characters);
      setConversations(conversationData.conversations);
      if (!provider && me.providers[0]) setProvider(me.providers[0].key);
      if (conversationData.conversations[0] && !currentConversationId) {
        await openConversation(conversationData.conversations[0].id, nextToken);
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "登录状态已失效");
      logout();
    }
  }

  function logout() {
    localStorage.removeItem(tokenKey);
    setToken("");
    setUser(null);
    setMessages([]);
    setConversations([]);
    setCurrentConversationId("");
  }

  async function openConversation(id: string, nextToken = token) {
    setCurrentConversationId(id);
    const data = await api<{ messages: Message[] }>(`/api/conversations/${id}/messages`, {}, nextToken);
    setMessages(data.messages);
  }

  async function refreshConversations() {
    if (!token) return;
    const data = await api<{ conversations: Conversation[] }>("/api/conversations", {}, token);
    setConversations(data.conversations);
  }

  async function changeCharacter(characterId: string) {
    if (!token || !user) return;
    await api("/api/me/default-character", {
      method: "PATCH",
      body: JSON.stringify({ characterId })
    }, token);
    setUser({ ...user, defaultCharacterId: characterId });
    setCurrentConversationId("");
    setMessages([]);
  }

  async function handleFiles(files: FileList | null) {
    if (!files || !token) return;
    setBusy(true);
    setNotice("正在上传附件...");
    try {
      const uploaded: UploadItem[] = [];
      for (const file of Array.from(files)) {
        uploaded.push(await uploadFile(file, token));
      }
      setUploads((current) => [...current, ...uploaded]);
      setNotice("附件已准备好");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "上传失败");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function sendMessage() {
    if (!token || busy) return;
    const content = draft.trim();
    if (!content && uploads.length === 0) return;
    setBusy(true);
    setNotice("");
    try {
      const result = await api<{ conversationId: string; assistantMessage: string }>("/api/chat", {
        method: "POST",
        body: JSON.stringify({
          content,
          conversationId: currentConversationId || undefined,
          characterId: selectedCharacterId,
          provider,
          attachmentIds: uploads.map((item) => item.id)
        })
      }, token);
      setDraft("");
      setUploads([]);
      await refreshConversations();
      await openConversation(result.conversationId);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "发送失败");
    } finally {
      setBusy(false);
    }
  }

  async function activateCard() {
    if (!cardCode.trim() || !token) return;
    setBusy(true);
    try {
      const result = await api<{ plan: string; membershipExpiresAt: string }>("/api/cards/activate", {
        method: "POST",
        body: JSON.stringify({ code: cardCode })
      }, token);
      setNotice(`激活成功，${new Date(result.membershipExpiresAt).toLocaleDateString("zh-CN")} 到期`);
      setCardCode("");
      await bootstrap();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "激活失败");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    bootstrap();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  if (!token || !user) {
    return <AuthScreen onAuthed={(nextToken) => {
      localStorage.setItem(tokenKey, nextToken);
      setToken(nextToken);
      bootstrap(nextToken);
    }} />;
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup">
          <div className="brand-mark">S</div>
          <div>
            <strong>Soren AI</strong>
            <span>情感陪伴系统</span>
          </div>
        </div>

        <nav className="nav-stack">
          <button className={view === "chat" ? "nav-button active" : "nav-button"} onClick={() => setView("chat")}>
            <MessageSquare size={18} /> 聊天
          </button>
          {user.role === "admin" && (
            <button className={view === "admin" ? "nav-button active" : "nav-button"} onClick={() => setView("admin")}>
              <LayoutDashboard size={18} /> 管理
            </button>
          )}
        </nav>

        <section className="side-section">
          <div className="section-title">
            <Sparkles size={16} /> 角色
          </div>
          <div className="role-list">
            {characters.map((character) => (
              <button
                key={character.id}
                className={character.id === selectedCharacterId ? "role-row active" : "role-row"}
                onClick={() => changeCharacter(character.id)}
              >
                <span className="avatar-chip">{character.avatar}</span>
                <span>
                  <strong>{character.name}</strong>
                  <small>{character.tone}</small>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="side-section history-section">
          <div className="section-title">
            <Bot size={16} /> 最近对话
          </div>
          <div className="history-list">
            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                className={conversation.id === currentConversationId ? "history-row active" : "history-row"}
                onClick={() => openConversation(conversation.id)}
              >
                <span>{conversation.title}</span>
                <small>{conversation.characterName} · {formatDate(conversation.updatedAt)}</small>
              </button>
            ))}
          </div>
        </section>
      </aside>

      {view === "admin" ? (
        <AdminPanel token={token} />
      ) : (
        <section className="workspace">
          <header className="topbar">
            <div>
              <p className="eyebrow">当前角色</p>
              <h1>{selectedCharacter?.name || "Soren AI"}</h1>
              <span>{selectedCharacter?.description}</span>
            </div>
            <div className="top-actions">
              <select value={provider} onChange={(event) => setProvider(event.target.value)} aria-label="选择模型">
                {providers.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}{item.configured ? "" : " 未配置"}
                  </option>
                ))}
              </select>
              <button className="icon-button" title="刷新" onClick={() => bootstrap()}>
                <RefreshCw size={18} />
              </button>
              <button className="icon-button" title="退出" onClick={logout}>
                <LogOut size={18} />
              </button>
            </div>
          </header>

          <div className="chat-grid">
            <section className="chat-panel">
              <div className="message-stream">
                {messages.length === 0 && (
                  <div className="empty-state">
                    <div className="empty-glyph"><Sparkles size={28} /></div>
                    <h2>选择一个角色，开始你的 Soren AI 对话</h2>
                    <p>注册即赠 3 天试用。图片可以直接发给多模态模型；视频会先作为对话附件保存。</p>
                  </div>
                )}

                {messages.map((message) => (
                  <article key={message.id} className={message.sender === "user" ? "message mine" : "message ai"}>
                    <div className="message-meta">
                      <span>{message.sender === "user" ? "你" : selectedCharacter?.name || "Soren"}</span>
                      <time>{formatDate(message.createdAt)}</time>
                    </div>
                    <p>{message.content}</p>
                    {message.attachments?.length > 0 && (
                      <div className="attachment-grid">
                        {message.attachments.map((attachment) => (
                          <a key={attachment.id} href={attachment.url} target="_blank" rel="noreferrer">
                            {attachment.mimeType.startsWith("image/") ? (
                              <img src={attachment.url} alt={attachment.name} />
                            ) : (
                              <span><UploadCloud size={18} /> {attachment.name}</span>
                            )}
                          </a>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
                <div ref={endRef} />
              </div>

              <footer className="composer">
                {uploads.length > 0 && (
                  <div className="upload-tray">
                    {uploads.map((item) => (
                      <button key={item.id} onClick={() => setUploads((current) => current.filter((upload) => upload.id !== item.id))}>
                        {item.mimeType.startsWith("image/") ? <img src={item.url} alt={item.name} /> : <UploadCloud size={16} />}
                        <span>{item.name}</span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="composer-row">
                  <input ref={fileRef} type="file" accept="image/*,video/*" multiple hidden onChange={(event) => handleFiles(event.target.files)} />
                  <button className="icon-button" title="上传图片或视频" onClick={() => fileRef.current?.click()}>
                    <ImagePlus size={20} />
                  </button>
                  <textarea
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder={isActiveMember(user) ? "输入消息，Enter 发送，Shift+Enter 换行" : "试用或会员已到期，请先激活卡密"}
                  />
                  <button className="send-button" disabled={busy || (!draft.trim() && uploads.length === 0)} onClick={sendMessage}>
                    <Send size={18} /> 发送
                  </button>
                </div>
                {notice && <p className="notice-line">{notice}</p>}
              </footer>
            </section>

            <aside className="inspector">
              <section className="info-block">
                <div className="info-title"><Crown size={16} /> 会员</div>
                <strong>{membershipText(user)}</strong>
                <div className="activate-row">
                  <input value={cardCode} onChange={(event) => setCardCode(event.target.value)} placeholder="输入卡密" />
                  <button onClick={activateCard} disabled={busy}><KeyRound size={16} /> 激活</button>
                </div>
              </section>

              <section className="info-block">
                <div className="info-title"><Settings size={16} /> 模型状态</div>
                <div className="provider-list">
                  {providers.map((item) => (
                    <div key={item.key} className="provider-row">
                      <span>{item.label}</span>
                      <small>{item.model}</small>
                      <b className={item.configured ? "ok" : "warn"}>{item.configured ? "已配置" : "待配置"}</b>
                    </div>
                  ))}
                </div>
              </section>

              <section className="info-block">
                <div className="info-title"><ShieldCheck size={16} /> 规则</div>
                <p>成人向互动仅限明确成年人、自愿、合法的幻想或情感陪伴。角色可以浓烈，但边界必须清楚。</p>
              </section>
            </aside>
          </div>
        </section>
      )}
    </main>
  );
}

function AuthScreen({ onAuthed }: { onAuthed: (token: string) => void }) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const path = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const data = await api<{ token: string }>(path, {
        method: "POST",
        body: JSON.stringify({ email, password, displayName, ageConfirmed })
      });
      onAuthed(data.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : "操作失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-panel">
        <div className="brand-lockup auth-brand">
          <div className="brand-mark">S</div>
          <div>
            <strong>Soren AI</strong>
            <span>私有化情感聊天系统</span>
          </div>
        </div>
        <div className="auth-copy">
          <p className="eyebrow">Cyber Companion Console</p>
          <h1>登录后直接进入你的角色工作台</h1>
          <p>邮箱账号、3 天试用、卡密会员、QQ OneBot 接入和管理后台已经集成。</p>
        </div>
        <div className="auth-form">
          <div className="segmented">
            <button className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>登录</button>
            <button className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>注册</button>
          </div>
          {mode === "register" && (
            <label>
              昵称
              <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="想被怎么称呼" />
            </label>
          )}
          <label>
            邮箱
            <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
          </label>
          <label>
            密码
            <input value={password} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="至少 8 位" />
          </label>
          {mode === "register" && (
            <label className="check-row">
              <input type="checkbox" checked={ageConfirmed} onChange={(event) => setAgeConfirmed(event.target.checked)} />
              <span>我确认已年满 18 岁，并同意仅在自愿、合法边界内使用。</span>
            </label>
          )}
          <button className="primary-wide" onClick={submit} disabled={busy}>
            <ShieldCheck size={18} /> {busy ? "处理中..." : mode === "login" ? "登录" : "注册并试用 3 天"}
          </button>
          {error && <p className="notice-line error">{error}</p>}
        </div>
      </section>
    </main>
  );
}

function AdminPanel({ token }: { token: string }) {
  const [tab, setTab] = useState<AdminTab>("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [conversations, setConversations] = useState<any[]>([]);
  const [cards, setCards] = useState<any[]>([]);
  const [plan, setPlan] = useState("monthly");
  const [count, setCount] = useState(10);
  const [generated, setGenerated] = useState<string[]>([]);
  const [notice, setNotice] = useState("");

  async function load() {
    const [statsData, userData, conversationData, cardData] = await Promise.all([
      api<{ stats: AdminStats }>("/api/admin/stats", {}, token),
      api<{ users: any[] }>("/api/admin/users", {}, token),
      api<{ conversations: any[] }>("/api/admin/conversations", {}, token),
      api<{ cards: any[] }>("/api/admin/cards", {}, token)
    ]);
    setStats(statsData.stats);
    setUsers(userData.users);
    setConversations(conversationData.conversations);
    setCards(cardData.cards);
  }

  async function generateCards() {
    const data = await api<{ codes: string[] }>("/api/admin/cards", {
      method: "POST",
      body: JSON.stringify({ plan, count })
    }, token);
    setGenerated(data.codes);
    setNotice(`已生成 ${data.codes.length} 张卡密`);
    await load();
  }

  useEffect(() => {
    load().catch((error) => setNotice(error instanceof Error ? error.message : "加载失败"));
  }, []);

  const tabs: Array<{ key: AdminTab; label: string; icon: JSX.Element }> = [
    { key: "overview", label: "总览", icon: <Database size={16} /> },
    { key: "users", label: "用户", icon: <Users size={16} /> },
    { key: "conversations", label: "对话", icon: <MessageSquare size={16} /> },
    { key: "cards", label: "卡密", icon: <CreditCard size={16} /> }
  ];

  return (
    <section className="workspace admin-workspace">
      <header className="topbar">
        <div>
          <p className="eyebrow">Admin Console</p>
          <h1>管理后台</h1>
          <span>用户、对话和卡密都在这里管理。</span>
        </div>
        <button className="icon-button" title="刷新" onClick={load}><RefreshCw size={18} /></button>
      </header>

      <div className="admin-layout">
        <nav className="admin-tabs">
          {tabs.map((item) => (
            <button key={item.key} className={tab === item.key ? "active" : ""} onClick={() => setTab(item.key)}>
              {item.icon} {item.label}
            </button>
          ))}
        </nav>

        <div className="admin-content">
          {tab === "overview" && (
            <div className="metric-grid">
              <Metric label="用户" value={stats?.users} />
              <Metric label="有效会员" value={stats?.active_members} />
              <Metric label="对话" value={stats?.conversations} />
              <Metric label="消息" value={stats?.messages} />
              <Metric label="未使用卡密" value={stats?.unused_cards} />
            </div>
          )}

          {tab === "users" && (
            <DataTable
              rows={users}
              columns={[
                ["email", "邮箱"],
                ["displayName", "昵称"],
                ["membershipPlan", "套餐"],
                ["membershipExpiresAt", "到期"],
                ["qqOpenId", "QQ"]
              ]}
            />
          )}

          {tab === "conversations" && (
            <DataTable
              rows={conversations}
              columns={[
                ["email", "用户"],
                ["title", "标题"],
                ["characterName", "角色"],
                ["source", "来源"],
                ["messageCount", "消息数"]
              ]}
            />
          )}

          {tab === "cards" && (
            <div className="cards-admin">
              <div className="card-generator">
                <select value={plan} onChange={(event) => setPlan(event.target.value)}>
                  <option value="monthly">月卡</option>
                  <option value="quarterly">季卡</option>
                  <option value="yearly">年卡</option>
                  <option value="trial">试用卡</option>
                </select>
                <input type="number" min={1} max={500} value={count} onChange={(event) => setCount(Number(event.target.value))} />
                <button onClick={generateCards}><KeyRound size={16} /> 生成</button>
              </div>
              {generated.length > 0 && (
                <div className="generated-codes">
                  <button onClick={() => navigator.clipboard.writeText(generated.join("\n"))}><Copy size={16} /> 复制本批卡密</button>
                  <pre>{generated.join("\n")}</pre>
                </div>
              )}
              <DataTable
                rows={cards}
                columns={[
                  ["plan", "套餐"],
                  ["durationDays", "天数"],
                  ["usedCount", "已用"],
                  ["maxUses", "可用"],
                  ["createdAt", "创建时间"]
                ]}
              />
            </div>
          )}

          {notice && <p className="notice-line">{notice}</p>}
        </div>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value?: number }) {
  return (
    <div className="metric">
      <span>{label}</span>
      <strong>{value ?? "--"}</strong>
    </div>
  );
}

function DataTable({ rows, columns }: { rows: any[]; columns: Array<[string, string]> }) {
  return (
    <div className="table-shell">
      <table>
        <thead>
          <tr>
            {columns.map((column) => <th key={column[0]}>{column[1]}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={row.id || index}>
              {columns.map(([key]) => (
                <td key={key}>{String(row[key] ?? "").slice(0, 80)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

