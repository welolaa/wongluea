// node tools/test-rooms.cjs after installing the existing server dependency.
"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {once}=require("node:events");
const {createRequire}=require("node:module");
const {randomInt}=require("node:crypto");
const WS=createRequire(require.resolve("../server/package.json"))("ws");
const server=require("../server/server.js");

test("room client URL matches the current file",()=>{
  const {readFileSync}=require("node:fs");
  const read=file=>readFileSync(require.resolve("../"+file),"utf8").replace(/\r\n/g,"\n");
  for(const file of ["net.js","room-core.js","phone-engine/alibi.js","phone-engine/monitor.js","phone-engine/night.js","phone-engine/odds.js","phone-engine/poker.js"]){
    const version=require("node:crypto").createHash("sha256").update(read(file.replace("phone-engine/","server/"))).digest("hex").slice(0,12);
    assert.ok(read("net-phone.js").includes(file+"?v="+version),"Update "+file+" in net-phone.js to "+version);
  }
  for(const file of ["net-ws.js","net.js","net-phone.js"]){
    const version=require("node:crypto").createHash("sha256").update(read(file)).digest("hex").slice(0,12);
    assert.ok(read("index.html").includes(file+"?v="+version),"Update the "+file+" cache version to "+version);
  }
});

test("guest views hide action payloads, other roles and folded PeerJS cards",()=>{
  const {guestView}=require("../net");
  const hands={a:["Qs","5c"],b:["6h","2c"],c:["Ah","Ks"]};
  const poker={hands,folded:["c"],res:null};
  const pres={a:{st:{poker,spy:{w:{a:"one",b:"two"}}}},b:{act:{n:1,a:"vote:a"}}};
  assert.deepEqual(guestView(pres,"b").a.st.poker.hands,{b:hands.b});
  assert.deepEqual(guestView(pres,"b").a.st.spy.w,{b:"two"});
  assert.equal(guestView(pres,"a").b.act,undefined);
  poker.res={show:true};
  assert.deepEqual(guestView(pres,"b").a.st.poker.hands,{a:hands.a,b:hands.b});
  assert.equal(pres.b.act.a,"vote:a");
  assert.equal(pres.a.st.poker.hands.c[0],"Ah");
});

test("public directory, optional locks and session lifecycle", {timeout:10000}, async t=>{
  const sockets=[];
  t.after(async()=>{
    for(const s of sockets) if(s.readyState===WS.OPEN){s.send(JSON.stringify({t:"leave"}));s.close();}
    await new Promise(resolve=>server.close(resolve));
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const origin="http://127.0.0.1:"+server.address().port;
  const list=async()=>{
    const res=await fetch(origin+"/rooms.json");
    assert.equal(res.headers.get("cache-control"),"no-store");
    return (await res.json()).rooms;
  };
  async function connect(){
    const ws=new WS(origin.replace("http:","ws:")+"/ws");
    sockets.push(ws);
    const queue=[], waiters=[];
    ws.on("message",raw=>{
      const msg=JSON.parse(raw);
      if(waiters.length) waiters.shift()(msg); else queue.push(msg);
    });
    async function next(type){
      for(;;){
        const msg=queue.length?queue.shift():await new Promise(resolve=>waiters.push(resolve));
        if(!type||msg.t===type) return msg;
      }
    }
    const send=msg=>ws.send(JSON.stringify(msg));
    await once(ws,"open");
    return {ws,send,next};
  }
  async function enter(options={}){
    const s=await connect();
    s.send({t:"join",code:"0123",name:"เพื่อน",listed:true,reconnect:true,...options});
    return {...s,reply:await s.next()};
  }
  async function rejected(options,code){
    const {reply,ws}=await enter(options);
    assert.deepEqual(reply,{t:"err",code}); ws.close();
  }
  assert.deepEqual(await list(),[]);
  await rejected({host:true,pin:"x"},"invalid_pin");
  await rejected({code:"12"},"invalid");
  const pin=String(randomInt(10000000,99999999));
  const owner=await enter({host:true,name:"โฮสต์",pin});
  assert.equal(owner.reply.locked,true);
  assert.ok(owner.reply.resume);
  owner.send({t:"pres",p:{nm:"other",pin,st:{g:"story",card:"test-only"}}});
  await owner.next("all"); await owner.next("all");
  const item={code:"0123",host:"โฮสต์",count:1,locked:true,playing:true};
  assert.deepEqual(await list(),[item]);
  await rejected({},"pin_required");
  await rejected({pin:pin.slice(1)},"wrong_pin");
  await rejected({host:true},"room_taken");
  await rejected({name:" โฮสต์ ",pin},"name_taken");
  const guest=await enter({pin,avatar:21});
  const pres=(await guest.next("all")).pres;
  assert.deepEqual(Object.keys(pres[owner.reply.id]).sort(),["c","nm","r","st"]);
  assert.equal(pres[owner.reply.id].nm,"โฮสต์");
  guest.send({t:"pres",p:{nm:"โฮสต์",r:"host",c:"7777",st:{g:"poker"},pin}});
  const peer=(await guest.next("all")).pres[guest.reply.id];
  assert.deepEqual(peer,{c:"0123",r:"p",nm:"เพื่อน"});
  assert.deepEqual(await list(),[{...item,count:2}]);
  const closed=once(owner.ws,"close"); owner.ws.terminate(); await closed;
  for(let i=0;i<20&&(await list()).length;i++)await new Promise(r=>setTimeout(r,10));
  assert.deepEqual(await list(),[]);
  await rejected({host:true},"room_taken");
  await rejected({host:true,name:"โฮสต์",resume:guest.reply.resume},"room_closed");
  const back=await enter({host:true,name:"โฮสต์",resume:owner.reply.resume});
  assert.equal(back.reply.id,owner.reply.id);
  assert.deepEqual(await list(),[{...item,count:2}]);
  for(let i=0;i<7;i++) await rejected({pin:pin.slice(1)},"wrong_pin");
  await rejected({pin:pin.slice(1)},"pin_wait");
  back.send({t:"leave"}); back.ws.close();
  assert.equal((await guest.next("err")).code,"room_closed");
  assert.deepEqual(await list(),[]);
  await rejected({},"no_room");
  const open=await enter({host:true,name:"A"});
  const player=await enter();
  assert.equal(player.reply.locked,false);
  assert.deepEqual(await list(),[{code:"0123",host:"A",count:2,locked:false,playing:false}]);
  const viewerId=player.reply.id,hostId=open.reply.id;
  await player.next("all");
  open.send({t:"pres",p:{st:{g:"spy",spy:{rev:false,w:{[viewerId]:"mine",[hostId]:"private"}}}}});
  const mine=(await player.next("all")).pres[hostId].st.spy;
  assert.deepEqual(mine.w,{[viewerId]:"mine"});
  const other=await enter({name:"คนดู"});
  assert.deepEqual((await other.next("all")).pres[hostId].st.spy.w,{});
  player.send({t:"pres",p:{act:{n:1,a:"ans:test-only"}}});
  assert.equal((await other.next("all")).pres[viewerId].act,undefined);
  let full;
  do{full=(await open.next("all")).pres}while(!full[viewerId]?.act);
  assert.equal(full[viewerId].act.a,"ans:test-only");
  assert.equal(full[hostId].st.spy.w[hostId],"private");
  other.send({t:"leave"});other.ws.close();
  player.send({t:"leave"}); player.ws.close();
  await rejected({name:"a"},"name_taken");
  open.send({t:"leave"}); open.ws.close();
  const legacy=await enter({host:true,name:"legacy",code:"8888",listed:undefined,reconnect:undefined});
  assert.equal(legacy.reply.t,"joined");
  const row={code:"8888",host:"legacy",count:1,locked:false,playing:false};
  assert.deepEqual(await list(),[row]);

  const phone=await connect(), viewer=await connect();
  for(const s of [phone,viewer]){
    s.send({t:"watch"});
    assert.deepEqual(await s.next(),{t:"rooms",rooms:[row]});
  }
  async function rename(client,name,reply){
    client.send({t:"rename",name});
    assert.deepEqual(await client.next("named"),{t:"named",...reply});
  }
  await rename(phone," June ",{name:"June"});
  await rename(viewer,"june",{code:"name_taken"});
  await rename(viewer,"LEGACY",{code:"name_taken"});
  await rejected({host:true,name:"June"},"name_taken");
  await rejected({host:true,name:"legacy"},"name_taken");
  await rejected({code:"8888",name:"Ju\u200bne"},"name_taken");
  phone.send({t:"join",code:"8888",name:"June",avatar:18,reconnect:true});
  const joined=await phone.next("joined");
  assert.deepEqual(await viewer.next(),{t:"rooms",rooms:[{...row,count:2}]});
  await rename(phone,"legacy",{code:"name_taken"});
  await rename(phone,"จูน",{name:"จูน"});
  const renamed=(await phone.next("all")).pres[joined.id];
  assert.equal(renamed.nm,"จูน");assert.equal(renamed.avatar,18);
  await rename(viewer,"June",{name:"June"});
  await rename(legacy,"June",{code:"name_taken"});
  await rename(legacy,"นาย",{name:"นาย"});
  assert.deepEqual((await viewer.next()).rooms,[{...row,count:2,host:"นาย"}]);
  legacy.send({t:"pres",p:{st:{g:"wheel"},nm:"legacy"}});
  assert.deepEqual((await viewer.next()).rooms,[{...row,count:2,host:"นาย",playing:true}]);
  legacy.send({t:"leave"});
  assert.deepEqual((await viewer.next()).rooms,[]);
  const newRoom=await enter({host:true,name:"จูน",pin});
  assert.deepEqual(await viewer.next(),{t:"rooms",rooms:[{...row,code:"0123",host:"จูน",locked:true}]});
  viewer.ws.close(); await once(viewer.ws,"close");
  await rename(newRoom,"June",{name:"June"});
  newRoom.send({t:"leave"}); newRoom.ws.close(); await once(newRoom.ws,"close");
  assert.deepEqual(await list(),[]);
});
