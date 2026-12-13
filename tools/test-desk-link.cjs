"use strict";
const {test}=require("node:test");
const {on,once}=require("node:events");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const WebSocket=require(require.resolve("ws",{paths:[require.resolve("../server/server.js")]}));
const app=require("../server/server.js");
const cfg={names:["ก","ข","ค"],sb:5,bb:10,minutes:15,hand:1,dealer:0};

test("single monitor works without WebSocket, saves in this tab and limits the remote to exposed cards",()=>{
  const values=new Map();
  const ctx={window:{},WLPhone:require("../server/monitor"),sessionStorage:{
    getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)
  }};
  vm.runInNewContext(fs.readFileSync(require.resolve("../tabletop.js"),"utf8"),ctx);
  const api=ctx.window.MeowTable;
  const table=api.create(cfg,()=>{});
  table.begin();
  const rev=table.table.rev;
  const board={op:"board",rev,cards:["As","Kd","Qs"]};
  for(const op of ["level","save","layout","pause","finish","undo","lobby","remote"]){
    assert.equal(table.card({op,rev}),false);
  }
  assert.equal(table.card({...board,cards:["As","As","Qs"]}),false);
  assert.equal(table.card(board),true);
  assert.equal(table.card(board),false);
  let received;
  table.send({ready:()=>true,send:d=>{received=d.view}});
  assert.deepEqual([...received.board],board.cards);
  for(const key of ["history","stats","wins","elapsed","remote","dealer","sb"])assert.equal(key in received,false);
  assert.ok(table.play("desk",{op:"board",cards:[...board.cards,"Jh","Ts"]}));
  assert.ok(table.card({op:"judge",rev:table.table.rev,entries:[{id:0,cards:["3h","2s"]},{id:2,cards:["7s","5s"]}]}));
  assert.deepEqual([...table.table.showdown.winners],[2]);
  assert.ok(table.play("desk",{op:"save",pot:202}));
  assert.equal(table.table.h,2);
  table.close(true);
  const restored=api.create(null,()=>{});
  restored.begin();
  assert.equal(restored.table.history[0].pot,202);
  assert.equal(restored.table.paused,false);
  assert.ok(restored.play("desk",{op:"undo"}));
  assert.equal(restored.table.board.length,5);
  restored.close(false);
  assert.equal(api.read("table"),null);
});

test("pairing needs consent, stays out of both lobbies and can be reconnected then revoked",{timeout:8000},async t=>{
  const sockets=[];
  app.listen(0,"127.0.0.1");
  await once(app,"listening");
  t.after(()=>{
    for(const ws of sockets)ws.terminate();
    app.close();app.closeAllConnections?.();
  });
  const base="http://127.0.0.1:"+app.address().port;
  const status=async path=>(await fetch(base+path)).json();
  async function connect(origin=base,path="/ws?desk=1"){
    const ws=new WebSocket(base.replace("http:","ws:")+path,{origin});
    sockets.push(ws);
    await once(ws,"open");
    const msgs=on(ws,"message",{close:["close"]});
    return {ws,send:data=>ws.send(JSON.stringify(data)),next:async type=>{
      const msg=JSON.parse((await msgs.next()).value[0]);
      assert.equal(msg.t,type);
      return msg;
    }};
  }
  await assert.rejects(connect("https://elsewhere.test"));
  await assert.rejects(connect(base,"/ws?desk=1&lan=1"));
  await assert.rejects(connect(base,"/ws?desk=1&phone=1"));
  const table=await connect(),pad=await connect();
  table.send({t:"open"});
  const {code}=await table.next("code");
  assert.match(code,/^[0-9]{6}$/);
  const invalid=await connect();
  invalid.send({t:"join",code:"000000"});
  assert.equal((await invalid.next("error")).reason,"invalid");
  pad.send({t:"join",code});
  const {check}=await table.next("confirm");
  assert.match(check,/^[0-9]{4}$/);
  assert.equal((await pad.next("confirm")).check,check);
  const card={t:"card",rev:1,op:"board",cards:["As","Kh","Qc"]};
  pad.send(card);
  // Use a second join as an event barrier after both attempts to bypass consent.
  pad.send({t:"accept",check});
  table.send({t:"accept",check:"0000"});
  const occupied=await connect();
  occupied.send({t:"join",code});
  await occupied.next("error");
  table.send({t:"accept",check});
  const {key:tabletKey}=await table.next("linked"),{key}=await pad.next("linked");
  assert.notEqual(key,tabletKey);
  const reuse=await connect();
  reuse.send({t:"join",code});
  await reuse.next("error");
  assert.equal((await status("/server.json")).rooms,0);
  assert.equal((await status("/server.json")).remotes,1);
  for(const path of ["/rooms.json","/rooms.json?lan=1"])assert.deepEqual((await status(path)).rooms,[]);
  pad.send({...card,op:"finish"});pad.send({...card,rev:"1"});pad.send({...card,photo:"not forwarded"});
  assert.deepEqual(await table.next("card"),card);
  table.send({t:"state",view:{rev:2}});
  assert.equal((await pad.next("state")).view.rev,2);
  pad.ws.terminate();
  await table.next("away");
  const again=await connect();
  again.send({t:"resume",key});
  await table.next("linked");await again.next("linked");
  table.send({t:"leave"});
  assert.equal((await again.next("error")).reason,"ended");
  const stale=await connect();
  stale.send({t:"resume",key});
  await stale.next("error");
  assert.equal((await status("/server.json")).remotes,0);
});
