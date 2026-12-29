import React, { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const API_URL = process.env.EXPO_PUBLIC_API_URL || "";

export default function App() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState(null);
  const [authMode, setAuthMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [messages, setMessages] = useState([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState("");
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      const savedToken = await AsyncStorage.getItem("helusic_token");
      const savedUser = await AsyncStorage.getItem("helusic_user");
      if (savedToken) setToken(savedToken);
      if (savedUser) setUser(JSON.parse(savedUser));
    })();
  }, []);
  useEffect(() => { if (token) loadHistory(); }, [token]);

  async function request(path, options = {}) {
    if (!API_URL) throw new Error("Mobile API URL missing. Set EXPO_PUBLIC_API_URL in mobile/.env.");
    const response = await fetch(API_URL.replace(/\/$/, "") + path, {
      ...options,
      headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) }
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Request failed.");
    return data;
  }
  async function authenticate() {
    setBusy(true); setError("");
    try {
      const data = await request("/api/auth/" + authMode, { method: "POST", body: JSON.stringify({ name, email, password }) });
      await AsyncStorage.multiSet([["helusic_token", data.token], ["helusic_user", JSON.stringify(data.user)]]);
      setToken(data.token); setUser(data.user); setPassword("");
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function loadHistory() {
    try { const data = await request("/api/conversations"); setHistory(data.conversations || []); } catch (e) { setError(e.message); }
  }
  function openChat(chat) { setConversationId(chat._id); setMessages((chat.messages || []).map(m => ({ role: m.role, content: m.content }))); }
  async function send() {
    const value = prompt.trim(); if (!value || busy) return;
    const next = [...messages, { role: "user", content: value }];
    setMessages(next); setPrompt(""); setBusy(true); setError("");
    try {
      const data = await request("/api/chat", { method: "POST", body: JSON.stringify({ messages: next.slice(-20), mode: "Assistant", model: "HELUSIC Core", conversationId }) });
      if (data.conversationId) setConversationId(data.conversationId);
      setMessages(items => [...items, { role: "assistant", content: data.reply }]); loadHistory();
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function signOut() {
    await AsyncStorage.multiRemove(["helusic_token", "helusic_user"]);
    setToken(""); setUser(null); setMessages([]); setHistory([]); setConversationId("");
  }

  if (!user) return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content"/><ScrollView contentContainerStyle={styles.auth}>
    <View style={styles.logo}><Text style={styles.logoText}>H</Text></View><Text style={styles.brand}>HELUSIC <Text style={styles.accent}>AI</Text></Text><Text style={styles.tagline}>INTELLIGENCE, REIMAGINED</Text>
    <Text style={styles.heading}>{authMode === "login" ? "Welcome back" : "Create your account"}</Text><Text style={styles.muted}>Your personal AI workspace, now in your pocket.</Text>
    {authMode === "signup" && <TextInput style={styles.input} placeholder="Your name" placeholderTextColor="#71839b" value={name} onChangeText={setName}/>}
    <TextInput style={styles.input} placeholder="Email address" placeholderTextColor="#71839b" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail}/>
    <TextInput style={styles.input} placeholder="Password" placeholderTextColor="#71839b" secureTextEntry value={password} onChangeText={setPassword}/>
    {!!error && <Text style={styles.error}>{error}</Text>}
    <Pressable style={styles.primary} onPress={authenticate} disabled={busy}><Text style={styles.primaryText}>{busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}</Text></Pressable>
    <Pressable onPress={() => {setAuthMode(authMode === "login" ? "signup" : "login");setError("");}}><Text style={styles.switch}>{authMode === "login" ? "New to HELUSIC AI? Create account" : "Already have an account? Sign in"}</Text></Pressable>
    <Text style={styles.footnote}>Configure the API URL before running the app.</Text>
  </ScrollView></SafeAreaView>;

  return <SafeAreaView style={styles.safe}><StatusBar barStyle="light-content"/><View style={styles.header}><View><Text style={styles.brand}>HELUSIC <Text style={styles.accent}>AI</Text></Text><Text style={styles.tagline}>YOUR PERSONAL INTELLIGENCE</Text></View><Pressable onPress={signOut}><Text style={styles.signout}>Sign out</Text></Pressable></View>
    <View style={styles.body}><View style={styles.history}><Text style={styles.section}>SAVED CHATS</Text><Pressable onPress={() => {setMessages([]);setConversationId("");}}><Text style={styles.newChat}>+ New chat</Text></Pressable><FlatList data={history} keyExtractor={item => item._id} renderItem={({item}) => <Pressable onPress={() => openChat(item)} style={styles.historyItem}><Text numberOfLines={1} style={styles.historyText}>{item.pinned ? "📌 " : ""}{item.title || "Conversation"}</Text></Pressable>} ListEmptyComponent={<Text style={styles.mutedSmall}>Your conversations will appear here.</Text>}/></View>
    <KeyboardAvoidingView style={styles.chat} behavior={Platform.OS === "ios" ? "padding" : undefined}><ScrollView contentContainerStyle={styles.messages}>
      {messages.length === 0 && <View style={styles.welcome}><View style={styles.logo}><Text style={styles.logoText}>H</Text></View><Text style={styles.hero}>What can I help with?</Text><Text style={styles.muted}>Ask anything. Your HELUSIC AI is ready.</Text></View>}
      {messages.map((m,i) => <View key={i} style={[styles.bubble, m.role === "user" ? styles.userBubble : styles.aiBubble]}><Text style={styles.bubbleLabel}>{m.role === "user" ? "YOU" : "HELUSIC AI"}</Text><Text style={styles.bubbleText}>{m.content}</Text></View>)}
      {busy && <ActivityIndicator color="#6bdcff" style={{margin:12}}/>}
    </ScrollView><View style={styles.composer}><TextInput style={styles.messageInput} placeholder="Message HELUSIC AI…" placeholderTextColor="#71839b" value={prompt} onChangeText={setPrompt} multiline/><Pressable style={styles.send} onPress={send} disabled={busy || !prompt.trim()}><Text style={styles.sendText}>↑</Text></Pressable></View>{!!error && <Text style={styles.error}>{error}</Text>}</KeyboardAvoidingView></View>
    <Text style={styles.bottomNote}>HELUSIC AI CAN MAKE MISTAKES · VERIFY IMPORTANT INFORMATION</Text></SafeAreaView>;
}

const styles = StyleSheet.create({
 safe:{flex:1,backgroundColor:"#080f1b"},auth:{flexGrow:1,justifyContent:"center",padding:26},logo:{width:66,height:66,borderRadius:22,backgroundColor:"#183d5c",borderWidth:1,borderColor:"#63d8f2",alignItems:"center",justifyContent:"center",alignSelf:"center",marginBottom:15},logoText:{fontSize:34,fontWeight:"800",color:"#9cecff"},brand:{fontSize:22,fontWeight:"800",letterSpacing:2,color:"#edf7ff"},tagline:{fontSize:9,letterSpacing:2,color:"#8299b3",marginTop:4},heading:{fontSize:27,fontWeight:"700",color:"#eff7ff",marginTop:44},muted:{color:"#8ea2ba",fontSize:13,marginTop:8,lineHeight:20},input:{backgroundColor:"#101d2d",borderWidth:1,borderColor:"#2c4864",borderRadius:12,padding:15,color:"#f0f7ff",marginTop:14},primary:{backgroundColor:"#48bce5",borderRadius:12,padding:16,alignItems:"center",marginTop:18},primaryText:{fontWeight:"800",color:"#061321"},switch:{color:"#8de3f7",textAlign:"center",marginTop:22,fontSize:12},footnote:{color:"#647b95",textAlign:"center",fontSize:10,marginTop:30},error:{color:"#ff9ba8",fontSize:11,marginTop:10},header:{padding:18,flexDirection:"row",justifyContent:"space-between",alignItems:"center",borderBottomWidth:1,borderColor:"#1e3044"},accent:{color:"#6bdcff"},signout:{color:"#8de3f7",fontSize:12},body:{flex:1,flexDirection:"row"},history:{width:116,padding:10,borderRightWidth:1,borderColor:"#1e3044"},section:{fontSize:9,letterSpacing:1,color:"#7f96b1",fontWeight:"700",marginBottom:12},newChat:{color:"#71d8f2",fontSize:11,marginBottom:12},historyItem:{paddingVertical:10,borderBottomWidth:1,borderColor:"#1b2c40"},historyText:{color:"#d9e9f8",fontSize:10},mutedSmall:{color:"#6e839c",fontSize:10,lineHeight:16},chat:{flex:1},messages:{padding:12,flexGrow:1},welcome:{alignItems:"center",justifyContent:"center",paddingVertical:65},hero:{color:"#f0f7ff",fontSize:20,fontWeight:"700",marginTop:12},bubble:{padding:12,borderRadius:14,marginVertical:7,maxWidth:"94%"},userBubble:{alignSelf:"flex-end",backgroundColor:"#173c5c",borderTopRightRadius:4},aiBubble:{alignSelf:"flex-start",backgroundColor:"#111f30",borderTopLeftRadius:4},bubbleLabel:{color:"#80cfe8",fontSize:8,letterSpacing:1,marginBottom:6,fontWeight:"700"},bubbleText:{color:"#e4f0fb",fontSize:13,lineHeight:20},composer:{flexDirection:"row",alignItems:"flex-end",padding:10,borderTopWidth:1,borderColor:"#20344a"},messageInput:{flex:1,maxHeight:110,minHeight:44,backgroundColor:"#101d2d",borderRadius:12,padding:12,color:"#f0f7ff",fontSize:13},send:{width:42,height:42,borderRadius:12,backgroundColor:"#48bce5",alignItems:"center",justifyContent:"center",marginLeft:8},sendText:{fontSize:24,color:"#061321",fontWeight:"800"},bottomNote:{textAlign:"center",fontSize:8,color:"#647b95",padding:9}
});
