"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {Night,standings}=require("../server/night");
const {WL_NIGHT}=require("../data");
const ids=["a","b","c","d"],all=ids.concat("tv");
function room(){
  const members=new Map(all.map(id=>[id,{ws:true,id,pres:{nm:id}}]));
  return {members,owner:members.get("a")};
}
function setup(game,r=room(),players=ids){
  const g=new Night(r,()=>{});
  assert.ok(g.start({game,players}));g.publish();
  g.act=(id,value,op="send",seq=g.seq)=>{
    const ok=g.command(r.members.get(id),{cmd:"nightAct",seq,op,value});
    if(ok)g.publish();return ok;
  };
  g.fill=fn=>{for(const id of g.expected.slice())assert.ok(g.act(id,fn(id)),g.key+" "+id)};
  g.skip=()=>assert.ok(g.act("a",null,"skip"));
  return g;
}
test("catalog, participant checks and public screen access for every game",()=>{
  assert.equal(WL_NIGHT.length,11);
  for(const item of WL_NIGHT){
    const r=room(),g=new Night(r,()=>{});
    for(const players of [[],["a","a","a","a"],["a","b","c","missing"]])assert.equal(g.start({game:item.id,players}),false);
    const h=setup(item.id,r);
    assert.equal(h.view("tv").playing,false);assert.deepEqual(h.view("tv").mine,{can:false,sent:false});
    assert.equal(h.act("tv","secret"),false);assert.equal(h.act("b",null,"lobby"),false);
    assert.equal(h.act("a",null,"lobby",0),false);assert.ok(h.act("a",null,"lobby"));assert.equal(h.active,false);
  }
});
test("alibi deals all 30 illustrated sites without repeats, including 12-player rooms",()=>{
  const {WL_PLACES}=require("../data"),{roles}=require("../server/alibi");
  const fs=require("node:fs"),path=require("node:path");
  const r=room(),players=Array.from({length:12},(_,i)=>"p"+i);
  for(const id of players)r.members.set(id,{id,ws:true,pres:{nm:id}});
  const seen=new Set();
  assert.equal(new Set(WL_PLACES).size,30);
  for(let n=0;n<30;n++){
    const g=setup("alibi",r,players),hidden=g.view("tv");
    assert.ok(!seen.has(g.site));seen.add(g.site);
    const img=fs.readFileSync(path.join(__dirname,"../places",g.site+".webp"));
    assert.equal(img.toString("ascii",8,12),"WEBP");
    assert.equal(new Set(roles[g.site]).size,11);
    const privateRoles=players.map(i=>g.view(i).mine);
    assert.equal(privateRoles.filter(m=>m.agent).length,1);
    assert.equal(new Set(privateRoles.filter(m=>m.place===g.site).map(m=>m.role)).size,11);
    assert.deepEqual(g.view(g.agent).mine,{can:true,sent:false,agent:true});
    assert.deepEqual(hidden.mine,{can:false,sent:false});
    for(const k of ["place","agent","roles","guess"])assert.equal(hidden.p[k],undefined);
    for(const id of players)assert.deepEqual(g.view(id).p,hidden.p);
    g.stop();
  }
});
test("alibi rejects stale actions and guesses by bystanders, resolves a single guess and redeals",()=>{
  const g=setup("alibi"),agent=g.agent,site=g.site,local=ids.find(i=>i!==agent);
  const seq=g.seq;
  assert.ok(!g.act(agent,site,"locate"));
  assert.ok(!g.act("tv","ready"));
  assert.ok(!g.act("a","ready","send",seq+1));
  g.fill(()=>"ready");assert.equal(g.key,"trail");
  assert.ok(!g.act(agent,site,"locate",seq));
  assert.ok(!g.act("tv",site,"locate"));assert.ok(!g.act(local,site,"locate"));
  for(const bad of [null,false,-1,"1",1.5,30])assert.ok(!g.act(agent,bad,"locate"));
  const asker=g.pub.order[0],deadline=g.deadline;
  assert.ok(!g.act(ids.find(i=>i!=="a"&&i!==asker),0,"passMic"));
  assert.ok(g.act(asker,0,"passMic"));assert.equal(g.deadline,deadline);
  assert.ok(!g.act(asker,0,"passMic"));
  g.skip();assert.equal(g.key,"twist");assert.ok(g.pub.twist);
  assert.ok(g.act(agent,site,"locate"));assert.deepEqual(g.result.winners,[agent]);
  assert.equal(g.view("tv").p.place,site);
  assert.ok(!g.act(agent,site,"locate"));
  assert.equal(g.room.members.get(agent).points.score,3);
  assert.ok(g.act("a",null,"again"));assert.notEqual(g.site,site);
  assert.equal(g.view("tv").p.place,undefined);
  g.skip();assert.ok(g.act(g.agent,(g.site+1)%30,"locate"));
  assert.deepEqual(g.result.winners,ids.filter(i=>i!==g.agent));
  g.stop();
});
test("alibi vote stays private, ties let the spy escape, expired guesses never score",()=>{
  const r=room(),g=setup("alibi",r),other=ids.find(i=>i!==g.agent);
  assert.equal(new Night(r,()=>{}).start({game:"alibi",minutes:100,players:ids}),false);
  g.skip();g.skip();g.deadline=Date.now()-1;
  assert.ok(g.act(g.agent,g.site,"locate"));assert.equal(g.key,"vote");
  assert.ok(!g.act(g.agent,g.site,"locate"));
  assert.ok(!g.act(other,other));assert.ok(g.act(other,g.agent));assert.equal(g.view("tv").p.tally,undefined);
  for(const id of ids.filter(i=>i!==other))assert.ok(g.act(id,id===g.agent?other:g.agent));
  assert.equal(g.cue,"caught");assert.equal(g.pub.tally[g.agent],3);
  assert.ok(g.act("a",null,"again"));g.skip();g.skip();g.skip();
  g.fill(id=>ids[(ids.indexOf(id)+1)%ids.length]);assert.equal(g.cue,"escaped");
  g.stop();
});
test("private questions, concurrent answers, failed accusation, cumulative scores survive game change",()=>{
  const r=room(),g=setup("fib",r),seq=g.seq;
  const victim=ids.find(id=>id!==g.odd);
  assert.notEqual(g.view(g.odd).mine.question,g.view(victim).mine.question);
  assert.ok(g.act("a","secret"));
  assert.ok(!JSON.stringify(g.view("tv")).includes("secret"));
  assert.equal(g.act("a","overwrite"),false);
  for(const id of ids.slice(1))assert.ok(g.act(id,"<ok>", "send",seq));
  assert.equal(g.key,"talk");assert.equal(g.act("a","b","send",seq),false);g.skip();
  g.fill(id=>id===victim?g.odd:victim);
  assert.deepEqual(g.result.winners,[g.odd]);assert.equal(r.members.get(victim).points.goat,1);
  assert.equal(r.members.get(g.odd).points.sneak,1);const total=standings(r).reduce((n,m)=>n+m.score,0);
  g.act("a",null,"lobby");const p=setup("pact",r);
  p.fill(id=>id==="a"?1:id==="b"?0:1);
  assert.deepEqual(p.result.winners,["a"]);assert.equal(standings(r).reduce((n,m)=>n+m.score,0),total+6);
  assert.equal(r.members.get("a").points.betray,1);
  assert.ok(p.act("a",null,"again"));assert.deepEqual(p.pub.pair,["b","c"]);p.stop();
});
test("bomb hides fuse, validates passing and keeps original deadline",()=>{
  const g=setup("fuse"),holder=g.pub.turn,other=ids.find(x=>x!==holder),end=g.boom;
  assert.equal(g.view(holder).remaining,null);
  assert.equal(g.act(other,{text:"x",target:holder}),false);
  assert.equal(g.act(holder,{text:"x",target:holder}),false);
  assert.ok(g.act(holder,{text:"test",target:other}));
  assert.equal(g.act(other,{text:"Test !",target:holder}),false);
  assert.equal(g.boom,end);g.advance();assert.equal(g.result.winners.includes(other),false);
});
test("telephone art is bounded, goes only to next player, then publishes and votes",()=>{
  const g=setup("ink");g.fill(i=>"from-"+i);assert.equal(g.view("b").mine.previous.value,"from-a");
  assert.equal(g.view("tv").mine.previous,undefined);
  for(const bad of ["<img>","123","0"+"ffff".repeat(2000),["10000"]])assert.equal(g.act("a",bad),false);
  for(let j=1;j<=4;j++)g.fill(i=>j%2?"0faff.20000ffff":"by-"+i);
  assert.equal(g.key,"gallery");assert.equal(g.view("tv").p.pages[0].length,5);
  for(let i=0;i<4;i++)g.skip();
  assert.equal(g.act("a","a"),false);g.fill(id=>id==="a"?"b":"a");assert.deepEqual(g.result.winners,["a"]);
});
test("village private investigation, save, vote and both victory paths",()=>{
  const g=setup("village"),bad=g.traitor;
  assert.equal(g.view("tv").mine.role,undefined);assert.equal(g.view(bad).progress,null);
  g.fill(id=>id===g.detective?bad:g.detective);
  assert.equal(g.alive.length,4);assert.match(g.view(g.detective).mine.investigation,/คนทรยศ/);
  assert.equal(g.view(g.doctor).mine.investigation,undefined);g.skip();
  g.fill(i=>i===bad?g.detective:bad);assert.equal(g.result.winners.length,3);
  const h=setup("village");h.fill(id=>id===h.traitor?h.detective:id===h.doctor?h.doctor:h.traitor);
  h.skip();h.fill(id=>id===h.doctor?h.traitor:h.doctor);assert.deepEqual(h.result.winners,[h.traitor]);
});
test("court reserves jury votes for jurors and supports ties",()=>{
  for(const players of [ids,ids.slice(0,3)]){
    const g=setup("court",room(),players);
    for(let i=0;i<3;i++)g.fill(()=>"พูดแล้ว");
    if(players.length>3)assert.equal(g.act(g.pub.roles[0],"yes"),false);
    g.fill(()=>"no");assert.equal(g.cue,"win");assert.equal(g.result.winners.length,2);
  }
});
test("typing waits for start, only first correct submission counts",()=>{
  const g=setup("keys");assert.equal(g.act("a",g.sentence),false);g.advance();
  assert.equal(g.act("b","x"),false);assert.ok(g.act("b",g.sentence.replaceAll(" ","")));
  assert.equal(g.act("c",g.sentence),false);assert.deepEqual(g.result.winners,["b"]);
});
test("auction keeps bids private, charges once and scores after five lots",()=>{
  const g=setup("box");g.boxes[0]=["curse",-400];assert.equal(g.act("a",1001),false);assert.equal(g.act("b",-1),false);
  assert.ok(g.act("a",980));assert.equal(JSON.stringify(g.view("b")).includes("980"),false);
  for(const id of ids.slice(1))assert.ok(g.act(id,10));
  assert.equal(g.pub.cash.a,0);g.skip();assert.equal(g.act("a",1),false);
  for(let i=0;i<4;i++){g.fill(()=>0);g.skip()}
  assert.equal(g.key,"end");assert.deepEqual(g.result.winners,ids.slice(1));
});
test("unique removes punctuation, spaces and case, repeats if all match",()=>{
  const g=setup("unique");g.fill(()=>"ABC");assert.equal(g.cue,"again");g.skip();
  g.fill(id=>({a:" A B C ",b:"abc!",c:"aBc",d:"z"})[id]);assert.deepEqual(g.result.winners,["d"]);
});
test("bluff hand privacy, lying, truthful challenges, last card and pile",()=>{
  const g=setup("bluff"),id=g.pub.turn,hand=g.hands[id],card=hand[0];
  assert.equal(g.view("tv").mine.cards,undefined);assert.ok(!JSON.stringify(g.view("tv")).includes('"'+card+'"'));
  assert.equal(g.act(id,{cards:[card,card],rank:"A"}),false);
  assert.ok(g.act(id,{cards:[card],rank:card[0]==="A"?"K":"A"}));const next=g.pub.turn;
  assert.equal(g.view(next).p.check,null);assert.ok(g.act(next,"call"));assert.ok(g.pub.check.lied);assert.equal(g.hands[id].length,13);
  g.skip();const real=g.hands[next][0];assert.ok(g.act(next,{cards:[real],rank:real[0]}));assert.ok(g.act(g.pub.turn,"call"));
  assert.equal(g.pub.check.lied,false);g.skip();
  assert.equal(Object.values(g.hands).flat().length,52);
  g.hands[next]=["Tc"];g.act(next,{cards:["Tc"],rank:"T"});g.act(g.pub.turn,"trust");assert.deepEqual(g.result.winners,[next]);
});

test("private WebSocket game survives reconnect and preserves scores in the lobby",{timeout:9000},async t=>{
  const {once,on}=require("node:events");
  const WS=require("node:module").createRequire(require.resolve("../server/package.json"))("ws");
  const server=require("../server/server.js"),sockets=[];
  t.after(async()=>{
    for(const s of sockets)if(s.readyState===1){s.send(JSON.stringify({t:"leave"}));s.close()}
    await new Promise(resolve=>server.close(resolve));
  });
  server.listen(0,"127.0.0.1");await once(server,"listening");
  async function connect(name,options={}){
    const s=new WS("ws://127.0.0.1:"+server.address().port+"/ws");
    sockets.push(s);
    const messages=on(s,"message");
    const next=async predicate=>{
      for(;;){
        const msg=JSON.parse((await messages.next()).value[0]);
        if(predicate(msg))return msg;
      }
    };
    await once(s,"open");
    const send=d=>s.send(JSON.stringify({t:"table",...d}));
    send({t:"join",code:"0123",name,party:1,night:1,listed:true,reconnect:true,...options});
    const reply=await next(()=>true);
    assert.equal(reply.t,"joined");
    return {s,next,send,...reply};
  }
  const tv=await connect("จอ",{host:true}),x=await connect("หนึ่ง"),y=await connect("สอง");
  const legacy=await connect("แท็บเก่า",{night:0});
  const start={cmd:"nightStart",game:"pact",players:[x.id,y.id]};
  tv.send(start);
  assert.equal((await tv.next(m=>m.t==="tableError")).code,"nightVersion");
  legacy.send({t:"leave"});
  await tv.next(m=>m.pres&&!m.pres[legacy.id]);
  tv.send(start);
  const {table}=await tv.next(m=>m.table?.key==="deal");
  assert.equal(table.playing,false);
  const move={cmd:"nightAct",op:"send",seq:table.seq,value:0};
  x.send(move);
  const partial=await tv.next(m=>m.table?.progress?.[0]===1);
  assert.equal(partial.table.p.picks,undefined);
  x.s.terminate();
  await tv.next(m=>m.table?.offline.includes(x.id));
  const back=await connect("หนึ่ง",{resume:x.resume});
  assert.equal(back.id,x.id);
  assert.equal((await back.next(m=>m.table)).table.mine.sent,true);
  back.send({...move,value:1});
  assert.equal((await back.next(m=>m.t==="tableError")).code,"nightMove");
  y.send(move);
  const end=await tv.next(m=>m.table?.key==="end");
  assert.deepEqual(end.table.result.winners,[x.id,y.id]);
  tv.send({cmd:"nightAct",op:"lobby",seq:end.table.seq});
  const lobby=await tv.next(m=>m.nightScores);
  assert.deepEqual(lobby.nightScores.map(p=>p.score),[2,2]);
  tv.send({...start,game:"fuse"});
  const after=await tv.next(m=>m.table?.game==="fuse");
  assert.deepEqual(after.table.score,lobby.nightScores);
  tv.send({cmd:"nightAct",op:"lobby",seq:after.table.seq});
  await tv.next(m=>m.nightScores);
});
