// เกมวงเหล้า: static site + room relay over WebSocket.
// The host processes classic-game actions. Guests see only their own private data.
// Poker uses private seat views. Other games keep the state in the host's presence.
"use strict";
const http = require("http"), fs = require("fs"), path = require("path");
const { randomBytes, createHmac, timingSafeEqual } = require("node:crypto");
const { WebSocketServer } = require("ws");
const { Table } = require("./poker");
const { Monitor } = require("./monitor");
const { Night,standings } = require("./night");
const { guestView } = require("../net");

const lan=require("./lan");
const lanOnly=require.main===module && process.argv[2]==="--lan";
const PORT = +process.env.PORT || 8790, HOST = lanOnly?lan.host(process.argv[3]):process.env.BIND || "127.0.0.1";
const SITE = path.resolve(process.env.SITE || path.join(__dirname, ".."));
const auth = require("./accounts").accounts({
  clientId:lanOnly?"":process.env.WL_GOOGLE_CLIENT_ID,
  directory:process.env.STATE_DIRECTORY,
  origin:process.env.WL_ORIGIN||"https://wongluea.rikaworks.com",
  site:SITE
});
const TYPES = { ".css":"text/css; charset=utf-8", ".jpg":"image/jpeg", ".webp": "image/webp", ".mp3":"audio/mpeg", ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json", ".md": "text/plain; charset=utf-8", ".png": "image/png", ".ico": "image/x-icon" };

const server = http.createServer((req, res) => {
  if(lanOnly&&!lan.direct(req,true)){res.writeHead(403);return res.end()}
  let p;
  try{p=decodeURIComponent(new URL(req.url,"http://x").pathname)}
  catch{res.writeHead(400);return res.end()}
  if(auth&&p.startsWith("/auth/"))return auth.handle(req,res,p,online.availableName);
  if (p === "/server.json" || p === "/rooms.json") {
    const direct=lan.direct(req,lanOnly);
    const local=lanOnly||new URL(req.url,"http://x").searchParams.get("lan")==="1";
    if(local&&!direct){res.writeHead(403);return res.end()}
    const {directory,rooms}=local?nearby:online;
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    return res.end(JSON.stringify(p === "/rooms.json" ? {rooms: directory()} : {ws:"/ws", rooms:rooms.size, directory:true, lan:direct, lanOnly, google:!!auth}));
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

// Independent relays keep codes, PINs, names, seat tokens and broadcasts in their own network.
const online=roomService(), nearby=roomService();
server.on("upgrade",(req,socket,head)=>{
  let url;
  try{url=new URL(req.url,"http://x")}catch{return socket.destroy()}
  const local=url.searchParams.get("lan")==="1";
  if(url.pathname!=="/ws"||(lanOnly&&!local)||(local&&!lan.direct(req,lanOnly)))return socket.destroy();
  const {wss}=local?nearby:online;
  wss.handleUpgrade(req,socket,head,ws=>wss.emit("connection",ws,req));
});

function roomService(){
const rooms = new Map();
const pinKey = randomBytes(32);
const proof = (code, pin) => createHmac("sha256", pinKey).update(code + ":" + pin).digest();
const nickname = s => typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").trim().replace(/\s+/g," ").normalize("NFC").slice(0,14).trim() : "";
function taken(ws, name) {
  const key = name.toLowerCase();
  const user=auth?.account(ws.login);
  for (const other of wss.clients) {
    // The same account may browse on multiple devices but still gets only one seat per nickname.
    if(user && user===auth.account(other.login))continue;
    if (other !== ws && other.readyState === 1 && other.nick && other.nick.toLowerCase() === key) return true;
  }
  // A disconnected seat keeps its name until the reconnect grace period ends.
  for (const room of rooms.values()) for (const m of room.members.values()) {
    if (m.ws !== ws && m.pres.nm.toLowerCase() === key) return true;
  }
  return false;
}
function playing(room) {
  if(room.table?.active)return true;
  const state = room.owner.pres.st;
  return !!(state && state.g && state.g !== "lobby");
}
function send(ws, m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }
function directory() {
  const list = [];
  for (const [code, room] of rooms) {
    // Older hosts do not send a directory flag. Every connected room is visible.
    if (!room.owner.ws) continue;
    // Never expose presence, guest names, game data or login material here.
    list.push({code, host:room.owner.pres.nm, count:[...room.members.values()].filter(m=>m.ws).length,
      locked:!!room.proof, playing:playing(room),...(room.table?.monitor?{monitor:true}:{})});
  }
  return list;
}
function notify() {
  let message;
  for (const ws of wss.clients) if (ws.watching && ws.readyState === 1) {
    if (!message) message = JSON.stringify({t:"rooms",rooms:directory()});
    ws.send(message);
  }
}
function rememberName(ws,name){
  try{auth?.updateName(ws.login,name);return true}
  catch{return false}
}
function rename(ws, input) {
  const name = nickname(input);
  if (!name || taken(ws,name)) return send(ws, {t:"named",code:name ? "name_taken" : "invalid"});
  const room = rooms.get(ws.room), member = room && room.members.get(ws.id);
  if(!ws.watching&&member?.ws!==ws)return;
  if(!rememberName(ws,name))return send(ws,{t:"named",code:"profile_error"});
  if (member && member.ws === ws) member.pres.nm = name;
  else if (ws.watching) ws.nick = name;
  else return;
  send(ws, {t:"named",name});
  if (member) {
    broadcast(room);
    if (member === room.owner) notify();
  }
}
function broadcast(room) {
  const pres = {};
  for (const [id, m] of room.members) pres[id] = m.pres;
  if(room.table?.active){
    for(const m of room.members.values())if(m.ws)send(m.ws,{t:"all",pres,table:room.table.view(m.id)});
    return;
  }
  const status = {t:"all",nightScores:standings(room),saved:!!room.table,deskSaved:!!room.desk,away:room.table?[...room.table.away]:[]};
  for(const m of room.members.values())if(m.ws)send(m.ws,{...status,pres:m===room.owner?pres:guestView(pres,m.id)});
}
function promote(room){
  const remote=room.table?.monitor&&room.members.get(room.table.remote);
  const next=remote?.ws?remote:[...room.members.values()].find(m=>m.ws&&m.party);
  if(!next||room.owner.ws)return false;
  room.owner.pres.r="p";delete room.owner.pres.st;
  room.owner=next;next.pres.r="host";
  next.pres.st={g:"lobby",v:1,order:[...room.members.keys()]};
  return true;
}
function poker(room,member,d){
  if(!member?.party)return;
  const fail=code=>send(member.ws,{t:"tableError",code});
  if(d.cmd==="nightStart"){
    if(room.owner!==member||playing(room))return fail("stale");
    if([...room.members.values()].some(m=>m.ws&&(!m.night||(d.game==="alibi"&&!m.alibi))))return fail("nightVersion");
    const game=new Night(room,()=>broadcast(room));
    if(!game.start(d))return fail("nightPlayers");
    room.parked=room.table;room.table=game;
    for(const m of room.members.values())delete m.pres.act;
    room.owner.pres.st={g:"lobby",v:1,order:[...room.members.keys()]};
    game.publish();notify();return;
  }
  if(room.table?.night){
    const game=room.table;
    if(!game.command(member,d))return fail("nightMove");
    if(!game.active){
      room.table=room.parked;room.parked=null;
      room.owner.pres.st={g:"lobby",v:game.rev+1,order:[...room.members.keys()]};
      notify();
    }
    game.publish();return;
  }
  if(d.cmd==="monitor"){
    if(room.owner!==member||playing(room))return fail("stale");
    if([...room.members.values()].some(m=>m.ws&&!m.party))return fail("version");
    let desk;
    if(d.resume===true){
      if(!room.desk)return fail("stale");
      desk=room.desk;desk.reopen();
    }else{
      desk=new Monitor(room,()=>broadcast(room));
      if(!desk.start(d))return fail("setup");
    }
    room.parked=room.table;room.table=desk;room.desk=desk;
    for(const m of room.members.values())delete m.pres.act;
    room.owner.pres.st={g:"lobby",v:1,order:[...room.members.keys()]};
    desk.publish();notify();return;
  }
  if(room.table?.monitor){
    const desk=room.table;
    if(!desk.command(member,d))return fail("stale");
    if(!desk.active){
      room.table=room.parked;room.parked=null;
      room.owner.pres.st={g:"lobby",v:desk.rev+1,order:[...room.members.keys()]};
      notify();
    }
    desk.publish();return;
  }
  if(d.cmd==="away"&&d.value===false&&room.table&&!room.table.active){
    if(room.table.away.delete(member.id))broadcast(room);
    return;
  }
  if(d.cmd==="start"){
    if(room.owner!==member||room.table?.active||playing(room))return fail("stale");
    if([...room.members.values()].some(m=>m.ws&&!m.party))return fail("version");
    if([...room.members.values()].filter(m=>m.ws).length>8)return fail("full");
    const table=room.table&&!d.reset?room.table:new Table(room,d,()=>broadcast(room));
    if(!table.start())return fail("players");
    room.table=table;
    for(const m of room.members.values())delete m.pres.act;
    room.owner.pres.st={g:"lobby",v:1,order:[...room.members.keys()]};
    table.publish(); notify();return;
  }
  if(!room.table?.active||!room.table.command(member,d))return fail("stale");
  if(!room.table.active){
    room.owner.pres.st={g:"lobby",v:room.table.rev+1,order:[...room.members.keys()]};
    notify();
  }
  room.table.publish();
}
function remove(room, member) {
  clearTimeout(member.promote);clearTimeout(member.expire);
  if(rooms.get(room.code)!==room||room.members.get(member.id)!==member)return;
  if(room.owner===member&&room.table?.active)promote(room);
  if (room.owner === member) {
    room.table?.stop();
    rooms.delete(room.code);
    for (const m of room.members.values()) {
      clearTimeout(m.promote);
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
  notify();
}
function sound(room,member,index){
  if(room.table?.night||room.table?.monitor||!room.table?.active||!Number.isInteger(index)||index < -1||index>11)return;
  // Stops must always go through, including while a clip is still downloading.
  if(index===-1&&room.speaker!==member.id)return;
  room.speaker=index<0?null:member.id;
  for(const m of room.members.values())if(m.ws&&m!==member)send(m.ws,{t:"sound",id:member.id,index});
}
function leave(ws, explicit) {
  ws.watching = false; ws.nick = null;
  const code = ws.room; if (!code) return; ws.room = null;
  const room = rooms.get(code), member = room && room.members.get(ws.id);
  if (!member || member.ws !== ws) return;
  sound(room,member,-1);
  member.ws = null;
  if(room.table?.active){
    room.table.connection(member.id,false);
    if(!explicit&&member.resume){
      // Keep the seat after a reload. The new host gets controls, never the old host's hand.
      member.expire=setTimeout(()=>remove(room,member),90000);
      if(room.owner===member)member.promote=setTimeout(()=>{
        if(rooms.get(code)===room&&room.owner===member&&room.table?.active&&promote(room)){
          broadcast(room);notify();
        }
      },5000);
      broadcast(room);notify();return;
    }
  }
  if (explicit || !member.resume) return remove(room, member);
  // A brief network drop should not change a player's seat or make the host role available.
  member.expire = setTimeout(() => remove(room, member), 15000);
  notify();
}
function join(ws, d) {
  const code = d.code, host = d.host === true;
  const name = nickname(d.name);
  const fail = code => send(ws, {t:"err", code});
  if (typeof code !== "string" || !/^\d{4}$/.test(code) || !name) return fail("invalid");
  let room = rooms.get(code), member;
  if(room?.table?.night&&(d.night!==1||(room.table.game==="alibi"&&d.alibi!==1)))return fail("version");
  if (d.resume) {
    member = room && [...room.members.values()].find(m => m.resume === d.resume && (room.table?.active || (room.owner===m) === host));
    if (!member) return fail("room_closed");
    clearTimeout(member.expire);clearTimeout(member.promote);
    if (member.ws) { member.ws.room = null;send(member.ws,{t:"err",code:"replaced"}); member.ws.close(); }
  } else {
    const pin = d.pin === undefined ? "" : d.pin;
    if (typeof pin !== "string" || (pin && !/^\d{4,8}$/.test(pin))) return fail("invalid_pin");
    if (host) {
      if (room) return fail("room_taken");
    } else {
      if (!room || !room.owner.ws) return fail("no_room");
      if(room.table?.active&&d.party!==1)return fail("version");
      if (room.proof) {
        if (!pin) return fail("pin_required");
        const now = Date.now();
        if (now >= room.until) { room.misses = 0; room.until = now + 30000; }
        if (room.misses >= 8) return fail("pin_wait");
        if (!timingSafeEqual(room.proof, proof(code,pin))) { room.misses++; return fail("wrong_pin"); }
      }
    }
    if (taken(ws,name)) return fail("name_taken");
    if(!rememberName(ws,name))return fail("profile_error");
    if (host) {
      room = {code, members:new Map(), proof:pin ? proof(code,pin) : null, misses:0, until:0};
      rooms.set(code, room);
    }
    const id = "p" + randomBytes(6).toString("hex");
    member = {id, party:d.party===1, pres:{nm:name,c:code,r:host?"host":"p"}, resume:d.reconnect===true ? randomBytes(24).toString("hex") : null};
    if (host) room.owner = member;
    room.members.set(id, member);
  }
  member.night=d.night===1&&member.party;
  member.alibi=d.alibi===1;
  ws.watching = false; ws.nick = null;
  member.ws = ws; ws.room = code; ws.id = member.id;
  if(room.table?.active){
    if(!room.owner.ws)promote(room);
    room.table.connection(member.id,true);
  }
  if(auth)send(ws,auth.profile(ws.login));
  send(ws, {t:"joined", id:ws.id, name:member.pres.nm, resume:member.resume, locked:!!room.proof,party:member.party,host:member===room.owner});
  broadcast(room);
  notify();
}

const wss = new WebSocketServer({ noServer:true, maxPayload: 8 * 1024 });
wss.on("connection", (ws,req) => {
  if(auth){
    if(req.headers.origin && req.headers.origin!==auth.origin)return ws.close(1008);
    if(req.headers.origin===auth.origin)ws.login=auth.sessionKey(req);
  }
  ws.alive = true; ws.on("pong", () => { ws.alive = true; });
  ws.on("message", raw => {
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d || typeof d !== "object") return;
    if (d.t === "watch" && !ws.room) {
      const first=!ws.watching;
      ws.watching = true;
      if(first&&auth){
        const profile=auth.profile(ws.login);
        send(ws,profile);
        if(profile.name)rename(ws,profile.name);
      }
      return send(ws, {t:"rooms",rooms:directory()});
    }
    if(d.t==="rename"&&d.auto&&auth?.account(ws.login))return;
    if (d.t === "rename") return rename(ws,d.name);
    if (d.t === "join" && !ws.room) return join(ws, d);
    if(d.t==="sound"&&ws.room){
      const room=rooms.get(ws.room),member=room?.members.get(ws.id);
      if(member?.ws===ws)sound(room,member,d.index);
      return;
    }
    if(d.t==="reaction"&&ws.room){
      const room=rooms.get(ws.room),member=room?.members.get(ws.id),now=Date.now();
      if(room?.table?.night||room?.table?.monitor||!room?.table?.active||member?.ws!==ws||!Number.isInteger(d.index)||d.index<0||d.index>10)return;
      const target=d.target;
      if(target!=null&&(!room.table.p.seat.includes(target)||target===member.id))return;
      if(now<member.reactAt)return;
      member.reactAt=now+2500;room.speaker=member.id;
      for(const m of room.members.values())if(m.ws)send(m.ws,{t:"reaction",id:member.id,index:d.index,...(target?{target}:{})});
      return;
    }
    if(d.t==="table"&&ws.room){
      const room=rooms.get(ws.room), member=room?.members.get(ws.id);
      if(member?.ws===ws)poker(room,member,d);
      return;
    }
    if (d.t === "pres" && ws.room && d.p && typeof d.p === "object") {
      if (JSON.stringify(d.p).length > 4096) return;
      const room = rooms.get(ws.room), m = room && room.members.get(ws.id); if (!m || m.ws !== ws) return;
      if(room.table?.active)return;
      if(d.p.st?.poker?.hands)return send(ws,{t:"tableError",code:"version"});
      const act = d.p.act;
      if (act && Number.isSafeInteger(act.n) && typeof act.a === "string") m.pres.act = {n:act.n,a:act.a};
      if (m === room.owner && d.p.st) {
        const before = playing(room);
        m.pres.st = d.p.st;
        if (before !== playing(room)) notify();
      }
      broadcast(room);
    } else if (d.t === "leave") leave(ws, true);
  });
  ws.on("close", code => leave(ws, !rooms.get(ws.room)?.table?.active && (code === 1000 || code === 1001)));
  ws.on("error", () => ws.terminate());
});
const heartbeat = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; try { ws.ping(); } catch {} } }, 15000);
server.on("close", () => clearInterval(heartbeat));
function availableName(login,input){
  const name=nickname(input);
  return name && !taken({login},name)?name:"";
}
return {wss,rooms,directory,availableName};
}

if (require.main === module) server.listen(PORT, HOST, () => console.log(`wongluea on http://${HOST}:${PORT} ${lanOnly?"(LAN)":"serving "+SITE}`));
module.exports = server;
