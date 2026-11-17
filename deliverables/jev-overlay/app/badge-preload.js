"use strict";
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("badge", {
  onItems: (fn) => ipcRenderer.on("badge:items", (_e, p) => fn(p)),
  dismiss: (id) => ipcRenderer.invoke("badge:dismiss", id),
  copy: (id) => ipcRenderer.invoke("badge:copy", id),
  setHeight: (h) => ipcRenderer.send("badge:height", h)
});
