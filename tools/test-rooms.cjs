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
  const version=require("node:crypto").createHash("sha256").update(read("net-ws.js")).digest("hex").slice(0,12);
  assert.ok(read("index.html").includes("net-ws.js?v="+version),"Update the net-ws.js cache version to "+version);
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
  async function enter(options={}){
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
    send({t:"join",code:"0123",name:"เพื่อน",listed:true,reconnect:true,...options});
    const reply=await next();
    return {ws,reply,send,next};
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
  const guest=await enter({pin});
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
  player.send({t:"leave"}); player.ws.close();
  await rejected({name:"a"},"name_taken");
  open.send({t:"leave"}); open.ws.close();
  const legacy=await enter({host:true,name:"legacy",code:"8888",listed:false,reconnect:false});
  assert.equal(legacy.reply.t,"joined");
  assert.deepEqual(await list(),[]);
});
