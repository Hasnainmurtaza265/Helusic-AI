import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity, AudioLines, Bot, ChevronDown, CircleHelp, Code2, Compass, Cpu,
  FileText, Image, Menu, Mic, Paperclip, Plus, Search, Send,
  Settings2, Sparkles, SquarePen, X, Zap, Command, Clock3, PanelRight,
  MessageSquare, WandSparkles, Wifi, ShieldCheck, ArrowUpRight, LogIn, Pin, Trash2, Download, Eye
} from "lucide-react";
import "./style.css";
import WebsiteStudio from "./WebsiteStudio.jsx";
import Legal from "./Legal.jsx";
import { isLikelyRomanUrdu, synthesizeRomanUrdu } from "./voice/urduTts.js";
import { synthesizePakistaniUrdu } from "./voice/piperUrdu.js";

const API_BASE_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? "http://localhost:4000" : "")).replace(/\/$/, "");

const modes = [
  { name: "Assistant", icon: Sparkles, desc: "Your everyday intelligence" },
  { name: "Explore", icon: Compass, desc: "Discover ideas and answers" },
  { name: "Voice studio", icon: AudioLines, desc: "Talk naturally with AI" },
  { name: "Create", icon: Image, desc: "Imagine something new" },
  { name: "Code", icon: Code2, desc: "Build, debug and learn" },
  { name: "Website Studio", icon: Code2, desc: "Research, design and build complete websites" },
  { name: "Files", icon: FileText, desc: "Understand your documents" }
];

function Orb({ small = false }) {
  return <div className={small ? "orb orb-small" : "orb"} aria-label="HELUSIC AI">
    <div className="orb-aura" />
    <div className="orb-core"><span>H</span></div>
    <i className="orbit orbit-one" /><i className="orbit orbit-two" /><i className="orbit orbit-three" />
    <b className="orb-dot dot-one" /><b className="orb-dot dot-two" /><b className="orb-dot dot-three" />
    <i className="orb-spark spark-one" /><i className="orb-spark spark-two" />
  </div>;
}

function MessageText({ text }) {
  const content = String(text || "");
  const linkPattern = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<]+))/g;
  const parts = [];
  let lastIndex = 0;
  let match;
  while ((match = linkPattern.exec(content)) !== null) {
    if (match.index > lastIndex) parts.push(content.slice(lastIndex, match.index));
    const markdownLabel = match[2];
    const markdownUrl = match[3];
    const rawUrl = match[4];
    const href = markdownUrl || rawUrl.replace(/[),.!?;:]+$/, "");
    const trailing = rawUrl ? rawUrl.slice(href.length) : "";
    parts.push(<a key={match.index} href={href} target="_blank" rel="noopener noreferrer">{markdownLabel || href}</a>);
    if (trailing) parts.push(trailing);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) parts.push(content.slice(lastIndex));
  return <>{parts.map((part, index) => typeof part === "string" ? part : React.cloneElement(part, { key: part.key || index }))}</>;
}

function CodeArtifact({ artifact }) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const code = String(artifact?.code || "");
  const isHtml = /html/i.test(artifact?.language || "") || /<\s*!doctype html|<\s*html[\s>]/i.test(code);
  function downloadFile() {
    const blob = new Blob([code], { type: isHtml ? "text/html;charset=utf-8" : "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a"); link.href = url; link.download = artifact.filename || "helusic-code.txt";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  }
  return <section className="code-artifact">
    <div className="code-artifact-head"><div><span className="code-file-icon"><Code2 size={16}/></span><div><strong>{artifact.filename || "generated-code"}</strong><small>{artifact.language || "Code"} · Ready to use</small></div></div><button type="button" onClick={downloadFile}><Download size={14}/> Download file</button></div>
    <div className="code-artifact-actions"><button type="button" className="code-preview-btn" onClick={() => setPreviewOpen(value => !value)}><Eye size={14}/>{previewOpen ? "Hide preview" : "Preview"}</button><span>{isHtml ? "Live HTML preview" : "Code preview"}</span></div>
    {previewOpen && <div className="code-artifact-preview">{isHtml ? <iframe title="Generated code preview" sandbox="allow-scripts" srcDoc={code}/> : <pre><code>{code}</code></pre>}</div>}
  </section>;
}

function App() {
  const [prompt, setPrompt] = useState("");
  // Every page visit starts with a fresh conversation; history remains available in the sidebar.
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeMode, setActiveMode] = useState("Assistant");
  const [modelOpen, setModelOpen] = useState(false);
  const [model, setModel] = useState("HELUSIC Core");
  const [rightOpen, setRightOpen] = useState(true);
  const [toast, setToast] = useState("");
  const [legalPage, setLegalPage] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [savedConversations, setSavedConversations] = useState([]);
  const [voiceListening, setVoiceListening] = useState(false);
  const [authToken, setAuthToken] = useState(() => localStorage.getItem("helusic_token") || "");
  const [authUser, setAuthUser] = useState(() => { try { return JSON.parse(localStorage.getItem("helusic_user") || "null"); } catch { return null; } });
  const [authOpen, setAuthOpen] = useState(() => !localStorage.getItem("helusic_token") && localStorage.getItem("helusic_guest_used") === "true");
  const [authMode, setAuthMode] = useState("signup");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");
  const [guestId] = useState(() => { let id = localStorage.getItem("helusic_guest_id"); if (!id) { id = window.crypto?.randomUUID?.() || ("guest-" + Date.now() + "-" + Math.random().toString(36).slice(2)); localStorage.setItem("helusic_guest_id", id); } return id; });
  const recognitionRef = React.useRef(null);

  React.useEffect(() => { localStorage.setItem("helusic_messages", JSON.stringify(messages.slice(-80))); }, [messages]);
  React.useEffect(() => {
    if (!authToken) {
      setSavedConversations([]);
      return;
    }
    let cancelled = false;
    fetch(API_BASE_URL + "/api/conversations", { headers: { Authorization: "Bearer " + authToken } })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (!cancelled && data) setSavedConversations(data.conversations || []);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [authToken]);
  const activeInfo = useMemo(() => modes.find(m => m.name === activeMode) || modes[0], [activeMode]);

  async function refreshSavedConversations(token = authToken) {
    if (!token) return;
    try {
      const response = await fetch(API_BASE_URL + "/api/conversations", { headers: { Authorization: "Bearer " + token } });
      if (!response.ok) return;
      const data = await response.json();
      setSavedConversations(data.conversations || []);
    } catch {}
  }

  function openSavedConversation(conversation) {
    setConversationId(conversation._id);
    sessionStorage.setItem("helusic_conversation_id", conversation._id);
    setMessages((conversation.messages || []).map(message => ({ role: message.role, text: message.content, provider: message.provider })));
    if (conversation.mode) setActiveMode(conversation.mode);
    setMobileOpen(false);
    window.speechSynthesis?.cancel();
  }

  async function togglePinnedConversation(conversation) {
    try {
      const response = await fetch(API_BASE_URL + "/api/conversations/" + conversation._id + "/pin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
        body: JSON.stringify({ pinned: !conversation.pinned })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update this chat.");
      await refreshSavedConversations();
      setToast(data.conversation.pinned ? "Chat pinned to the top." : "Chat unpinned.");
    } catch (error) { setToast(error.message); }
  }

  async function deleteSavedConversation(conversation) {
    if (!window.confirm("Delete this conversation permanently?")) return;
    try {
      const response = await fetch(API_BASE_URL + "/api/conversations/" + conversation._id, {
        method: "DELETE",
        headers: { Authorization: "Bearer " + authToken }
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not delete this chat.");
      setSavedConversations(items => items.filter(item => item._id !== conversation._id));
      if (conversationId === conversation._id) {
        // Deleting the open chat immediately returns the workspace to a clean new chat.
        setConversationId("");
        sessionStorage.removeItem("helusic_conversation_id");
        setMessages([]);
        localStorage.removeItem("helusic_messages");
        setPrompt("");
        setActiveMode("Assistant");
        window.speechSynthesis?.cancel();
        if (window.helusicPendingAudio) {
          URL.revokeObjectURL(window.helusicPendingAudio);
          window.helusicPendingAudio = null;
        }
      }
      setToast("Conversation deleted.");
    } catch (error) { setToast(error.message); }
  }

  async function sendMessage(value = prompt) {
    const text = value.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user", content: text }];
    setMessages(next.map(m => ({ role: m.role, text: m.content || m.text })));
    setPrompt("");
    setBusy(true);
    try {
      const response = await fetch(API_BASE_URL + "/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(authToken ? { Authorization: "Bearer " + authToken } : {}) },
        body: JSON.stringify({ messages: next.slice(-20).map(m => ({ role: m.role, content: m.content || m.text })), mode: activeMode, model, conversationId, guestId })
      });
      const data = await response.json();
      if (response.status === 401 && data.code === "AUTH_REQUIRED") {
        localStorage.removeItem("helusic_token"); localStorage.removeItem("helusic_user");
        setAuthToken(""); setAuthUser(null); setMessages(items => items.slice(0, -1)); setPrompt(text);
        setAuthError("Your session has expired. Please sign in again."); setAuthMode("login"); setAuthOpen(true); return;
      }
      if (response.status === 402 && data.code === "GUEST_LIMIT_REACHED") {
        setMessages(items => items.slice(0, -1)); setPrompt(text); localStorage.setItem("helusic_guest_used", "true");
        setAuthError("Your free guest message is used. Sign up or log in to continue chatting."); setAuthOpen(true); return;
      }
      if (!response.ok) throw new Error(data.error || "The AI request failed.");
      if (data.conversationId) {
        setConversationId(data.conversationId);
        sessionStorage.setItem("helusic_conversation_id", data.conversationId);
        refreshSavedConversations();
      }
      setMessages(items => [...items, { role: "assistant", text: data.reply, provider: data.provider, sources: data.research?.sources || [], researchStatus: data.research?.status || null, codeArtifact: data.codeArtifact || null }]);
      if (activeMode === "Voice studio") speakReply(data.reply);
      if (!authToken && data.guestRemaining === 0) { localStorage.setItem("helusic_guest_used", "true"); setAuthError("You have used your one free guest message. Create an account to continue."); setAuthOpen(true); }
    } catch (error) {
      setMessages(items => [...items, { role: "assistant", text: "⚠ " + (error.message || "Cannot reach the HELUSIC AI server. Start the backend and check your AI configuration.") }]);
    } finally { setBusy(false); }
  }

  async function submitAuth(event) {
    event.preventDefault(); setAuthBusy(true); setAuthError("");
    try {
      const response = await fetch(API_BASE_URL + "/api/auth/" + authMode, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: authName, email: authEmail, password: authPassword }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error || "Authentication failed.");
      localStorage.setItem("helusic_token", data.token); localStorage.setItem("helusic_user", JSON.stringify(data.user));
      setAuthToken(data.token); setAuthUser(data.user); setAuthOpen(false); setAuthPassword(""); setAuthError(""); setConversationId(""); setMessages([]);
      sessionStorage.removeItem("helusic_conversation_id"); setToast("Welcome to HELUSIC AI, " + data.user.name + ".");
    } catch (error) { setAuthError(error.message || "Could not complete authentication."); } finally { setAuthBusy(false); }
  }
  function signOut() {
    localStorage.removeItem("helusic_token"); localStorage.removeItem("helusic_user"); setAuthToken(""); setAuthUser(null); setConversationId(""); setMessages([]);
    sessionStorage.removeItem("helusic_conversation_id"); localStorage.removeItem("helusic_messages"); setToast("You are now signed out.");
  }
  async function speakReply(text) {
    const spokenText = String(text || "")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[([^\]]+)\]\((?:https?:\/\/)?[^)]+\)/g, "$1")
      .replace(/https?:\/\/\S+/g, " ")
      .replace(/\[\d+\]/g, " ")
      .replace(/^\s{0,3}#{1,6}\s*/gm, "")
      .replace(/^\s*[-*+]\s+/gm, "")
      .replace(/\bHELUSIC\s+AI\b/gi, "Helusic A I")
      .replace(/\bHELUSIC\b/gi, "Helusic")
      .replace(/[ *_>#]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (!spokenText) return;
    window.speechSynthesis?.cancel();
    if (window.helusicPendingAudio) URL.revokeObjectURL(window.helusicPendingAudio);
    window.helusicPendingAudio = null;
    // Temporarily use the browser's English voice for every reply; Urdu neural TTS is disabled.
    if (!("speechSynthesis" in window)) return;
    const utterance = new SpeechSynthesisUtterance(spokenText);
    utterance.lang = "en-US";
    utterance.rate = 0.94;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(voice => /^en[-_]/i.test(voice.lang) && /natural|google|microsoft|online/i.test(voice.name))
      || voices.find(voice => /^en[-_]/i.test(voice.lang));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
  }

  function toggleVoiceInput() {
    if (voiceListening) {
      recognitionRef.current?.stop();
      setVoiceListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setToast("Voice input is not supported in this browser. Try Chrome or Edge.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.lang = "ur-PK";
    recognition.interimResults = true;
    recognition.continuous = false;
    let finalTranscript = "";
    recognition.onstart = () => { setVoiceListening(true); setToast("Listening… speak now"); };
    recognition.onresult = event => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const part = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += part;
        else interim += part;
      }
      setPrompt((finalTranscript + " " + interim).trim());
    };
    recognition.onerror = event => {
      setVoiceListening(false);
      setToast(event.error === "not-allowed" ? "Please allow microphone access in your browser." : "Voice recognition error: " + event.error);
    };
    recognition.onend = () => {
      setVoiceListening(false);
      if (finalTranscript.trim()) {
        setPrompt("");
        sendMessage(finalTranscript.trim());
      }
    };
    try { recognition.start(); }
    catch { setVoiceListening(false); setToast("Microphone could not start. Please try again."); }
  }

  function selectMode(name) {
    setActiveMode(name);
    setMobileOpen(false);
    if (name !== "Assistant") setToast(name + " workspace selected");
    else setToast("");
  }

  return <div className="app-shell">
    <aside className={mobileOpen ? "sidebar sidebar-open" : "sidebar"}>
      <div className="brand"><Orb small /><div><strong>HELUSIC<span> AI</span></strong><small>INTELLIGENCE, REIMAGINED</small></div><button className="mobile-close icon-btn" onClick={() => setMobileOpen(false)} aria-label="Close menu"><X size={18}/></button></div>
      <button className="new-chat" onClick={() => { setMessages([]); setConversationId(""); sessionStorage.removeItem("helusic_conversation_id"); localStorage.removeItem("helusic_messages"); setActiveMode("Assistant"); setMobileOpen(false); window.speechSynthesis?.cancel(); }}><Plus size={17}/> New conversation <span>⌘ K</span></button>
      <div className="nav-label">WORKSPACE</div>
      <nav>{modes.map(({name, icon: Icon}) => <button key={name} className={"nav-item " + (activeMode === name ? "active" : "")} onClick={() => selectMode(name)}><Icon size={17}/>{name}{name === "Assistant" && <span className="nav-pip"/>}{name === "Voice studio" && <span className="soon">BETA</span>}</button>)}</nav>
      <div className="nav-label recent-label">SAVED CHATS <span className="recent-count">{authUser ? savedConversations.length : "—"}</span></div>
      <div className="recent-list">
        {authUser ? (savedConversations.length ? savedConversations.map(chat => <div key={chat._id} className={"recent-chat-row " + (conversationId === chat._id ? "recent-chat-active" : "")}>
          <button className="recent-chat" title={chat.title} onClick={() => openSavedConversation(chat)}>
            {chat.pinned ? <Pin size={13} className="pinned-icon"/> : <MessageSquare size={14}/>}
            <span>{chat.title || "New conversation"}</span>
          </button>
          <button className={"chat-action " + (chat.pinned ? "chat-action-pinned" : "")} title={chat.pinned ? "Unpin chat" : "Pin chat"} aria-label={chat.pinned ? "Unpin chat" : "Pin chat"} onClick={() => togglePinnedConversation(chat)}><Pin size={13}/></button>
          <button className="chat-action delete-chat-action" title="Delete chat" aria-label="Delete chat" onClick={() => deleteSavedConversation(chat)}><Trash2 size={13}/></button>
        </div>) : <div className="recent-empty"><Clock3 size={14}/><span>Your saved conversations will appear here after you sign in and send a message.</span></div>) : <div className="recent-empty"><MessageSquare size={14}/><span>Sign in to save chats and access your conversation history on any device.</span></div>}
      </div>
      <div className="side-bottom">
        <button className="nav-item settings-item" onClick={() => setSettingsOpen(true)}><Settings2 size={17}/> Settings</button>
        <button className="profile" onClick={() => authUser ? signOut() : setAuthOpen(true)}><div className="avatar">{authUser ? authUser.name.slice(0,1).toUpperCase() : "G"}</div><div><strong>{authUser ? authUser.name : "Guest"}</strong><small>{authUser ? "Signed in · Sign out" : "One free message"}</small></div><ChevronDown size={15}/></button>
      </div>
    </aside>

    {mobileOpen && <button className="scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/>}
    <main className="main-area">
      <header className="topbar">
        <div className="top-left"><button className="icon-btn menu-btn" onClick={() => setMobileOpen(true)} aria-label="Open menu"><Menu size={19}/></button><span className="breadcrumb">Workspace</span><span className="slash">/</span><strong>{activeMode}</strong></div>
        <div className="top-right">
          <div className="model-wrap"><button className="model-pill" onClick={() => setModelOpen(v=>!v)}><span className="live-dot"/>{model}<ChevronDown size={14}/></button>{modelOpen && <div className="model-menu">{["HELUSIC Core","Local model","Auto select"].map(x=><button key={x} onClick={()=>{setModel(x);setModelOpen(false)}}>{x}{model===x && <span>✓</span>}</button>)}</div>}</div>
          <div className="online-pill"><span className="live-dot"/> Online</div>
          <button className="icon-btn rail-toggle" onClick={() => setRightOpen(v=>!v)} title="Toggle system panel"><PanelRight size={18}/></button>
          {authUser ? <button className="account-pill" onClick={signOut} title="Sign out"><span className="top-avatar">{(authUser.name || "U").slice(0,1).toUpperCase()}</span><span>{authUser.name.split(" ")[0]}</span></button> : <button className="account-cta" onClick={() => { setAuthMode("signup"); setAuthError(""); setAuthOpen(true); }}><LogIn size={14}/> Sign in</button>}
        </div>
      </header>

      <div className="workspace-layout">
        <section className={"content " + (activeMode === "Website Studio" ? "website-studio-active" : "")}>
          <WebsiteStudio active={activeMode === "Website Studio"} authToken={authToken} onRequireAuth={() => { setAuthMode("login"); setAuthError("Sign in to use Website Studio."); setAuthOpen(true); }} onToast={setToast} />
          {messages.length === 0 ? <div className="conversation empty-chat">
            <div className="empty-chat-hero"><div className="empty-chat-orb"><Orb/></div><span className="eyebrow"><span/> YOUR AI IS READY</span><h1>HELUSIC AI</h1><p>Ask anything. Explore ideas, get help with code, or start a conversation.</p><div className="empty-prompts"><button onClick={() => sendMessage("What can you help me with?")}>What can you help me with?</button><button onClick={() => sendMessage("Help me build a project")}>Help me build a project</button><button onClick={() => sendMessage("Explain something new to me")}>Teach me something new</button></div></div>
          </div> : <div className="conversation">
            <div className="conversation-heading"><span>CONVERSATION · {activeMode.toUpperCase()}</span><button onClick={() => { setMessages([]); setConversationId(""); sessionStorage.removeItem("helusic_conversation_id"); window.speechSynthesis?.cancel(); }}><SquarePen size={15}/> New chat</button></div>
            {messages.map((m,i)=><div className={"message "+m.role} key={i}>{m.role === "assistant" ? <div className="message-mark"><Orb small/></div> : <div className="user-mark">H</div>}<div><small>{m.role === "assistant" ? "HELUSIC AI" : "YOU"}</small><p><MessageText text={m.text}/></p>{m.role === "assistant" && m.codeArtifact && <CodeArtifact artifact={m.codeArtifact}/>}{m.role === "assistant" && <button className="speak-message" type="button" onClick={() => { if (window.helusicPendingAudio) { const pendingUrl = window.helusicPendingAudio; const audio = new Audio(pendingUrl); audio.onended = () => { URL.revokeObjectURL(pendingUrl); window.helusicPendingAudio = null; }; audio.play().catch(() => setToast("Tap Listen again to play the Urdu voice.")); } else speakReply(m.text); }}><AudioLines size={13}/> Listen</button>}</div></div>)}
            {busy && <div className="message assistant"><div className="message-mark"><Orb small/></div><div><small>HELUSIC AI</small><p className="typing"><i/><i/><i/></p></div></div>}
          </div>}
          <div className="composer-wrap">
            <form className="composer" onSubmit={e=>{e.preventDefault();sendMessage()}}>
              <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage()}}} placeholder={"Message HELUSIC AI in " + activeMode + "..."} rows="1"/>
              <div className="composer-tools"><div><button type="button" className="tool-btn" onClick={()=>setToast("File uploads will be enabled with the file service")}><Paperclip size={16}/><span>Attach</span></button><button type="button" className="tool-btn" onClick={()=>setToast("Tools workspace selected")}><Cpu size={16}/><span>Tools</span></button></div><div><button type="button" className={voiceListening ? "mic-btn mic-active" : "mic-btn"} title={voiceListening ? "Stop voice input" : "Start voice input"} onClick={toggleVoiceInput}><Mic size={17}/></button><button className="send-btn" disabled={!prompt.trim()||busy} aria-label="Send message"><Send size={16}/></button></div></div>
            </form>
            <div className="composer-note"><span><Sparkles size={12}/> HELUSIC AI can make mistakes. Verify important information.</span><span>POWERED BY <b>HELUSIC</b></span></div>
          </div>
        </section>

        {rightOpen && <aside className="insights-panel">
          <div className="panel-heading"><span>YOUR WORKSPACE</span><button className="icon-btn" onClick={()=>setRightOpen(false)} aria-label="Close panel"><X size={15}/></button></div>
          <div className="panel-orb"><Orb small/><div><strong>HELUSIC AI</strong><small>Personal intelligence</small></div></div>
          <div className="panel-section"><div className="panel-label">SYSTEM OVERVIEW</div>
            <div className="metric-row"><span><Activity size={14}/> System status</span><b className="metric-good">Operational</b></div>
            <div className="metric-row"><span><Wifi size={14}/> Connection</span><b className="metric-good">Online</b></div>
            <div className="metric-row"><span><Cpu size={14}/> Active model</span><b>{model}</b></div>
            <div className="metric-row"><span><ShieldCheck size={14}/> Privacy</span><b>Protected UI</b></div>
          </div>
          <div className="panel-section"><div className="panel-label">QUICK ACCESS</div>
            <button className="quick-link" onClick={()=>selectMode("Voice studio")}><span className="quick-link-icon violet"><AudioLines size={15}/></span><span><b>Voice studio</b><small>Talk to your assistant</small></span><ArrowUpRight size={14}/></button>
            <button className="quick-link" onClick={()=>selectMode("Website Studio")}><span className="quick-link-icon pink"><Code2 size={15}/></span><span><b>Website Studio</b><small>Research and build websites</small></span><ArrowUpRight size={14}/></button>
            <button className="quick-link" onClick={()=>selectMode("Create")}><span className="quick-link-icon pink"><WandSparkles size={15}/></span><span><b>Creative studio</b><small>Turn ideas into visuals</small></span><ArrowUpRight size={14}/></button>
          </div>
          <div className="panel-tip"><Zap size={15}/><div><b>A little more possible.</b><small>Your AI workspace is ready for its next idea.</small></div></div>
          <div className="panel-footer"><CircleHelp size={13}/> HELUSIC AI · EARLY ACCESS</div>
        </aside>}
      </div>
      {toast && <div className="toast-message" role="status">{toast}<button onClick={()=>setToast("")}><X size={13}/></button></div>}
      {settingsOpen && <div className="settings-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setSettingsOpen(false); }}><section className="settings-modal" role="dialog" aria-modal="true" aria-labelledby="settings-title"><header><div><span>HELUSIC AI</span><h2 id="settings-title">Settings</h2><p>Manage your workspace information and legal documents.</p></div><button className="icon-btn" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18}/></button></header><div className="settings-options"><button onClick={() => { setSettingsOpen(false); setLegalPage("privacy"); }}><ShieldCheck size={18}/><span><b>Privacy Policy</b><small>Learn how HELUSIC AI handles and retains your data.</small></span><ArrowUpRight size={15}/></button><button onClick={() => { setSettingsOpen(false); setLegalPage("terms"); }}><CircleHelp size={18}/><span><b>Terms of Service</b><small>Review the terms for using HELUSIC AI.</small></span><ArrowUpRight size={15}/></button></div></section></div>}
      {legalPage && <Legal initialPage={legalPage} onClose={() => setLegalPage("")}/>}
      {authOpen && <div className="auth-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setAuthOpen(false); }}>
        <section className="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-title">
          <button className="auth-close" onClick={() => setAuthOpen(false)} aria-label="Close"><X size={18}/></button>
          <div className="auth-brand"><Orb small/><span>HELUSIC <b>AI</b></span></div>
          <span className="auth-kicker">YOUR PERSONAL AI WORKSPACE</span>
          <h2 id="auth-title">{authMode === "signup" ? "Create your account" : "Welcome back"}</h2>
          <p>{authMode === "signup" ? "Sign up to keep chatting and save your conversations." : "Sign in to continue your conversations."}</p>
          {authError && <div className="auth-error" role="alert">{authError}</div>}
          <form onSubmit={submitAuth}>
            {authMode === "signup" && <label>Your name<input value={authName} onChange={event => setAuthName(event.target.value)} placeholder="Your name" minLength="2" maxLength="60" required/></label>}
            <label>Email address<input type="email" value={authEmail} onChange={event => setAuthEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required/></label>
            <label>Password<input type="password" value={authPassword} onChange={event => setAuthPassword(event.target.value)} placeholder="At least 8 characters" minLength="8" maxLength="128" autoComplete={authMode === "signup" ? "new-password" : "current-password"} required/></label>
            <button className="auth-submit" disabled={authBusy}>{authBusy ? "Please wait…" : authMode === "signup" ? "Create account" : "Sign in"}</button>
          </form>
          <div className="auth-switch">{authMode === "signup" ? "Already have an account?" : "New to HELUSIC AI?"}<button onClick={() => { setAuthMode(authMode === "signup" ? "login" : "signup"); setAuthError(""); }}> {authMode === "signup" ? "Log in" : "Create account"}</button></div>
          <small className="auth-guest-note">Your first message is free. Sign in to continue with HELUSIC AI.</small>
        </section>
      </div>}
    </main>
  </div>;
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App/></React.StrictMode>);
