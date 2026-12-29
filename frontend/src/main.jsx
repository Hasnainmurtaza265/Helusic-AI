import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import { Activity, AudioLines, Bot, ChevronDown, Command, Compass, Cpu, Globe2, Image, Menu, Mic, Paperclip, Plus, Send, Settings2, Sparkles, SquarePen, X } from "lucide-react";
import "./style.css";

function Orb({ small = false }) {
  return <div className={small ? "orb orb-small" : "orb"} aria-label="HELUSIC AI animated logo">
    <div className="orb-core"><span>H</span></div>
    <i className="orbit orbit-one"/><i className="orbit orbit-two"/><i className="orbit orbit-three"/>
    <b className="orb-dot dot-one"/><b className="orb-dot dot-two"/><b className="orb-dot dot-three"/>
  </div>;
}

function App() {
  const [prompt, setPrompt] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  async function sendMessage(value = prompt) {
    const text = value.trim();
    if (!text || busy) return;
    setMessages(items => [...items, { role: "user", text }]);
    setPrompt("");
    setBusy(true);
    try {
      const base = import.meta.env.VITE_API_URL || "http://localhost:4000";
      const response = await fetch(base + "/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text })
      });
      const data = await response.json();
      setMessages(items => [...items, { role: "assistant", text: data.reply || "The assistant service is not configured yet. Connect an AI model in the backend to enable responses." }]);
    } catch {
      setMessages(items => [...items, { role: "assistant", text: "I can't reach the HELUSIC AI server right now. Start the backend and try again." }]);
    } finally { setBusy(false); }
  }

  return <div className="app-shell">
    <aside className={mobileOpen ? "sidebar sidebar-open" : "sidebar"}>
      <div className="brand"><Orb small/><div><strong>HELUSIC<span> AI</span></strong><small>INTELLIGENCE, REIMAGINED</small></div><button className="mobile-close icon-btn" onClick={() => setMobileOpen(false)}><X size={18}/></button></div>
      <button className="new-chat" onClick={() => {setMessages([]);setMobileOpen(false)}}><Plus size={17}/> New conversation <span>⌘ K</span></button>
      <div className="nav-label">WORKSPACE</div>
      <nav>
        <button className="nav-item active"><Sparkles size={17}/> Assistant <span className="nav-pip"/></button>
        <button className="nav-item"><Compass size={17}/> Explore</button>
        <button className="nav-item"><AudioLines size={17}/> Voice studio <span className="soon">SOON</span></button>
        <button className="nav-item"><Image size={17}/> Create</button>
      </nav>
      <div className="side-bottom">
        <div className="system-card"><div className="system-top"><span className="live-dot"/> SYSTEM STATUS</div><strong>All systems ready</strong><small>Local interface is running</small><div className="system-line"><i/></div></div>
        <button className="nav-item"><Settings2 size={17}/> Settings</button>
        <div className="profile"><div className="avatar">H</div><div><strong>Hasnain</strong><small>Personal workspace</small></div><ChevronDown size={15}/></div>
      </div>
    </aside>

    {mobileOpen && <button className="scrim" onClick={() => setMobileOpen(false)} aria-label="Close menu"/>}
    <main className="main-area">
      <header className="topbar"><div className="top-left"><button className="icon-btn menu-btn" onClick={() => setMobileOpen(true)}><Menu size={19}/></button><span className="breadcrumb">Workspace</span><span className="slash">/</span><strong>Assistant</strong></div><div className="top-right"><div className="model-pill"><span className="live-dot"/> HELUSIC Core <ChevronDown size={14}/></div><button className="icon-btn"><Activity size={18}/></button><div className="top-avatar">H</div></div></header>
      <section className="content">
        {messages.length === 0 ? <div className="welcome">
          <div className="orb-stage"><div className="orb-glow"/><Orb/></div>
          <div className="eyebrow"><span/> YOUR PERSONAL INTELLIGENCE</div>
          <h1>Ideas become<br/><em>something more.</em></h1>
          <p className="welcome-copy">A space to think, create, explore, and get things done.<br className="desktop-break"/> What shall we work on today?</p>
          <div className="suggestions">
            <button onClick={() => sendMessage("Help me brainstorm a new project")}><span className="suggest-icon violet"><Sparkles size={17}/></span><span><b>Brainstorm ideas</b><small>Turn a thought into a plan</small></span><span className="suggest-arrow">↗</span></button>
            <button onClick={() => sendMessage("Explain a complex topic in simple terms")}><span className="suggest-icon blue"><Globe2 size={17}/></span><span><b>Learn something</b><small>Make the complex feel simple</small></span><span className="suggest-arrow">↗</span></button>
            <button onClick={() => sendMessage("Help me write clean code")}><span className="suggest-icon cyan"><Command size={17}/></span><span><b>Build with code</b><small>Bring your next idea to life</small></span><span className="suggest-arrow">↗</span></button>
          </div>
        </div> : <div className="conversation">
          <div className="conversation-heading"><span>CONVERSATION</span><button onClick={() => setMessages([])}><SquarePen size={15}/> New chat</button></div>
          {messages.map((m,i)=><div className={"message "+m.role} key={i}>{m.role === "assistant" ? <div className="message-mark"><Orb small/></div> : <div className="user-mark">H</div>}<div><small>{m.role === "assistant" ? "HELUSIC AI" : "YOU"}</small><p>{m.text}</p></div></div>)}
          {busy && <div className="message assistant"><div className="message-mark"><Orb small/></div><div><small>HELUSIC AI</small><p className="typing"><i/><i/><i/></p></div></div>}
        </div>}
        <div className="composer-wrap">
          <form className="composer" onSubmit={e=>{e.preventDefault();sendMessage()}}>
            <textarea value={prompt} onChange={e=>setPrompt(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();sendMessage()}}} placeholder="Message HELUSIC AI..." rows="1"/>
            <div className="composer-tools"><div><button type="button" className="tool-btn"><Paperclip size={16}/><span>Attach</span></button><button type="button" className="tool-btn"><Cpu size={16}/><span>Tools</span></button></div><div><button type="button" className="mic-btn" title="Voice input"><Mic size={17}/></button><button className="send-btn" disabled={!prompt.trim()||busy}><Send size={16}/></button></div></div>
          </form>
          <div className="composer-note"><span><Sparkles size={12}/> HELUSIC AI can make mistakes. Verify important information.</span><span>POWERED BY <b>HELUSIC</b></span></div>
        </div>
      </section>
    </main>
  </div>;
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App/></React.StrictMode>);