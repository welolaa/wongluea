"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const {Monitor}=require("../server/monitor");
const setup={names:["บีม","บีบี","ริก"],hand:1,sb:5,bb:10,minutes:10,dealer:0};
function table(){
  const owner={id:"owner"};
  const m=new Monitor({owner,members:new Map()},()=>{});
  m.start(setup);m.publish();
  m.do=(op,d={})=>{
    const ok=m.command(owner,{cmd:"desk",op,rev:m.rev,...d});
    if(ok)m.publish();
    return ok;
  };
  m.noteMove=(id,a,to)=>m.do("note",{id,a,to});
  return m;
}

test("manual bets use street totals, accept partial logging, reset at flop and retain an undo point",()=>{
  const m=table();
  assert.deepEqual(m.floor().paid,[0,5,10]);
  assert.equal(m.floor().next,0);
  for(const v of [0,-1,1.5,"50",null,10,1000000000])assert.equal(m.noteMove(0,"raise",v),false);
  assert.equal(m.noteMove(7,"call",10),false);
  assert.equal(m.noteMove(0,"check"),false);
  assert.equal(m.do("layout",{order:[0,1,2],dealer:0,faces:[0,1,-1]}),false);
  assert.equal(m.noteMove(0,"raise",50),true);
  assert.equal(m.noteMove(1,"raise",150),true);
  assert.ok(m.floor().last.up);
  assert.equal(m.noteMove(2,"call",140),false);
  assert.equal(m.noteMove(2,"call",150),true);
  assert.equal(m.noteMove(0,"allin",90),true);
  assert.equal(m.noteMove(0,"raise",500),false);
  assert.equal(m.floor().high,150);
  assert.deepEqual(m.floor().paid,[90,150,150]);
  assert.ok(m.do("board",{cards:["As","Ks","Qs"]}));
  assert.equal(m.floor().high,0);assert.equal(m.floor().next,1);
  assert.ok(m.noteMove(1,"check"));
  assert.equal(m.do("board",{cards:[]}),false);
  assert.ok(m.do("eraseNote"));assert.equal(m.floor().last.street,0);
  assert.ok(m.do("spotClock",{id:2}));m.since-=16200;
  assert.ok(m.noteMove(2,"fold"));assert.equal(m.p.shot,null);
  assert.equal(m.floor().last.think,16);
  assert.equal(m.do("recordWin",{id:2}),false);
  assert.equal(m.do("duel",{entries:[{id:2,cards:["2d","3h"]},{id:1,cards:["4s","6c"]}]}),false);
  assert.equal(m.do("finish",{winners:[2],reason:"show"}),false);
  assert.ok(m.do("recordWin",{id:1,pot:390,bluff:true}));
  const r=m.p.history[0];
  assert.equal(r.bluff,true);assert.equal(r.notes.length,5);assert.equal(r.pot,390);
  assert.deepEqual(m.p.notes,[]);assert.equal(m.p.h,2);
  assert.ok(m.do("undo"));assert.equal(m.p.h,1);assert.equal(m.p.notes.length,5);
  assert.equal(m.p.history.length,0);
});

test("a paired device needs an explicit operator grant and cannot change settings or end the table",()=>{
  const ctx={window:{},WLPhone:{Monitor}};
  vm.runInNewContext(fs.readFileSync(require.resolve("../tabletop.js"),"utf8"),ctx);
  const t=ctx.window.MeowTable.create(setup,()=>{});t.begin();
  let view;
  const inspect=()=>{t.send({ready:()=>true,send:d=>{view=d.view}});return view};
  const cmd={op:"note",id:1,a:"raise",to:300,rev:t.table.rev};
  assert.equal(t.card(cmd),false);assert.equal(inspect().floor,undefined);
  t.operator=true;
  assert.ok(t.card(cmd));assert.equal(inspect().floor.high,300);
  assert.ok(!("history" in view));assert.ok(!("notes" in view));
  assert.equal(t.card(cmd),false);
  for(const op of ["pause","level","around","finish","save","undo","seats","layout","lobby"]){
    assert.equal(t.card({op,rev:t.table.rev}),false);
  }
  assert.equal(t.card({op:"recordShow",rev:t.table.rev}),false);
  assert.equal(t.card({op:"gag",index:11,rev:t.table.rev}),false);
  assert.ok(t.card({op:"silence",rev:t.table.rev}));
  t.operator=false;assert.equal(t.card({op:"recordWin",id:1,rev:t.table.rev}),false);
  t.close(false);
});

const h=fs.readFileSync(require.resolve("../index.html"),"utf8");
function fn(key){
  const start=h.indexOf("  function "+key+"(");
  assert.ok(start>0,key);
  return h.slice(start,h.indexOf("\n  }",start)+4);
}
function audio(){
  const calls=[],sounds=[];
  const p={h:1,seq:0,board:[],buy:{},folded:[],seat:[1,2],street:0,bank:{},names:setup.names};
  const ctx={mp:{me:1,st:{g:"poker",poker:p},room:{table:p}},document:{hidden:false},mixer:{voiceOn:true,voiceVol:90,fxOn:true,fxVol:65},
    window:{},talkUntil:0,ducked:false,pkClip:null,pkJokes:false,liveLast:null,liveVoice:true,laFun:true,
    pokerSources:new Set(),rnd:a=>a[0],navigator:{vibrate:()=>{}},beep:()=>sounds.push("beep"),
    clearSound(){},sfx:name=>sounds.push(name),afterFx:(_,f)=>f(),tableSay:a=>calls.push([...a]),
    liveSpeak:a=>calls.push([...a]),laName:(p,id)=>p.names[id],laJoke:()=>null,loadVoice(){},pkFxMark(){},clearTimeout, setTimeout,
    pkFxNames:["one","two"],pkBuffers:new Map(),pkSoundBus:{},audioReady:()=>true,
    ac:{createBufferSource:()=>({connect(){},disconnect(){},start(...a){sounds.push(a)},stop(){}})}};
  vm.runInNewContext(fs.readFileSync(require.resolve("../data.js"),"utf8"),ctx);
  vm.runInNewContext(fs.readFileSync(require.resolve("../voice.js"),"utf8"),ctx);
  ctx.AUD=ctx.WL_AUDIO;
  for(const f of ["deskNickname","pokerClipActive","pkActionBusy","pokerHeadline","pokerMoveSound","mpPkSounds","liveAudio","pkFxStop","pkFxPlay"])vm.runInNewContext(fn(f),ctx);
  ctx.deskCue=k=>ctx.pkLine({},k,ctx.rnd);
  return {ctx,p,calls,sounds};
}
test("online calls recorded nicknames and street totals, with one countdown beat per second",()=>{
  const {ctx,p,calls}=audio();
  Object.assign(p,{party:true,bots:{},away:[],offline:[],names:{1:"ฟิล์ม",2:"โต๊ง"},bets:{1:350},around:true});
  ctx.mpPkSounds(p,true);
  p.last={p:1,a:"raise"};p.seq++;ctx.mpPkSounds(p,false);
  assert.deepEqual(calls.pop(),["ฟิมล์",ctx.PK_MIC.raise,"สามร้อย","ห้าสิบ"]);
  const el={parentNode:{classList:{toggle(){}}}};
  ctx.$=()=>el;ctx.mp.room.sync=0;ctx.Date={now:()=>0};
  vm.runInNewContext(fn("pkCountdown"),ctx);
  Object.assign(p,{open:true,board:["Ad","Kd","7c","2h"]});
  for(const ms of [3199,2800,1888,1210,900,600,0]){p.remaining=ms;ctx.pkCountdown()}
  assert.deepEqual(calls,[["สาม"],["สอง"],["หนึ่ง"]]);
  ctx.mp.quiet=true;p.h++;p.remaining=3030;ctx.pkCountdown();assert.equal(calls.length,3);
});
test("online plays a full meme, advances turns silently, drops calls and raises without a stale queue",async()=>{
  const {ctx,p,calls,sounds}=audio();
  ctx.mpPkSounds(p,true);
  ctx.pkBuffers.set(0,Promise.resolve({duration:7.5}));
  ctx.pkFxPlay({id:2,index:0},true);await Promise.resolve();
  assert.deepEqual(sounds,[[]],"source started without a duration cap");
  const clip=ctx.pkClip;
  ctx.pkFxPlay({id:1,index:1},true);assert.equal(ctx.pkClip,clip);
  for(const a of ["call","raise","check","fold","allin"]){
    p.seq++;p.last={p:2,a};p.toAct=1;
    ctx.mpPkSounds(p,false);
    assert.equal(ctx.mp.pkSeen.seq,p.seq);
  }
  assert.deepEqual(calls,[]);assert.deepEqual(sounds,[[]]);
  clip.source.onended();
  ctx.mpPkSounds(p,false);assert.deepEqual(calls,[]);
  p.toAct=2;p.seq++;p.last={p:1,a:"raise"};ctx.mpPkSounds(p,false);
  assert.deepEqual(calls,[[ctx.PK_MIC.raise]]);
  ctx.pokerSources.add({});p.seq++;p.last={p:2,a:"call"};ctx.mpPkSounds(p,false);
  assert.equal(calls.length,1);
});
test("physical operator speaks seat, same online take and Thai amount only when idle",()=>{
  const {ctx,p,calls,sounds}=audio();
  Object.assign(p,{history:[],rev:1,action:"restored"});
  ctx.liveAudio(p);calls.length=0;
  const note=(a,to)=>{p.rev++;p.action="note";p.floor={last:{a,to,id:0}};ctx.liveAudio(p)};
  note("raise",350);
  assert.deepEqual(calls,[["บีม",ctx.PK_MIC.raise,"สามร้อย","ห้าสิบ"]]);
  ctx.pkClip={id:"desk"};note("call",350);note("raise",500);
  assert.equal(ctx.pkClip.headline,undefined);
  ctx.pkFxStop(true);ctx.liveAudio(p);assert.equal(calls.length,1);
  ctx.ducked=true;note("call",500);ctx.ducked=false;
  assert.deepEqual(sounds,["chips"]);
  note("call",500);assert.deepEqual(calls[1],["บีม",ctx.PK_MIC.call,"ห้าร้อย"]);
});
test("only the latest valid street can play after the meme, a stop cancels everything",()=>{
  const {ctx,p,calls}=audio();
  ctx.mpPkSounds(p,true);ctx.pkClip={id:"desk"};
  p.board=["As","Ks","Qs"];ctx.mpPkSounds(p,false);
  p.board.push("Js");ctx.mpPkSounds(p,false);
  assert.equal(calls.length,0);ctx.pkFxStop(true);assert.deepEqual(calls,[[ctx.PK_MIC.fourth]]);
  ctx.pkClip={id:"desk"};p.board.push("Ts");ctx.mpPkSounds(p,false);
  ctx.pkFxStop();assert.equal(calls.length,1);
});
