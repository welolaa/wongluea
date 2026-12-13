"use strict";
// Same room protocol, rules and per-player views for the website and the host phone.
// The transport owns connections and credentials. The engine owns a group's games.
function createRooms({clients,Table,Monitor,Night,standings,guestView,auth,token,proof,equal,changed,mobileHost=false}){
const rooms = new Map();
const nickname = s => typeof s === "string" ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,"").trim().replace(/\s+/g," ").normalize("NFC").slice(0,14).trim() : "";
function taken(ws, name) {
  const key = name.toLowerCase();
  const user=auth?.account(ws.login);
  for (const other of clients) {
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
// A waiting table has settings and seats, but no cards, stacks or running clocks.
function waiting(room){return !!room.pokerLobby&&!room.table?.active}
function lobbyListing(room){
  const {seats,onFull,table}=room.pokerLobby;
  const {bots,sb,start}=table.cfg;
  return {seats,onFull,bots,sb,start,full:room.members.size>=seats};
}
function lobbyView(room){
  const {table,rev}=room.pokerLobby;
  return {...lobbyListing(room),rev,config:table.cfg,botNames:Object.values(table.names),
    offline:[...room.members.values()].filter(m=>!m.ws).map(m=>m.id)};
}
function directory() {
  const list = [];
  for (const [code, room] of rooms) {
    // Older hosts do not send a directory flag. Every connected room is visible.
    if (!room.owner.ws) continue;
    // Never expose presence, guest names, game data or login material here.
    list.push({code, host:room.owner.pres.nm, ...(room.owner.pres.avatar?{avatar:room.owner.pres.avatar}:{}), count:[...room.members.values()].filter(m=>m.ws).length,
      locked:!!room.proof, playing:playing(room),...(room.pokerLobby?{pokerLobby:lobbyListing(room)}:{}),...(room.table?.monitor?{monitor:true}:{})});
  }
  return list;
}
function notify() {
  if(changed)changed(directory()[0]);
  let message;
  for (const ws of clients) if (ws.watching && ws.readyState === 1) {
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
  if(waiting(room))status.pokerLobby=lobbyView(room);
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
function validLobby(plan,count){
  return plan&&Number.isInteger(plan.seats)&&plan.seats>=Math.max(2,count)&&plan.seats<=8&&
    typeof plan.onFull==="boolean"&&Number.isInteger(plan.bots)&&plan.bots>=0&&plan.bots<=5&&plan.seats+plan.bots<=8;
}
function configureLobby(room,plan){
  room.pokerLobby=plan?{seats:plan.seats,onFull:plan.onFull,table:new Table(room,plan,()=>broadcast(room))}:null;
  for(const m of room.members.values())delete m.pres.act;
  room.owner.pres.st={g:"lobby",v:1,order:[...room.members.keys()]};
}
function deal(room,table){
  if(!table.start())return false;
  room.table=table;
  for(const m of room.members.values())delete m.pres.act;
  room.owner.pres.st={g:"lobby",v:1,order:[...room.members.keys()]};
  table.publish();notify();return true;
}
function canDeal(room){
  return room.members.size>=2&&[...room.members.values()].every(m=>m.ws&&m.ws.readyState===1);
}
// All joins, including reconnects, go through the same gate. The last seat starts
// a full table on the server even if the host has put their phone in the background.
function lobbyChanged(room){
  if(waiting(room)){
    const lobby=room.pokerLobby;
    lobby.rev=room.lobbyRev=(room.lobbyRev||0)+1;
    if(lobby.onFull&&room.members.size===lobby.seats&&canDeal(room)&&deal(room,lobby.table))return;
  }
  broadcast(room);notify();
}
function poker(room,member,d){
  if(!member?.party)return;
  const fail=code=>send(member.ws,{t:"tableError",code});
  if(d.cmd==="lobbySetup"||d.cmd==="lobbyCancel"||d.cmd==="lobbyDeal"){
    const lobby=room.pokerLobby;
    if(member!==room.owner||playing(room)||!member.lobbies||d.rev!==(lobby?.rev||0))return fail("lobbyChanged");
    if(d.cmd==="lobbySetup"){
      if(!validLobby(d.plan,room.members.size))return fail("lobbySeats");
      if([...room.members.values()].some(m=>!m.lobbies))return fail("lobbyVersion");
      configureLobby(room,d.plan);lobbyChanged(room);return;
    }
    if(!lobby)return fail("lobbyChanged");
    if(d.cmd==="lobbyCancel"){
      configureLobby(room,null);lobbyChanged(room);return;
    }
    if(lobby.onFull||!canDeal(room)||!deal(room,lobby.table))return fail("lobbyChanged");
    return;
  }
  if(waiting(room))return fail("lobbyChanged");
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
    if(!deal(room,table))return fail("players");
    return;
  }
  if(!room.table?.active||!room.table.command(member,d))return fail("stale");
  if(!room.table.active){
    room.pokerLobby=null;
    room.owner.pres.st={g:"lobby",v:room.table.rev+1,order:[...room.members.keys()]};
    notify();
  }
  room.table.publish();
}
function remove(room, member) {
  clearTimeout(member.promote);clearTimeout(member.expire);
  if(rooms.get(room.code)!==room||room.members.get(member.id)!==member)return;
  if(!mobileHost&&room.owner===member&&room.table?.active)promote(room);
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
    return lobbyChanged(room);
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
      if(!mobileHost&&room.owner===member)member.promote=setTimeout(()=>{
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
  if(waiting(room))return lobbyChanged(room);
  notify();
}
function join(ws, d) {
  const code = d.code, host = d.host === true;
  const name = nickname(d.name);
  const fail = code => send(ws, {t:"err", code});
  if (typeof code !== "string" || !/^\d{4}$/.test(code) || !name) return fail("invalid");
  let room = rooms.get(code), member;
  const lobbies=d.lobbies===1&&d.party===1;
  if((room?.pokerLobby||d.pokerLobby)&&!lobbies)return fail("version");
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
      if(d.pokerLobby&&!validLobby(d.pokerLobby,1))return fail("lobby_seats");
    } else {
      if (!room || !room.owner.ws) return fail("no_room");
      if(room.pokerLobby){
        if(room.table?.active)return fail("lobby_playing");
        if(room.members.size>=room.pokerLobby.seats)return fail("lobby_full");
      }
      if(room.table?.active&&d.party!==1)return fail("version");
      if (room.proof) {
        if (!pin) return fail("pin_required");
        const now = Date.now();
        if (now >= room.until) { room.misses = 0; room.until = now + 30000; }
        if (room.misses >= 8) return fail("pin_wait");
        if (!equal(room.proof, proof(code,pin))) { room.misses++; return fail("wrong_pin"); }
      }
    }
    if (taken(ws,name)) return fail("name_taken");
    if(!rememberName(ws,name))return fail("profile_error");
    if (host) {
      room = {code, members:new Map(), proof:pin ? proof(code,pin) : null, misses:0, until:0};
      rooms.set(code, room);
    }
    const id = "p" + token(6);
    member = {id, party:d.party===1, pres:{nm:name,c:code,r:host?"host":"p"}, resume:d.reconnect===true ? token(24) : null};
    if (host) room.owner = member;
    room.members.set(id, member);
    if(host&&d.pokerLobby)configureLobby(room,d.pokerLobby);
  }
  const profile=auth?.profile(ws.login);
  const avatar=profile?.avatar??d.avatar;
  if(Number.isInteger(avatar)&&avatar>=1&&avatar<=20)member.pres.avatar=avatar;
  member.night=d.night===1&&member.party;
  member.alibi=d.alibi===1;member.lobbies=lobbies;
  ws.watching = false; ws.nick = null;
  member.ws = ws; ws.room = code; ws.id = member.id;
  if(room.table?.active){
    if(!mobileHost&&!room.owner.ws)promote(room);
    room.table.connection(member.id,true);
  }
  if(profile)send(ws,profile);
  send(ws, {t:"joined", id:ws.id, name:member.pres.nm, resume:member.resume, locked:!!room.proof,party:member.party,host:member===room.owner,...(lobbies?{lobbies:1}:{})});
  lobbyChanged(room);
}

function receive(ws,d){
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
      if(room.table?.active||waiting(room))return;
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
}
function availableName(login,input){
  const name=nickname(input);
  return name && !taken({login},name)?name:"";
}
return {rooms,directory,availableName,receive,leave};
}
if(typeof module!=="undefined")module.exports={createRooms};
else window.WLPhone.createRooms=createRooms;
