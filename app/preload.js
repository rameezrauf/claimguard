const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("claudeAPI", {
  hasKey: () => ipcRenderer.invoke("key:has"),
  setKey: (k) => ipcRenderer.invoke("key:set", k),
  clearKey: () => ipcRenderer.invoke("key:clear"),
  call: (payload) => ipcRenderer.invoke("claude:call", payload),
  messages: (payload) => ipcRenderer.invoke("claude:messages", payload)
});
