// เกมวงเหล้า: static site + room relay over WebSocket.
// Rooms hold each phone's presence and send the full list to everyone in the room.
// The host phone keeps the game state in its own presence (same model as the in-Claude version).
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const { randomBytes, createHmac, timingSafeEqual } = require("node:crypto");
const { WebSocketServer } = require("ws");

const PORT = +process.env.PORT || 8790, HOST = process.env.BIND || "127.0.0.1";
const SITE = path.resolve(process.env.SITE || path.join(__dirname, ".."));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".md": "text/plain; charset=utf-8", ".png": "image/png", ".ico": "image/x-icon" };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (p === "/server.json" || p === "/rooms.json") {
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    return res.end(JSON.stringify(p === "/rooms.json" ? {rooms: directory()} : {ws:"/ws", rooms:rooms.size, directory:true}));
  }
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

const rooms = new Map();
const pinKey = randomBytes(32);
const proof = (code, pin) => createHmac("sha256", pinKey).update(code + ":" + pin).digest();
const norm = s => s.trim().normalize("NFC").toLowerCase();
function send(ws, m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
function directory() {
  const list = [];
  for (const [code, room] of rooms) {
    if (!room.listed || !room.owner.ws) continue;
    // Never expose presence, guest names, game data or login material here.
    const state = room.owner.pres.st;
    list.push({code, host:room.owner.pres.nm, count:[...room.members.values()].filter(m=>m.ws).length,
      locked:!!room.proof, playing:!!(state && state.g && state.g !== "lobby")});
  }
  return list;
}
function broadcast(room) {
  const pres = {};
  for (const [id, m] of room.members) pres[id] = m.pres;
  const msg = JSON.stringify({ t: "all", pres });
  for (const m of room.members.values()) if (m.ws && m.ws.readyState === 1) m.ws.send(msg);
}
function remove(room, member) {
  if (room.owner === member) {
    rooms.delete(room.code);
    for (const m of room.members.values()) {
      clearTimeout(m.expire);
      if (!m.ws) continue;
      m.ws.room = null;
      send(m.ws, {t:"err", code:"room_closed"});
      m.ws.close();
    }
  } else {
    room.members.delete(member.id);
    broadcast(room);
  }
}
function leave(ws, explicit) {
  const code = ws.room; if (!code) return; ws.room = null;
  const room = rooms.get(code), member = room && room.members.get(ws.id);
  if (!member || member.ws !== ws) return;
  member.ws = null;
  if (explicit || !member.resume) return remove(room, member);
  // A brief network drop should not change a player's seat or make the host role available.
  member.expire = setTimeout(() => remove(room, member), 15000);
}
function join(ws, d) {
  const code = d.code, host = d.host === true;
  const name = typeof d.name === "string" ? d.name.trim().slice(0,14) : "";
  const fail = code => send(ws, {t:"err", code});
  if (typeof code !== "string" || !/^\d{4}$/.test(code) || !name) return fail("invalid");
  let room = rooms.get(code), member;
  if (d.resume) {
    member = room && [...room.members.values()].find(m => m.resume === d.resume && m.pres.nm === name && (room.owner===m) === host);
    if (!member) return fail("room_closed");
    clearTimeout(member.expire);
    if (member.ws) { member.ws.room = null; member.ws.close(); }
  } else {
    const pin = d.pin === undefined ? "" : d.pin;
    if (typeof pin !== "string" || (pin && !/^\d{4,8}$/.test(pin))) return fail("invalid_pin");
    if (host) {
      if (room) return fail("room_taken");
      room = {code, members:new Map(), listed:d.listed === true, proof:pin ? proof(code,pin) : null, misses:0, until:0};
      rooms.set(code, room);
    } else {
      if (!room || !room.owner.ws) return fail("no_room");
      if (room.proof) {
        if (!pin) return fail("pin_required");
        const now = Date.now();
        if (now >= room.until) { room.misses = 0; room.until = now + 30000; }
        if (room.misses >= 8) return fail("pin_wait");
        if (!timingSafeEqual(room.proof, proof(code,pin))) { room.misses++; return fail("wrong_pin"); }
      }
      if ([...room.members.values()].some(m => norm(m.pres.nm) === norm(name))) return fail("name_taken");
    }
    const id = "p" + randomBytes(6).toString("hex");
    member = {id, pres:{nm:name,c:code,r:host?"host":"p"}, resume:d.reconnect===true ? randomBytes(24).toString("hex") : null};
    if (host) room.owner = member;
    room.members.set(id, member);
  }
  member.ws = ws; ws.room = code; ws.id = member.id;
  send(ws, {t:"joined", id:ws.id, resume:member.resume, locked:!!room.proof});
  broadcast(room);
}

const wss = new WebSocketServer({ server, path: "/ws", maxPayload: 8 * 1024 });
wss.on("connection", ws => {
  ws.alive = true; ws.on("pong", () => { ws.alive = true; });
  ws.on("message", raw => {
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== "object") return;
    if (d.t === "join" && !ws.room) return join(ws, d);
    if (d.t === "pres" && ws.room && d.p && typeof d.p === "object") {
      if (JSON.stringify(d.p).length > 4096) return;
      const room = rooms.get(ws.room), m = room && room.members.get(ws.id); if (!m || m.ws !== ws) return;
      const act = d.p.act;
      if (act && Number.isSafeInteger(act.n) && typeof act.a === "string") m.pres.act = {n:act.n,a:act.a};
      if (m === room.owner && d.p.st) m.pres.st = d.p.st;
      broadcast(room);
    } else if (d.t === "leave") leave(ws, true);
  });
  ws.on("close", code => leave(ws, code === 1000 || code === 1001));
  ws.on("error", () => ws.terminate());
});
const heartbeat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch {} } }, 15000);
server.on("close", () => clearInterval(heartbeat));

if (require.main === module) server.listen(PORT, HOST, () => console.log(`wongluea on http://${HOST}:${PORT} serving ${SITE}`));
module.exports = server;
