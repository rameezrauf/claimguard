const { app, BrowserWindow, ipcMain, safeStorage, shell } = require("electron");
const fs = require("fs");
const path = require("path");

const keyFile = () => path.join(app.getPath("userData"), "anthropic-key.bin");

function readKey() {
  try { return safeStorage.decryptString(fs.readFileSync(keyFile())); } catch (e) { return null; }
}

async function callClaude({ model, content, maxTokens }) {
  const key = readKey();
  if (!key) throw new Error("No API key saved. Click API key in the top bar.");
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: maxTokens || 900, messages: [{ role: "user", content }] })
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((j.error && j.error.message) || ("HTTP " + res.status));
  return { text: (j.content || []).map(x => x.text || "").join(""), usage: j.usage || null, model: j.model || model };
}

ipcMain.handle("key:has", () => !!readKey());
ipcMain.handle("key:set", async (_e, key) => {
  if (!safeStorage.isEncryptionAvailable()) throw new Error("macOS Keychain encryption is not available.");
  const clean = String(key || "").trim();
  if (!clean) throw new Error("Paste a key first.");
  fs.mkdirSync(path.dirname(keyFile()), { recursive: true });
  fs.writeFileSync(keyFile(), safeStorage.encryptString(clean));
  return true;
});
ipcMain.handle("key:clear", () => { try { fs.unlinkSync(keyFile()); } catch (e) {} return true; });
ipcMain.handle("claude:call", (_e, payload) => callClaude(payload));

function createWindow() {
  const win = new BrowserWindow({
    width: 1400, height: 920, minWidth: 900, minHeight: 600,
    title: "ClaimGuard", backgroundColor: "#f7f7fa",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadFile(path.join(__dirname, "index.html"));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith("file://")) { e.preventDefault(); if (/^https:\/\//.test(url)) shell.openExternal(url); } });
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
