// เกมวงเหล้า: static site + room relay over WebSocket.
// Rooms hold each phone's presence and send the full list to everyone in the room.
// The host phone keeps the game state in its own presence (same model as the in-Claude version).
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const { WebSocketServer } = require("ws");

const PORT = +process.env.PORT || 8790, HOST = process.env.BIND || "127.0.0.1";
const SITE = path.resolve(process.env.SITE || path.join(__dirname, ".."));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".md": "text/plain; charset=utf-8", ".png": "image/png", ".ico": "image/x-icon" };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/server.json") { res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" }); return res.end(JSON.stringify({ ws: "/ws", rooms: rooms.size })); }
  if (/(^|\/)\./.test(p) || /^\/(server|tools)\//.test(p)) { res.writeHead(404); return res.end(); } // no .git, no server code
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(SITE, path.normalize(p).replace(/^(\.\.[\/\\])+/, ""));
  if (!file.startsWith(SITE + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); return res.end("not found"); }
    const ext = path.extname(file);
    res.writeHead(200, { "content-type": TYPES[ext] || "application/octet-stream", "content-length": st.size,
      "cache-control": /voice-/.test(file) ? "public, max-age=604800" : "no-cache" });
    fs.createReadStream(file).pipe(res);
  });
});

const rooms = new Map(); // code -> Map(id -> {ws, pres, host})
let nextId = 1;
const norm = s => String(s || "").trim().toLowerCase();
function send(ws, m) { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }
function broadcast(code) {
  const room = rooms.get(code); if (!room) return;
  const pres = {}; for (const [id, m] of room) pres[id] = m.pres;
  const msg = JSON.stringify({ t: "all", pres });
  for (const m of room.values()) if (m.ws.readyState === 1) m.ws.send(msg);
}
function leave(ws) {
  const code = ws.room; if (!code) return; ws.room = null;
  const room = rooms.get(code); if (!room) return;
  room.delete(ws.id); if (room.size === 0) rooms.delete(code); else broadcast(code);
}

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 8 * 1024 });
wss.on("connection", ws => {
  ws.id = "p" + (nextId++).toString(36) + Math.random().toString(36).slice(2, 6);
  ws.alive = true; ws.on("pong", () => { ws.alive = true; });
  ws.on("message", raw => {
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== "object") return;
    if (d.t === "join" && !ws.room) {
      const code = String(d.code || "").replace(/\D/g, "").slice(0, 4), name = String(d.name || "").trim().slice(0, 14);
      if (code.length !== 4 || !name) return send(ws, { t: "err", code: "invalid" });
      let room = rooms.get(code);
      if (d.host) {
        if (room && [...room.values()].some(m => m.host)) return send(ws, { t: "err", code: "room_taken" });
      } else if (!room) return send(ws, { t: "err", code: "no_room" });
      if (room && [...room.values()].some(m => norm(m.pres.nm) === norm(name))) return send(ws, { t: "err", code: "name_taken" });
      if (!room) { room = new Map(); rooms.set(code, room); }
      ws.room = code;
      room.set(ws.id, { ws, host: !!d.host, pres: { nm: name, c: code } });
      send(ws, { t: "joined", id: ws.id });
      broadcast(code);
    } else if (d.t === "pres" && ws.room && d.p && typeof d.p === "object") {
      if (JSON.stringify(d.p).length > 4096) return;
      const room = rooms.get(ws.room), m = room && room.get(ws.id); if (!m) return;
      const nm = m.pres.nm; m.pres = d.p; m.pres.nm = nm; // the name is fixed at join
      broadcast(ws.room);
    } else if (d.t === "leave") leave(ws);
  });
  ws.on("close", () => leave(ws));
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch {} } }, 15000);

server.listen(PORT, HOST, () => console.log(`wongluea on http://${HOST}:${PORT} serving ${SITE}`));
