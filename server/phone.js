"use strict";
// Pairing only. Room PIN, seat tokens and all game messages stay on the phones.
const {WebSocketServer}=require("ws");
const {randomBytes}=require("node:crypto");
const {isIP}=require("node:net");
function network(req){
  const peer=req.socket.remoteAddress;
  // Only the local tunnel can identify the visitor behind the public site.
  const local=peer==="127.0.0.1"||peer==="::1"||peer==="::ffff:127.0.0.1";
  const ip=local&&req.headers["cf-connecting-ip"]||peer;
  if(isIP(ip)===4)return ip;
  if(isIP(ip)!==6)return "";
  const addr=new URL("http://["+ip+"]/").hostname.slice(1,-1);
  const [left,right]=addr.split("::");
  const parts=left?left.split(":"):[];
  const tail=right?right.split(":"):[];
  return [...parts,...Array(8-parts.length-tail.length).fill("0"),...tail].slice(0,4).join(":");
}
function phoneDirectory(auth){
  const wss=new WebSocketServer({noServer:true,maxPayload:24576});
  const rooms=new Map();
  const cat=id=>Number.isInteger(id)&&id>=1&&id<=20?{avatar:id}:{};
  const clean=name=>typeof name==="string"?name.normalize("NFC").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").trim().replace(/\s+/g," ").slice(0,14):"";
  function allowed(req){
    const h=req.headers;
    if(!network(req))return false;
    if(auth)return h.origin===auth.origin && !!isIP(h["cf-connecting-ip"]||"") && ["127.0.0.1","::1","::ffff:127.0.0.1"].includes(req.socket.remoteAddress);
    return h.origin==="http://"+h.host||h.origin==="https://"+h.host;
  }
  function send(ws,data){if(ws.readyState===1)ws.send(JSON.stringify(data))}
  function list(scope){
    const rows=[];
    for(const room of rooms.values())if(room.scope===scope)rows.push(room.row);
    return {t:"rooms",rooms:rows};
  }
  function notify(scope){
    let data;
    for(const s of wss.clients)if(s.watching&&s.scope===scope)send(s,data??=list(scope));
  }
  wss.on("connection",(ws,req)=>{
    const scope=ws.scope=network(req);
    const key=auth?.sessionKey(req);
    let room,guestId,timer;
    const error=code=>send(ws,{t:"err",code});
    ws.on("message",raw=>{
      let d;try{d=JSON.parse(raw)}catch{return}
      if(!d||typeof d!=="object")return;
      if(!room){
        if(d.t==="watch"){
          if(!ws.watching&&auth){
            const profile=auth.profile(key);
            send(ws,profile);
            if(profile.name)send(ws,{t:"named",name:profile.name});
          }
          ws.watching=true;
          return send(ws,list(scope));
        }
        if(d.t==="rename"&&ws.watching){
          if(d.auto&&auth?.account(key))return;
          const name=clean(d.name);
          if(!name)return send(ws,{t:"named",code:"invalid"});
          try{auth?.updateName(key,name)}catch{return send(ws,{t:"named",code:"profile_error"})}
          return send(ws,{t:"named",name});
        }
        if(!["host","dial"].includes(d.t)||typeof d.code!=="string"||!/^\d{4}$/.test(d.code))return;
        const id=scope+"/"+d.code;
        ws.watching=false;
        if(d.t==="host"){
          if(rooms.has(id))return error("room_taken");
          const host=clean(d.host);
          if(!host)return error("invalid");
          room={id,scope,owner:ws,pending:new Map(),row:{code:d.code,host,...cat(d.avatar),locked:!!d.locked,count:1,playing:false}};
          rooms.set(id,room);
          send(ws,{t:"ready"});
          return notify(scope);
        }
        const host=rooms.get(id);
        if(!host)return error("no_room");
        if(host.pending.size>=16)return error("busy");
        room=host;guestId=randomBytes(12).toString("hex");
        room.pending.set(guestId,ws);
        timer=setTimeout(()=>ws.close(),15000);
        return send(room.owner,{t:"dial",id:guestId});
      }
      if(ws===room.owner&&d.t==="info"){
        if(!Number.isSafeInteger(d.count)||d.count<1||d.count>128)return;
        const next={...room.row,...cat(d.avatar),count:d.count,playing:!!d.playing,monitor:!!d.monitor,host:clean(d.host)||room.row.host};
        if(JSON.stringify(next)!==JSON.stringify(room.row)){room.row=next;notify(scope)}
        return;
      }
      // One non-trickled data-only SDP exchange per peer. No peer-to-peer routing between guests.
      if(typeof d.sdp!=="string"||d.sdp.length>20000||!/^m=application /m.test(d.sdp)||/^m=(?!application )/m.test(d.sdp))return;
      if(ws===room.owner&&d.t==="offer"){
        const target=room.pending.get(d.id);
        if(!target||target.offered)return;
        target.offered=true;send(target,{t:"offer",sdp:d.sdp});
      }else if(guestId&&ws.offered&&d.t==="answer"&&!ws.answered){
        ws.answered=true;send(room.owner,{t:"answer",id:guestId,sdp:d.sdp});
      }
    });
    ws.on("close",()=>{
      clearTimeout(timer);
      if(!room)return;
      if(ws!==room.owner){room.pending.delete(guestId);return}
      rooms.delete(room.id);
      for(const g of room.pending.values()){send(g,{t:"err",code:"room_closed"});g.close()}
      notify(scope);
    });
  });
  return {wss,allowed,count:()=>rooms.size};
}
module.exports={phoneDirectory};
