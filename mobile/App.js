import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Speech from "expo-speech";
import * as Clipboard from "expo-clipboard";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import { WebView } from "react-native-webview";

const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://helusic-backend.vercel.app").replace(/\/$/, "");
const MODES = ["Assistant", "Code", "Create", "Explore", "Research"];
const LEGAL_PRIVACY = "HELUSIC AI · PRIVACY POLICY\nEffective date: 29 December 2026\n\nInformation we collect\n• Account details such as your name and email address when you create an account.\n• Signed-in conversation content and related metadata when chat history is saved.\n• Basic technical and diagnostic information needed to operate, secure and troubleshoot the service.\n• Guest prompts are processed to generate a reply but are not saved to the HELUSIC conversation-history database. A guest-usage counter may be stored to enforce the free-message limit.\n\nHow we use information\n• To provide chat, coding, research, voice and website-generation features.\n• To authenticate accounts, save and display signed-in conversation history, and protect the service against abuse.\n• To diagnose errors, maintain security and improve reliability.\n\nAI and service providers\nWhen you submit a prompt, relevant content may be sent to third-party AI model providers to generate a response. Research requests may also be sent to web-search providers to retrieve sources. Those providers process information under their own terms and privacy practices. Do not submit passwords, payment-card details, government identifiers, confidential business information or other sensitive information unless you are comfortable with that processing. Generated answers can be inaccurate; verify important information independently.\n\nConversation retention and deletion\nEach signed-in chat message is automatically deleted 30 days after that individual message was sent. New messages in the same conversation do not extend the retention period of older messages. A conversation remains available while it contains messages that have not expired and may disappear once all its messages have expired. Expired messages are removed by scheduled cleanup and when conversation history is accessed; scheduled cleanup may not run at the exact moment the 30-day period ends. You can delete a saved conversation earlier from the chat history. Guest conversation content is not stored in the conversation-history database. Browser-local data may remain on your device until cleared.\n\nStorage and security\nAccount passwords are stored as salted password hashes, not readable passwords. Authentication tokens and some interface state may be stored on your device. Reasonable technical measures are used to protect information, but no online service or transmission method can be guaranteed completely secure.\n\nYour choices and updates\nYou can choose what you submit, delete saved conversations, sign out and clear HELUSIC AI site data from your browser. This policy may be updated as features, providers or legal requirements change. The latest version is published in the app.";
const LEGAL_TERMS = "HELUSIC AI · TERMS OF SERVICE\nEffective date: 29 December 2026\n\nUsing HELUSIC AI\nYou must provide accurate account information, keep your sign-in credentials secure and be legally permitted to use the service in your location. You are responsible for prompts, files, code and other content you submit, and for reviewing outputs before using or publishing them. Do not use HELUSIC AI for unlawful activity, harassment, fraud, infringement, security abuse or to create or distribute harmful content.\n\nAI outputs and generated websites\nResponses, research summaries, code and generated websites are provided for assistance and may contain errors, omissions, outdated information or insecure code. You are responsible for testing, reviewing, licensing, securing and adapting generated material before production use. No output is guaranteed to be unique, error-free or fit for a particular purpose. A generated storefront's sample cart and checkout may be demonstrations only. Unless a feature explicitly confirms otherwise, HELUSIC AI does not process real payments, place orders, manage live inventory or connect shipping services.\n\nAccounts and conversation history\nYou are responsible for activity under your account. Access may be restricted when needed to protect the service or address misuse. Each signed-in chat message is automatically deleted 30 days after it was sent, including messages in pinned conversations. New messages do not extend older messages' retention periods. A conversation may disappear when all of its messages have expired. You can delete conversations earlier from the chat history. Do not rely on HELUSIC AI as the sole place to keep important records, code or other materials; save your own copies.\n\nThird-party services and availability\nSome features rely on external AI, search, hosting or infrastructure providers. Their services may change, become unavailable or be governed by separate terms. HELUSIC AI may be changed, suspended or discontinued, and features may be added, limited or removed as the service evolves.\n\nNo professional advice; limitation\nHELUSIC AI is a general-purpose assistant, not a substitute for qualified legal, medical, financial, cybersecurity or other professional advice. To the extent permitted by applicable law, the service is provided on an as-available basis without guarantees of uninterrupted operation, accuracy or fitness for a particular purpose. Nothing in these terms excludes liability that cannot lawfully be excluded.\n\nChanges and contact\nThese terms may be updated from time to time. Continued use after an updated version is published means you accept the revised terms to the extent permitted by law. A public support and legal-contact address has not yet been published in this early-access build. These documents are an informational starting point, not legal advice or a guarantee of compliance with every law. Have them reviewed for the jurisdictions and providers involved before public commercial launch.";

export default function App() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [screen, setScreen] = useState("Chat");
  const [mode, setMode] = useState("Assistant");
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const [legalPage, setLegalPage] = useState("");
  const [websiteBrief, setWebsiteBrief] = useState("");
  const [websiteResult, setWebsiteResult] = useState(null);
  const [websiteBusy, setWebsiteBusy] = useState(false);
  const [voiceText, setVoiceText] = useState("Hello! I'm HELUSIC AI. Ask me anything, and I'll speak my response aloud.");
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [listeningTarget, setListeningTarget] = useState("voice");
  const [speechLanguage, setSpeechLanguage] = useState("ur-PK");
  useSpeechRecognitionEvent("start", () => setListening(true));
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("result", event => {
    const transcript = event.results?.[0]?.transcript || "";
    if (transcript) {
      if (listeningTarget === "chat") setPrompt(transcript);
      else setVoiceText(transcript);
    }
  });
  useSpeechRecognitionEvent("error", event => {
    setListening(false);
    if (event.error !== "aborted") setError(event.message || "Speech recognition failed. Check microphone permission and speech services.");
  });

  const request = useCallback(async (path, options = {}) => {
    const response = await fetch(API_URL + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      await AsyncStorage.multiRemove(["helusic_token", "helusic_user"]);
      setToken(""); setUser(null);
      throw new Error("Your session expired. Please sign in again.");
    }
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }, [token]);

  const loadHistory = useCallback(async () => {
    if (!token) return;
    try { const data = await request("/api/conversations"); setHistory(data.conversations || []); }
    catch (e) { setError(e.message); }
  }, [request, token]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedToken = await AsyncStorage.getItem("helusic_token");
        if (!savedToken) return;
        const response = await fetch(API_URL + "/api/auth/me", { headers: { Authorization: "Bearer " + savedToken } });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) { await AsyncStorage.multiRemove(["helusic_token", "helusic_user"]); return; }
        if (active) { setToken(savedToken); setUser(data.user); await AsyncStorage.setItem("helusic_user", JSON.stringify(data.user)); }
      } catch { if (active) setError("Could not reach HELUSIC AI. Check your internet connection."); }
    })();
    return () => { active = false; };
  }, []);
  useEffect(() => { if (token) loadHistory(); }, [token, loadHistory]);

  async function authenticate() {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const payload = authMode === "signup" ? { name: name.trim(), email: email.trim(), password } : { email: email.trim(), password };
      const data = await request("/api/auth/" + authMode, { method: "POST", body: JSON.stringify(payload) });
      await AsyncStorage.multiSet([["helusic_token", data.token], ["helusic_user", JSON.stringify(data.user)]]);
      setToken(data.token); setUser(data.user); setPassword("");
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }

  function newChat() {
    setMessages([]); setConversationId(""); setPrompt(""); setMode("Assistant"); setScreen("Chat"); setHistoryOpen(false); setError("");
  }
  function openChat(chat) {
    setConversationId(chat._id);
    setMessages((chat.messages || []).map(m => ({ role: m.role, content: m.content, provider: m.provider })));
    setMode(chat.mode || "Assistant"); setScreen("Chat"); setHistoryOpen(false); setError("");
  }
  async function sendMessage(textOverride) {
    const value = String(textOverride ?? prompt).trim();
    if (!value || busy) return;
    const next = [...messages, { role: "user", content: value }];
    setMessages(next); setPrompt(""); setBusy(true); setError("");
    try {
      const data = await request("/api/chat", { method: "POST", body: JSON.stringify({ messages: next.slice(-20), mode, model: "HELUSIC Core", conversationId }) });
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages(items => [...items, { role: "assistant", content: data.reply, codeArtifact: data.codeArtifact || null, research: data.research || null }]);
      loadHistory();
    } catch (e) {
      setMessages(items => items.slice(0, -1));
      setPrompt(value); setError(e.message);
    } finally { setBusy(false); }
  }

  async function togglePin(chat) {
    try {
      await request("/api/conversations/" + chat._id + "/pin", { method: "PATCH", body: JSON.stringify({ pinned: !chat.pinned }) });
      loadHistory();
    } catch (e) { setError(e.message); }
  }
  function deleteChat(chat) {
    Alert.alert("Delete conversation?", "This conversation will be permanently deleted.", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: async () => {
        try { await request("/api/conversations/" + chat._id, { method: "DELETE" }); if (conversationId === chat._id) newChat(); loadHistory(); }
        catch (e) { setError(e.message); }
      }}
    ]);
  }
  async function signOut() {
    Speech.stop().catch(() => {});
    await AsyncStorage.multiRemove(["helusic_token", "helusic_user"]);
    setToken(""); setUser(null); setMessages([]); setHistory([]); newChat();
  }

  async function buildWebsite() {
    if (!websiteBrief.trim() || websiteBusy) return;
    setWebsiteBusy(true); setWebsiteResult(null); setError("");
    try {
      const data = await request("/api/website-builder", { method: "POST", body: JSON.stringify({ prompt: websiteBrief.trim() }) });
      if (!data.html) throw new Error("The builder did not return a website preview.");
      setWebsiteResult(data);
    } catch (e) { setError(e.message); }
    finally { setWebsiteBusy(false); }
  }
  async function startListening(target = "voice") {
    try {
      setError("");
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) { setError("Microphone and speech recognition permission are required."); return; }
      setListeningTarget(target);
      ExpoSpeechRecognitionModule.start({ lang: speechLanguage, interimResults: true, continuous: false, maxAlternatives: 1 });
    } catch (e) { setError(e.message || "Could not start microphone."); }
  }
  async function speak(text) {
    if (!text) return;
    try {
      await Speech.stop();
      setSpeaking(true);
      Speech.speak(String(text).replace(/`{3}[\s\S]*?`{3}/g, "Code block omitted.").slice(0, 3500), {
        language: "en-US", rate: 0.92, onDone: () => setSpeaking(false), onStopped: () => setSpeaking(false), onError: () => setSpeaking(false)
      });
    } catch { setSpeaking(false); setError("Speech playback is not available on this device."); }
  }
  async function copyText(text) {
    await Clipboard.setStringAsync(String(text || ""));
    Alert.alert("Copied", "Content copied to clipboard.");
  }

  if (!user) return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><ScrollView contentContainerStyle={s.auth}>
    <View style={s.logo}><Text style={s.logoMark}>H</Text></View><Text style={s.brand}>HELUSIC <Text style={s.cyan}>AI</Text></Text><Text style={s.kicker}>INTELLIGENCE, REIMAGINED</Text>
    <Text style={s.authTitle}>{authMode === "login" ? "Welcome back" : "Create your account"}</Text><Text style={s.sub}>Your personal AI workspace, now in your pocket.</Text>
    {authMode === "signup" && <TextInput style={s.input} placeholder="Your name" placeholderTextColor="#8193a9" value={name} onChangeText={setName} autoCapitalize="words"/>}
    <TextInput style={s.input} placeholder="Email address" placeholderTextColor="#8193a9" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <TextInput style={s.input} placeholder="Password (at least 8 characters)" placeholderTextColor="#8193a9" secureTextEntry value={password} onChangeText={setPassword}/>
    {!!error && <Text style={s.error}>{error}</Text>}
    <Pressable style={[s.primary, busy && s.dim]} onPress={authenticate} disabled={busy}><Text style={s.primaryText}>{busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</Text></Pressable>
    <Pressable onPress={() => {setAuthMode(authMode === "login" ? "signup" : "login");setError("");}}><Text style={s.switch}>{authMode === "login" ? "New to HELUSIC AI? Create account" : "Already have an account? Sign in"}</Text></Pressable>
    <Text style={s.foot}>Connects to your existing HELUSIC AI account and saved chats.</Text>
  </ScrollView></SafeAreaView>;

  return <SafeAreaView style={s.safe}><StatusBar barStyle="light-content"/><View style={s.header}>
    <View><Text style={s.brandSmall}>HELUSIC <Text style={s.cyan}>AI</Text></Text><Text style={s.kicker}>YOUR PERSONAL INTELLIGENCE</Text></View>
    <View style={s.headerActions}><Pressable onPress={() => setHistoryOpen(true)} style={s.headerButton}><Text style={s.headerIcon}>☷</Text></Pressable><Pressable onPress={signOut} style={s.headerButton}><Text style={s.headerSignout}>Sign out</Text></Pressable></View>
  </View>

  <View style={s.tabs}>
    {["Chat", "Voice", "Website", "Settings"].map(item => <Pressable key={item} onPress={() => {setScreen(item);setError("");}} style={[s.tab, screen === item && s.tabActive]}><Text style={[s.tabText, screen === item && s.tabTextActive]}>{item}</Text></Pressable>)}
  </View>

  {!!error && <Pressable onPress={() => setError("")} style={s.errorBanner}><Text style={s.error}>{error}  ×</Text></Pressable>}

  {screen === "Chat" && <KeyboardAvoidingView style={s.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <View style={s.modeRow}>{MODES.map(item => <Pressable key={item} onPress={() => setMode(item)} style={[s.modeChip, mode === item && s.modeChipActive]}><Text style={[s.modeText, mode === item && s.modeTextActive]}>{item}</Text></Pressable>)}</View>
    <ScrollView style={s.flex} contentContainerStyle={s.messages}>
      {messages.length === 0 && <View style={s.welcome}><View style={s.logo}><Text style={s.logoMark}>H</Text></View><Text style={s.hero}>What can I help with?</Text><Text style={s.sub}>Ask anything. Your HELUSIC AI is ready.</Text><View style={s.suggestions}>{["What can you help me with?","Help me build a project","Explain something new to me"].map(x=><Pressable key={x} onPress={() => sendMessage(x)} style={s.suggestion}><Text style={s.suggestionText}>{x}  ↗</Text></Pressable>)}</View></View>}
      {messages.map((m,i)=><View key={i} style={[s.bubble, m.role === "user" ? s.userBubble : s.aiBubble]}><Text style={s.bubbleLabel}>{m.role === "user" ? "YOU" : "HELUSIC AI"}</Text><Text selectable style={s.bubbleText}>{m.content}</Text>
        {m.codeArtifact && <View style={s.artifact}><Text style={s.artifactTitle}>{m.codeArtifact.filename || "Generated code"}</Text><Text style={s.codePreview} numberOfLines={8}>{m.codeArtifact.code}</Text><Pressable onPress={() => copyText(m.codeArtifact.code)}><Text style={s.inlineAction}>Copy generated code</Text></Pressable></View>}
        {m.role === "assistant" && <View style={s.messageActions}><Pressable onPress={() => speak(m.content)}><Text style={s.inlineAction}>▶ Listen</Text></Pressable><Pressable onPress={() => copyText(m.content)}><Text style={s.inlineAction}>Copy</Text></Pressable></View>}
      </View>)}
      {busy && <ActivityIndicator color="#70dff7" style={{margin:16}}/>}
    </ScrollView>
    <View style={s.composer}><Pressable style={s.micButton} onPress={() => listening ? ExpoSpeechRecognitionModule.stop() : startListening("chat")}><Text style={s.micText}>{listening && listeningTarget === "chat" ? "■" : "🎙"}</Text></Pressable><TextInput style={s.messageInput} placeholder={"Message HELUSIC AI · " + mode} placeholderTextColor="#8193a9" value={prompt} onChangeText={setPrompt} multiline maxLength={12000}/><Pressable style={[s.send,(!prompt.trim()||busy)&&s.dim]} onPress={() => sendMessage()} disabled={!prompt.trim()||busy}><Text style={s.sendText}>↑</Text></Pressable></View>
    <Text style={s.disclaimer}>HELUSIC AI CAN MAKE MISTAKES · VERIFY IMPORTANT INFORMATION</Text>
  </KeyboardAvoidingView>}

  {screen === "Voice" && <ScrollView contentContainerStyle={s.page}>
    <Text style={s.pageKicker}>HELUSIC AI · VOICE STUDIO</Text><Text style={s.pageTitle}>Speak with <Text style={s.cyan}>HELUSIC</Text></Text><Text style={s.sub}>Speak or type to HELUSIC AI. Dictate your prompt, then send it into Voice Studio chat or hear it read aloud.</Text>
    <View style={s.languageRow}><Text style={s.smallNote}>Speech language: {speechLanguage}</Text><Pressable onPress={() => setSpeechLanguage(v => v === "ur-PK" ? "en-US" : "ur-PK")}><Text style={s.inlineAction}>Switch language</Text></Pressable></View>
    <TextInput style={[s.input,s.voiceInput]} value={voiceText} onChangeText={setVoiceText} multiline placeholder="Speak or type something for HELUSIC AI…" placeholderTextColor="#8193a9"/>
    <Pressable style={s.secondary} onPress={() => listening ? ExpoSpeechRecognitionModule.stop() : startListening("voice")}><Text style={s.secondaryText}>{listening && listeningTarget === "voice" ? "■  Stop listening" : "🎙  Start voice input"}</Text></Pressable>
    <Pressable style={s.primary} onPress={() => speaking ? Speech.stop() : speak(voiceText)}><Text style={s.primaryText}>{speaking ? "Stop speaking" : "▶  Speak aloud"}</Text></Pressable>
    <Text style={s.smallNote}>Voice playback uses your phone's installed speech voices. Speech recognition depends on your phone speech service and selected language.</Text>
    <Pressable style={s.secondary} onPress={() => {setScreen("Chat");setMode("Voice studio");setPrompt(voiceText);}}><Text style={s.secondaryText}>Continue in voice chat</Text></Pressable>
  </ScrollView>}

  {screen === "Website" && <ScrollView contentContainerStyle={s.page}>
    <Text style={s.pageKicker}>HELUSIC AI · CREATIVE ENGINE</Text><Text style={s.pageTitle}>Website <Text style={s.cyan}>Studio</Text></Text><Text style={s.sub}>Describe your idea. HELUSIC researches the direction and builds a responsive website preview.</Text>
    <TextInput style={[s.input,s.brief]} value={websiteBrief} onChangeText={setWebsiteBrief} multiline maxLength={5000} placeholder="Build a premium sneaker store with dark editorial styling, product filters and a working cart…" placeholderTextColor="#8193a9"/>
    <Pressable style={[s.primary,(!websiteBrief.trim()||websiteBusy)&&s.dim]} onPress={buildWebsite} disabled={!websiteBrief.trim()||websiteBusy}><Text style={s.primaryText}>{websiteBusy ? "Building your website…" : "✦  Build my website"}</Text></Pressable>
    {websiteBusy && <ActivityIndicator color="#70dff7" style={{margin:20}}/>}
    {websiteResult && <View style={s.result}><Text style={s.resultTitle}>{websiteResult.projectName}</Text><Text style={s.sub}>{websiteResult.designSummary}</Text><View style={s.previewFrame}><WebView originWhitelist={["*"]} source={{html:websiteResult.html}} javaScriptEnabled domStorageEnabled style={{backgroundColor:"#fff"}}/></View><Pressable style={s.secondary} onPress={() => copyText(websiteResult.html)}><Text style={s.secondaryText}>Copy complete HTML</Text></Pressable><Text style={s.smallNote}>Preview is isolated. Copy the HTML to save or deploy it. Demo integrations may need setup.</Text></View>}
  </ScrollView>}

  {screen === "Settings" && <ScrollView contentContainerStyle={s.page}>
    <Text style={s.pageKicker}>YOUR WORKSPACE</Text><Text style={s.pageTitle}>Settings</Text>
    <View style={s.profileCard}><View style={s.avatar}><Text style={s.avatarText}>{(user.name || "H").slice(0,1).toUpperCase()}</Text></View><View style={s.flex}><Text style={s.profileName}>{user.name}</Text><Text style={s.sub}>{user.email}</Text></View></View>
    <Pressable style={s.settingRow} onPress={() => setLegalPage("privacy")}><Text style={s.settingTitle}>Privacy Policy</Text><Text style={s.chevron}>›</Text></Pressable>
    <Pressable style={s.settingRow} onPress={() => setLegalPage("terms")}><Text style={s.settingTitle}>Terms of Service</Text><Text style={s.chevron}>›</Text></Pressable>
    <Pressable style={s.settingRow} onPress={loadHistory}><Text style={s.settingTitle}>Refresh saved conversations</Text><Text style={s.chevron}>↻</Text></Pressable>
    <Text style={s.smallNote}>Messages in saved conversations are automatically removed 30 days after each message was sent. Pinned chats follow the same retention policy.</Text>
    <Pressable style={s.secondary} onPress={signOut}><Text style={s.secondaryText}>Sign out</Text></Pressable>
    <Text style={s.foot}>HELUSIC AI · Early access · v1.0.0</Text>
  </ScrollView>}

  <Modal visible={historyOpen} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setHistoryOpen(false)}>
    <SafeAreaView style={s.modalSafe}><View style={s.modalHeader}><Text style={s.pageTitle}>Saved chats</Text><Pressable onPress={() => setHistoryOpen(false)}><Text style={s.inlineAction}>Close</Text></Pressable></View><Pressable style={s.primary} onPress={newChat}><Text style={s.primaryText}>＋  New conversation</Text></Pressable>
      <FlatList data={history} keyExtractor={item => item._id} contentContainerStyle={{paddingVertical:12}} ListEmptyComponent={<Text style={s.sub}>Your saved conversations will appear here.</Text>} renderItem={({item})=><View style={s.historyRow}><Pressable style={s.flex} onPress={() => openChat(item)}><Text style={s.historyTitle}>{item.pinned ? "📌 " : ""}{item.title || "Conversation"}</Text><Text style={s.smallNote}>{item.mode || "Assistant"} · {(item.messages || []).length} messages</Text></Pressable><Pressable onPress={() => togglePin(item)} style={s.rowAction}><Text style={s.inlineAction}>{item.pinned ? "Unpin" : "Pin"}</Text></Pressable><Pressable onPress={() => deleteChat(item)} style={s.rowAction}><Text style={s.deleteText}>Delete</Text></Pressable></View>}/></SafeAreaView>
  </Modal>

  <Modal visible={!!legalPage} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setLegalPage("")}>
    <SafeAreaView style={s.modalSafe}><View style={s.modalHeader}><Text style={s.pageTitle}>{legalPage === "privacy" ? "Privacy Policy" : "Terms of Service"}</Text><Pressable onPress={() => setLegalPage("")}><Text style={s.inlineAction}>Close</Text></Pressable></View><ScrollView contentContainerStyle={s.page}><Text style={s.legalText}>{legalPage === "privacy" ? LEGAL_PRIVACY : LEGAL_TERMS}</Text></ScrollView></SafeAreaView>
  </Modal>
  </SafeAreaView>;
}

const s = StyleSheet.create({
 safe:{flex:1,backgroundColor:"#080f1b"},flex:{flex:1},auth:{flexGrow:1,justifyContent:"center",padding:25},logo:{width:62,height:62,borderRadius:21,backgroundColor:"#183d5c",borderWidth:1,borderColor:"#63d8f2",alignItems:"center",justifyContent:"center",alignSelf:"center",marginBottom:14},logoMark:{fontSize:33,fontWeight:"900",color:"#a5edff"},brand:{fontSize:25,fontWeight:"900",letterSpacing:2,color:"#edf7ff",textAlign:"center"},brandSmall:{fontSize:19,fontWeight:"900",letterSpacing:1.6,color:"#edf7ff"},cyan:{color:"#6bdcff"},kicker:{fontSize:9,letterSpacing:2,color:"#8299b3",marginTop:5},authTitle:{fontSize:28,fontWeight:"800",color:"#eff7ff",marginTop:38},sub:{color:"#91a5bd",fontSize:13,marginTop:8,lineHeight:20},input:{backgroundColor:"#101d2d",borderWidth:1,borderColor:"#2c4864",borderRadius:13,padding:15,color:"#f0f7ff",marginTop:14,fontSize:14},primary:{backgroundColor:"#48bce5",borderRadius:13,padding:16,alignItems:"center",marginTop:17},primaryText:{fontWeight:"900",color:"#061321",fontSize:14},switch:{color:"#8de3f7",textAlign:"center",marginTop:22,fontSize:12},foot:{color:"#647b95",textAlign:"center",fontSize:10,marginTop:30,lineHeight:17},error:{color:"#ff9ba8",fontSize:12},dim:{opacity:.45},header:{paddingHorizontal:17,paddingVertical:13,flexDirection:"row",justifyContent:"space-between",alignItems:"center",borderBottomWidth:1,borderColor:"#1e3044"},headerActions:{flexDirection:"row",alignItems:"center",gap:10},headerButton:{padding:8},headerIcon:{color:"#8de3f7",fontSize:23},headerSignout:{color:"#8de3f7",fontSize:12},tabs:{flexDirection:"row",paddingHorizontal:10,paddingVertical:9,borderBottomWidth:1,borderColor:"#1e3044",gap:6},tab:{flex:1,paddingVertical:10,alignItems:"center",borderRadius:10},tabActive:{backgroundColor:"#173c58"},tabText:{color:"#8398b0",fontSize:11,fontWeight:"700"},tabTextActive:{color:"#8de3f7"},errorBanner:{paddingHorizontal:16,paddingVertical:8,backgroundColor:"#341d2a"},modeRow:{flexDirection:"row",flexWrap:"wrap",gap:7,paddingHorizontal:12,paddingVertical:10},modeChip:{paddingHorizontal:11,paddingVertical:7,borderRadius:20,borderWidth:1,borderColor:"#29435c"},modeChipActive:{backgroundColor:"#173c58",borderColor:"#58cbe9"},modeText:{fontSize:10,color:"#8da2ba"},modeTextActive:{color:"#a4edff",fontWeight:"800"},messages:{padding:14,paddingBottom:24,flexGrow:1},welcome:{alignItems:"center",justifyContent:"center",paddingVertical:38},hero:{color:"#f0f7ff",fontSize:22,fontWeight:"800",marginTop:10},suggestions:{width:"100%",marginTop:20,gap:8},suggestion:{borderWidth:1,borderColor:"#29435c",padding:13,borderRadius:12},suggestionText:{color:"#b9d3e7",fontSize:12},bubble:{padding:13,borderRadius:15,marginVertical:7,maxWidth:"96%"},userBubble:{alignSelf:"flex-end",backgroundColor:"#173c5c",borderTopRightRadius:4},aiBubble:{alignSelf:"flex-start",backgroundColor:"#111f30",borderTopLeftRadius:4},bubbleLabel:{color:"#80cfe8",fontSize:8,letterSpacing:1,marginBottom:7,fontWeight:"800"},bubbleText:{color:"#e4f0fb",fontSize:13,lineHeight:20},composer:{flexDirection:"row",alignItems:"flex-end",padding:11,borderTopWidth:1,borderColor:"#20344a",gap:8},micButton:{width:42,height:44,borderRadius:12,borderWidth:1,borderColor:"#365a76",alignItems:"center",justifyContent:"center"},micText:{color:"#8de3f7",fontSize:16},languageRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:20},messageInput:{flex:1,maxHeight:120,minHeight:45,backgroundColor:"#101d2d",borderRadius:12,padding:12,color:"#f0f7ff",fontSize:13},send:{width:44,height:44,borderRadius:12,backgroundColor:"#48bce5",alignItems:"center",justifyContent:"center"},sendText:{fontSize:25,color:"#061321",fontWeight:"900"},disclaimer:{textAlign:"center",fontSize:8,color:"#647b95",paddingBottom:8},page:{padding:20,paddingBottom:40},pageKicker:{fontSize:9,letterSpacing:2,color:"#80cfe8",fontWeight:"800"},pageTitle:{fontSize:27,fontWeight:"900",color:"#eff7ff",marginTop:8},voiceInput:{minHeight:170,textAlignVertical:"top",marginTop:24},smallNote:{fontSize:10,color:"#7188a2",lineHeight:17,marginTop:13},secondary:{borderWidth:1,borderColor:"#3a617d",borderRadius:12,padding:14,alignItems:"center",marginTop:16},secondaryText:{color:"#9ce9fb",fontWeight:"700",fontSize:12},brief:{minHeight:150,textAlignVertical:"top",marginTop:22},result:{marginTop:25},resultTitle:{fontSize:19,fontWeight:"800",color:"#eaf6ff"},previewFrame:{height:440,overflow:"hidden",borderRadius:13,marginTop:15,backgroundColor:"#fff",borderWidth:1,borderColor:"#29435c"},artifact:{marginTop:12,padding:10,backgroundColor:"#08111e",borderRadius:10,borderWidth:1,borderColor:"#29435c"},artifactTitle:{color:"#9ce9fb",fontWeight:"800",fontSize:11},codePreview:{color:"#d2e4f5",fontSize:10,lineHeight:15,marginTop:8},messageActions:{flexDirection:"row",gap:18,marginTop:12},inlineAction:{color:"#82dff5",fontSize:11,fontWeight:"800"},headerTitle:{color:"#eaf6ff",fontSize:16},profileCard:{flexDirection:"row",alignItems:"center",gap:13,padding:16,backgroundColor:"#101d2d",borderRadius:14,marginTop:22,marginBottom:20},avatar:{width:42,height:42,borderRadius:15,backgroundColor:"#1b5270",alignItems:"center",justifyContent:"center"},avatarText:{color:"#a6efff",fontSize:20,fontWeight:"900"},profileName:{color:"#eff7ff",fontWeight:"800",fontSize:14},settingRow:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:18,borderBottomWidth:1,borderColor:"#1d3045"},settingTitle:{color:"#dceaf8",fontSize:13,fontWeight:"700"},chevron:{color:"#80dff5",fontSize:23},modalSafe:{flex:1,backgroundColor:"#080f1b",padding:17},modalHeader:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingVertical:8},historyRow:{flexDirection:"row",alignItems:"center",paddingVertical:14,borderBottomWidth:1,borderColor:"#1c3045",gap:9},historyTitle:{color:"#e1eef9",fontSize:12,fontWeight:"700"},rowAction:{padding:6},deleteText:{color:"#ff9ba8",fontSize:11,fontWeight:"700"},legalText:{color:"#d7e7f5",fontSize:13,lineHeight:22,whiteSpace:"pre-line"} 
});
