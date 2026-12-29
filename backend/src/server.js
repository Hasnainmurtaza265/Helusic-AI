require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
  res.json({ name: "HELUSIC AI API", status: "running", version: "1.0.0" });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "helusic-ai-api", status: "ready" });
});

// Development placeholder. A model provider/local inference adapter will be
// connected here in the next implementation phase.
app.post("/api/chat", (req, res) => {
  const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) return res.status(400).json({ error: "A message is required." });

  return res.json({
    reply: "HELUSIC AI backend is connected. The AI model engine has not been configured yet. Your message was received: " + message,
    mode: "development-placeholder"
  });
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error." });
});

app.listen(PORT, () => console.log("HELUSIC AI API running on port " + PORT));