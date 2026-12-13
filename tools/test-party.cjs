"use strict";
const assert=require("node:assert/strict");
const {test}=require("node:test");
const {once}=require("node:events");
const {createRequire}=require("node:module");
const WS=createRequire(require.resolve("../server/package.json"))("ws");
const server=require("../server/server.js");
const {Table,equity}=require("../server/poker.js");

function table(t,config={},count=2){
  const members=new Map();
  for(let i=0;i<count;i++){
    const id="p"+i;
    members.set(id,{id,ws:true,pres:{nm:id}});
  }
  const game=new Table({members,owner:members.get("p0")},config,()=>{});
  t.after(()=>game.stop());
  assert.ok(game.start());
  return game;
}

test("private views, folded cards, all-in runout and chip conservation",t=>{
  const g=table(t,{},3),p=g.p;
  assert.deepEqual(g.view("spectator").hands,{});
  for(const id of p.seat)assert.deepEqual(Object.keys(g.view(id).hands),[id]);
  assert.equal(g.move("p1","call"),false);
  assert.ok(g.move("p0","fold"));
  assert.ok(g.move("p1","allin"));
  assert.deepEqual(Object.keys(g.view("p2").hands),["p2"]);
  assert.ok(g.move("p2","allin"));
  assert.equal(p.open,true);
  assert.equal(g.command(g.room.owner,{cmd:"deal",rev:g.rev}),false);
  for(let i=0;i<=5;i++){
    const view=g.view("spectator");
    assert.deepEqual(Object.keys(view.hands),["p1","p2"]);
    assert.equal(view.board.length,i);
    assert.ok(Math.abs(Object.values(view.odds).reduce((a,b)=>a+b)-100)<.11);
    g.tick();
  }
  assert.ok(p.res.show);
  assert.equal(g.stats.p0.folds,1);
  assert.equal(Object.values(p.stacks).reduce((a,b)=>a+b),3000);
  assert.equal(g.history[0].moves.length,3);
  assert.ok(!JSON.stringify(g.history).includes(p.hands.p0[0]));
  assert.deepEqual(equity({a:["2s","2d"],b:["3s","3d"]},["Ts","Js","Qs","Ks","As"]),{a:50,b:50});
});

test("bank once per hand, timeout checks or folds, disabled clock and reconnect",t=>{
  const g=table(t,{seconds:15}),a=g.room.owner;
  const before=g.deadline;
  assert.ok(g.command(a,{cmd:"bank",rev:0}));
  assert.equal(g.command(a,{cmd:"bank",rev:0}),false);
  assert.ok(g.deadline>=before+14990);
  assert.ok(g.move(a.id,"call"));g.tick();
  assert.equal(g.p.last.a,"check");assert.ok(g.p.last.timeout);
  g.tick();assert.equal(g.p.board.length,3);
  const f=table(t,{seconds:30,auto:true});f.tick();
  assert.equal(f.p.last.a,"fold");assert.ok(f.p.last.timeout);
  assert.ok(f.deadline>Date.now()+10000);
  assert.deepEqual(Object.keys(f.view("p0").hands),["p0"]);
  f.tick();assert.equal(f.p.h,2);
  const h=table(t,{seconds:0});
  assert.equal(h.deadline,0);
  h.connection("p0",false);assert.ok(h.deadline);
  h.connection("p0",true);assert.equal(h.deadline,0);
});

test("a move may race the clock but may not outlive its betting decision",t=>{
  const g=table(t),a=g.room.owner,b=g.room.members.get("p1");
  g.publish();
  const rev=g.rev;
  assert.ok(g.command(a,{cmd:"clock",op:"pause",rev}));g.publish();
  assert.ok(g.command(a,{cmd:"bank",rev:g.rev}));g.publish();
  assert.ok(g.command(a,{cmd:"move",action:"call",rev}));g.publish();
  assert.equal(g.command(b,{cmd:"move",action:"raise",to:35,rev}),false);
  assert.ok(g.command(b,{cmd:"move",action:"raise",to:35,rev:g.rev}));g.publish();
  assert.equal(g.p.toAct,a.id);
  assert.equal(g.command(a,{cmd:"move",action:"call",rev}),false);
  assert.ok(g.command(a,{cmd:"move",action:"call",rev:g.rev}));
});

test("solo table runs bots until showdown and keeps the same chips when resumed",t=>{
  const g=table(t,{seconds:0,bots:5,style:"mixed"},1);
  assert.deepEqual(new Set(Object.values(g.bots)),new Set(["tight","bold","bluff"]));
  assert.equal(g.p.seat.length,6);
  for(let i=0;i<120&&!g.p.res;i++){
    if(g.p.toAct==="p0")assert.ok(g.move("p0","call"));else g.tick();
  }
  assert.ok(g.p.res);assert.equal(g.history.length,1);
  assert.equal(Object.values(g.p.stacks).reduce((a,b)=>a+b),6000);
  for(const id of g.p.seat)if(!g.p.stacks[id]){
    assert.ok(g.command(g.room.owner,{cmd:"rebuy",rev:g.rev,id}));
    assert.equal(g.stats[id].buys,1);
  }
  assert.ok(g.command(g.room.owner,{cmd:"lobby",rev:g.rev}));
  assert.ok(g.start());assert.equal(g.p.h,2);
  assert.equal(g.history.length,1);
});

test("real sockets, resume, privacy, GIF and sound stop, host handover", {timeout:12000},async t=>{
  const sockets=[];
  server.listen(0,"127.0.0.1");await once(server,"listening");
  const base="http://127.0.0.1:"+server.address().port;
  t.after(async()=>{
    for(const ws of sockets)if(ws.readyState===WS.OPEN){ws.send(JSON.stringify({t:"leave"}));ws.close();}
    await new Promise(resolve=>server.close(resolve));
  });
  async function enter(name,host,resume){
    const ws=new WS(base.replace("http","ws")+"/ws");sockets.push(ws);
    const q=[];let wake;
    ws.on("message",data=>{q.push(JSON.parse(data));if(wake)wake()});
    const send=o=>ws.send(JSON.stringify(o));
    async function wait(type,ok=()=>true){
      for(;;){
        while(q.length){const m=q.shift();if(m.t===type&&ok(m))return m;}
        await new Promise(r=>{wake=r});
      }
    }
    await once(ws,"open");send({t:"join",name,host,resume,code:"5293",party:1,reconnect:true});
    return {ws,send,wait,...await wait("joined")};
  }
  const a=await enter("A",true),b=await enter("B",false);
  a.send({t:"table",cmd:"start",seconds:0,around:true});
  const view=m=>!!m.table;
  const first=await a.wait("all",view),second=await b.wait("all",view);
  assert.deepEqual(Object.keys(first.table.hands),[a.id]);
  assert.deepEqual(Object.keys(second.table.hands),[b.id]);
  assert.equal(first.pres[a.id].st.g,"lobby");
  assert.equal(first.pres[a.id].st.poker,undefined);
  assert.ok(!JSON.stringify(first).includes(b.resume));
  assert.equal((await (await fetch(base+"/rooms.json")).json()).rooms[0].playing,true);
  b.send({t:"table",cmd:"cancel",rev:second.table.rev});
  assert.equal((await b.wait("tableError")).code,"stale");
  b.send({t:"reaction",index:4,target:"not-a-seat"});
  b.send({t:"reaction",index:4,target:a.id,id:a.id});
  for(const peer of [a,b])assert.deepEqual(await peer.wait("reaction"),{t:"reaction",id:b.id,index:4,target:a.id});
  a.send({t:"reaction",index:15});
  a.send({t:"reaction",index:2,id:b.id});a.send({t:"reaction",index:1});
  assert.deepEqual(await b.wait("reaction"),{t:"reaction",index:2,id:a.id});
  a.send({t:"sound",index:12});a.send({t:"sound",index:11});a.send({t:"sound",index:-1});
  assert.deepEqual(await b.wait("sound"),{t:"sound",index:11,id:a.id});
  assert.deepEqual(await b.wait("sound"),{t:"sound",index:-1,id:a.id});
  a.ws.close(1001);await b.wait("all",m=>m.table.offline.includes(a.id));
  const back=await enter("A",true,a.resume);
  assert.equal(back.id,a.id);
  assert.deepEqual((await back.wait("all",view)).table.hands,first.table.hands);
  back.send({t:"leave"});
  const promoted=await b.wait("all",m=>m.pres[b.id].r==="host");
  assert.deepEqual(Object.keys(promoted.table.hands),[b.id]);
  assert.equal(promoted.table.around,true);
  b.send({t:"table",cmd:"around",value:false,rev:promoted.table.rev});
  const local=await b.wait("all",m=>m.table.around===false);
  b.send({t:"table",cmd:"cancel",rev:local.table.rev});
  const end=await b.wait("all",m=>m.table.res);
  assert.ok(end.table.res.cancel);
  b.send({t:"table",cmd:"away",value:true,rev:end.table.rev});
  const paused=await b.wait("all",m=>m.table.away.includes(b.id));
  b.send({t:"table",cmd:"lobby",rev:paused.table.rev});
  const lobby=await b.wait("all",m=>!!m.saved);
  assert.deepEqual(lobby.away,[b.id]);
  b.send({t:"table",cmd:"away",value:false});
  assert.deepEqual((await b.wait("all",m=>!!m.saved)).away,[]);
});
