"use strict";
// Explicit channel allowlist. The renderer gets these functions and nothing else.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("overlay", {
  send: (conversationId, text) => ipcRenderer.invoke("chat:send", { conversationId, text }),
  choose: (intent) => ipcRenderer.invoke("chat:choose", { intent }),
  // The renderer only ever sends a result id. Paths stay in the main process.
  captureShot: () => ipcRenderer.invoke("shot:capture"),
  clearShot: () => ipcRenderer.invoke("shot:clear"),
  injectShot: (dataUrl) => ipcRenderer.invoke("shot:inject", dataUrl),   // only has a handler in test mode
  onShotReady: (fn) => { const l = (_e, d) => fn(d); ipcRenderer.on("shot:ready", l); return () => ipcRenderer.removeListener("shot:ready", l); },
  listenToggle: () => ipcRenderer.invoke("listen:toggle"),
  listenCopyAll: () => ipcRenderer.invoke("listen:copyAll"),
  msgAction: (id, action) => ipcRenderer.invoke("msg:action", { id, action }),
  fileAction: (id, action) => ipcRenderer.invoke("file:action", { id, action }),
  dragFile: (id) => ipcRenderer.send("file:drag", id),
  cancel: () => ipcRenderer.invoke("chat:cancel"),
  listConversations: () => ipcRenderer.invoke("history:list"),
  loadConversation: (id) => ipcRenderer.invoke("history:load", id),
  deleteAll: () => ipcRenderer.invoke("history:deleteAll"),
  hide: () => ipcRenderer.send("win:hide"),
  setHeight: (h) => ipcRenderer.send("win:height", h),
  onEvent: (fn) => { const l = (_e, d) => fn(d); ipcRenderer.on("chat:event", l); return () => ipcRenderer.removeListener("chat:event", l); },
  onShown: (fn) => { const l = () => fn(); ipcRenderer.on("win:shown", l); return () => ipcRenderer.removeListener("win:shown", l); }
});
