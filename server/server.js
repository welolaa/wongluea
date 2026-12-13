// เมียวเล่า: static site + room relay over WebSocket.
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

const {createRooms}=require("../room-core");
const {phoneDirectory}=require("./phone");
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
  // Only game engines are shared with a phone. The server directory stays private.
  const game=/^\/phone-engine\/(poker|odds|monitor|alibi|night)\.js$/.exec(p);
  if(game){
    res.writeHead(200,{"Content-Type":TYPES[".js"],"Cache-Control":"no-cache"});
    return fs.createReadStream(path.join(__dirname,game[1]+".js")).on("error",()=>res.destroy()).pipe(res);
  }
  if(auth&&p.startsWith("/auth/"))return auth.handle(req,res,p,online.availableName);
  if (p === "/server.json" || p === "/rooms.json") {
    const direct=lan.direct(req,lanOnly);
    const local=lanOnly||new URL(req.url,"http://x").searchParams.get("lan")==="1";
    if(local&&!direct){res.writeHead(403);return res.end()}
    const {directory,rooms}=local?nearby:online;
    res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
    return res.end(JSON.stringify(p === "/rooms.json" ? {rooms: directory()} : {ws:"/ws", rooms:rooms.size+(local?0:phones.count()), remotes:local&&!lanOnly?0:desks.count(), directory:true, lan:direct, lanOnly, phone:!lanOnly, google:!!auth}));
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
const online=roomService(), nearby=roomService(), phones=phoneDirectory(auth);
const desks=require("./desk-link").deskLinks();
const hubs=[online.wss,nearby.wss,phones.wss,desks.wss];
for(const hub of hubs)hub.on("connection",ws=>{
  ws.alive=true;
  ws.on("pong",()=>{ws.alive=true});
  ws.on("error",()=>ws.terminate());
});
const heartbeat=setInterval(()=>{
  for(const hub of hubs)for(const ws of hub.clients){
    if(!ws.alive){ws.terminate();continue}
    ws.alive=false;ws.ping();
  }
},15000);
server.on("close",()=>clearInterval(heartbeat));
server.on("upgrade",(req,socket,head)=>{
  let url;
  try{url=new URL(req.url,"http://x")}catch{return socket.destroy()}
  const desk=url.searchParams.get("desk")==="1";
  const local=url.searchParams.get("lan")==="1";
  if(url.pathname!=="/ws"||(lanOnly&&!local&&!desk)||((local||lanOnly)&&!lan.direct(req,lanOnly)))return socket.destroy();
  const phone=url.searchParams.get("phone")==="1";
  if(desk&&(phone||local||!phones.allowed(req)))return socket.destroy();
  if(phone&&(local||lanOnly||!phones.allowed(req)))return socket.destroy();
  const {wss}=desk?desks:phone?phones:local?nearby:online;
  wss.handleUpgrade(req,socket,head,ws=>wss.emit("connection",ws,req));
});

function roomService(){
  const wss=new WebSocketServer({noServer:true,maxPayload:8*1024});
  const pinKey=randomBytes(32);
  const service=createRooms({
    clients:wss.clients,Table,Monitor,Night,standings,guestView,auth,
    token:n=>randomBytes(n).toString("hex"),
    proof:(code,pin)=>createHmac("sha256",pinKey).update(code+":"+pin).digest(),
    equal:timingSafeEqual
  });
  wss.on("connection",(ws,req)=>{
    if(auth){
      if(req.headers.origin && req.headers.origin!==auth.origin)return ws.close(1008);
      if(req.headers.origin===auth.origin)ws.login=auth.sessionKey(req);
    }
    ws.on("message",raw=>{
      let d;try{d=JSON.parse(raw)}catch{return}
      service.receive(ws,d);
    });
    ws.on("close",code=>{
      const room=service.rooms.get(ws.room);
      // Reloads also send 1000/1001. Poker seats are released immediately by the explicit leave message.
      service.leave(ws,!room?.table?.active&&!room?.pokerLobby&&(code===1000||code===1001));
    });
  });
  return {wss,...service};
}

if (require.main === module) server.listen(PORT, HOST, () => console.log(`Meowlao on http://${HOST}:${PORT} ${lanOnly?"(LAN)":"serving "+SITE}`));
module.exports = server;
