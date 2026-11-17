"use strict";
const { DatabaseSync } = require("node:sqlite");
const crypto = require("node:crypto");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY, title TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL, intent TEXT, intent_prob REAL, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS file_hits (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE,
  source TEXT NOT NULL, name TEXT NOT NULL, path_or_url TEXT NOT NULL,
  score REAL, shown INTEGER NOT NULL DEFAULT 0, acted TEXT);
CREATE INDEX IF NOT EXISTS idx_conversations_updated ON conversations (updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_messages_conv_ts ON messages (conversation_id, ts);
CREATE INDEX IF NOT EXISTS idx_hits_message ON file_hits (message_id);
`;

function open(file) {
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  // Phase 2 migration: final_intent records what the user actually chose (the override log used to retune thresholds).
  if (!db.prepare("PRAGMA table_info(messages)").all().some((c) => c.name === "final_intent")) db.exec("ALTER TABLE messages ADD COLUMN final_intent TEXT");

  const q = {
    insHit: db.prepare("INSERT INTO file_hits (id, message_id, source, name, path_or_url, score, shown, acted) VALUES (?, ?, ?, ?, ?, ?, 1, NULL)"),
    actHit: db.prepare("UPDATE file_hits SET acted = ? WHERE id = ?"),
    hitStats: db.prepare("SELECT COUNT(*) AS shown, SUM(CASE WHEN acted IS NOT NULL THEN 1 ELSE 0 END) AS acted FROM file_hits"),
    setFinal: db.prepare("UPDATE messages SET final_intent = ? WHERE id = ?"),
    lastUser: db.prepare("SELECT id, intent, intent_prob, final_intent FROM messages WHERE conversation_id = ? AND role = 'user' ORDER BY ts DESC, rowid DESC LIMIT 1"),
    overrides: db.prepare("SELECT COUNT(*) AS total, SUM(CASE WHEN final_intent IS NOT NULL AND final_intent <> intent THEN 1 ELSE 0 END) AS overridden FROM messages WHERE role = 'user' AND intent IS NOT NULL"),
    insConv: db.prepare("INSERT INTO conversations (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)"),
    touchConv: db.prepare("UPDATE conversations SET updated_at = ? WHERE id = ?"),
    insMsg: db.prepare("INSERT INTO messages (id, conversation_id, role, content, intent, intent_prob, ts) VALUES (?, ?, ?, ?, ?, ?, ?)"),
    listConv: db.prepare("SELECT id, title, updated_at FROM conversations ORDER BY updated_at DESC LIMIT ?"),
    getMsgs: db.prepare("SELECT id, role, content, ts FROM messages WHERE conversation_id = ? ORDER BY ts ASC, rowid ASC"),
    hasConv: db.prepare("SELECT 1 AS ok FROM conversations WHERE id = ?"),
    count: db.prepare("SELECT (SELECT COUNT(*) FROM conversations) AS conversations, (SELECT COUNT(*) FROM messages) AS messages")
  };

  return {
    createConversation(title) {
      const id = crypto.randomUUID(), now = Date.now();
      q.insConv.run(id, String(title).slice(0, 80) || "New chat", now, now);
      return id;
    },
    conversationExists: (id) => !!q.hasConv.get(id),
    addMessage(conversationId, role, content, intent = null, intentProb = null) {
      const id = crypto.randomUUID(), now = Date.now();
      q.insMsg.run(id, conversationId, role, content, intent, intentProb, now);
      q.touchConv.run(now, conversationId);
      return id;
    },
    addHit(id, messageId, h) { q.insHit.run(id, messageId, h.source, h.name, h.path, h.score ?? null); return id; },
    markActed: (id, action) => q.actHit.run(action, id),
    hitStats: () => q.hitStats.get(),
    setFinalIntent: (messageId, intent) => q.setFinal.run(intent, messageId),
    lastUserMessage: (conversationId) => q.lastUser.get(conversationId),
    overrideStats: () => q.overrides.get(),
    listConversations: (limit = 50) => q.listConv.all(limit),
    getMessages: (conversationId) => q.getMsgs.all(conversationId),
    counts: () => q.count.get(),
    deleteAll() {
      db.exec("DELETE FROM conversations; VACUUM;");
    },
    close() { db.close(); }
  };
}

module.exports = { open };
