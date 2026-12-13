// Run with node --test tools/test-poker-voice.cjs. No browser or network required.
"use strict";
const assert=require("node:assert/strict"), {test}=require("node:test");
const fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const read=file=>fs.readFileSync(path.join(__dirname,"..",file),"utf8").replace(/\r\n/g,"\n");
const w={window:{}};
for(const f of ["data.js","voice.js"])vm.runInNewContext(read(f),w);
const deck=()=> "As Ah Ks Kh Qs Qh 2d 3s 4c 8h 9d".split(" ");
const cfg={start:100,sb:5,bb:10};
const make=()=>w.pkNewHand(null,["a","b","c"],cfg,deck());

test("sober cards, rules and audio replace verbs after ง and keep water and beverage nouns",()=>{
  assert.equal(w.wlS("ทุกคนในวงดื่ม",true),"ทุกคนในวงรับโทษ");
  assert.equal(w.wlS("เลือกเครื่องดื่มหรือน้ำดื่ม",true),"เลือกเครื่องดื่มหรือน้ำดื่ม");
  assert.equal(w.wlS("ดื่ม",false),"ดื่ม");
  const clean=phrase=>assert.doesNotMatch(phrase.replace(/พักดื่มน้ำเปล่า|เครื่องดื่ม|น้ำดื่ม/g,""),/ดื่ม|เหล้า|เมาจน|ยี่ห้อเบียร์|ชนแก้ว/);
  for(const [type,raw] of [...Object.entries(w.GEN).flatMap(([t,rows])=>rows.map(x=>[t,x])),...Object.values(w.PACKDATA).flat()]){
    if(!w.ALC[raw])clean(w.wlPartySpeech(type,raw,true));
  }
  for(const text of [...Object.values(w.STORY).flat(),...w.BOMB_CATS])if(!w.ALC[text])clean(text);
  for(const [i] of w.RANKS.entries()){
    const phrase=w.wlKingSpeech(i,true);
    clean(phrase);assert.ok(w.WL_AUDIO[phrase],phrase);
  }
  for(const [label,text] of w.DARE_WHEEL)if(!label.startsWith("ดื่ม"))clean(w.wlS(text,true));
});

test("Thai clips map to real, unique, loadable MP3 slots and versioned scripts",()=>{
  for(const file of ["data.js","voice.js"]){
    const sha=require("node:crypto").createHash("sha256").update(read(file)).digest("hex").slice(0,12);
    assert.ok(read("index.html").includes(file+"?v="+sha),file+" version");
  }
  const loaded=new Set();
  for(const chunk of Object.values(w.WL_CHUNKS).flat()){
    vm.runInNewContext(read("voice-"+chunk+".js"),w);
    loaded.add(chunk);
  }
  const slots=new Set();
  for(const [group,phrases] of Object.entries(w.wlPhraseGroups())){
    for(const text of phrases){
      const ref=w.WL_AUDIO[w.wlNorm(text)];
      assert.ok(ref&&loaded.has(ref[0])&&w.WL_CHUNKS[group].includes(ref[0]),group+" "+text);
      assert.ok(!slots.has(String(ref)),text);slots.add(String(ref));
      const url=w.window.WL_CLIPS[ref[0]][ref[1]];
      assert.match(url,/^data:audio\/mpeg;base64,/);
      const b=Buffer.from(url.split(",")[1],"base64");
      assert.ok(b.length>800&&(b.subarray(0,3).toString()==="ID3"||(b[0]===255&&(b[1]&224)===224)),text);
    }
  }
  assert.equal(slots.size,Object.keys(w.WL_AUDIO).length);
  assert.equal(slots.size,Object.values(w.window.WL_CLIPS).flat().length);
  const check=s=>assert.ok(w.WL_AUDIO[w.wlNorm(s)],s);
  const cards=new Set();
  for(const r of w.PK_R)for(const s of "shdc"){const key=w.wlCardName(r+s);check(key);cards.add(key);}
  assert.equal(cards.size,52);
  for(const amount of [0,1,4,11,14,21,50,100,101,250,1010,11011,999999,1000000,3000004])w.wlChipWords(amount).forEach(check);
  assert.equal(w.wlChipWords(1251).join(""),"หนึ่งพันสองร้อยห้าสิบเอ็ด");
  assert.equal(w.wlChipWords(14).join(""),"สิบสี่");
});

test("clock pauses, expires only once per hand, can skip and stops at last level",()=>{
  const c=w.pkClock(5,10,100);
  assert.equal(w.pkClockLeft(c,100),600000);
  w.pkClockChange(c,"pause",50100);assert.equal(w.pkClockLeft(c,990000),550000);
  w.pkClockChange(c,"resume",990000);
  assert.equal(w.pkBlind(w.pkClockNext(c,1539999)),5);
  assert.equal(w.pkBlind(c),5);
  let next=w.pkClockNext(c,1540000);
  assert.equal(w.pkBlind(next),10);
  assert.equal(w.pkBlind(c),5);
  w.pkClockChange(next,"next",1541000);
  next=w.pkClockNext(next,1541100); assert.equal(w.pkBlind(next),15);
  assert.equal(w.pkBlind(w.pkClockNext(w.pkClock(5,0,10),1e8)),5);
  for(let i=0;i<21;i++)next=w.pkClockNext(next,next.end+100);
  assert.equal(w.pkBlind(next),500);
  assert.equal(w.pkClockLeft(next,10),0);
});
test("winning rank, Thai callouts, wheel straight, tie breakers and royal flush",()=>{
  const sets=["2h 4c 7d 9h Js","2h 2c 7d 9h Js","2h 2c 7d 7h Js","2h 2c 2d 9h Js","Ah 2c 3d 4h 5s","2h 4h 7h 9h Jh","2h 2c 2d 9h 9s","2h 2c 2d 2s Js","9h Th Jh Qh Kh","Th Jh Qh Kh Ah"];
  sets.forEach((hand,i)=>{
    const sc=w.pkBest(hand.split(" "));
    assert.equal(sc[0],Math.min(i,8));
    if(i===4)assert.equal(sc[1],3);
    assert.deepEqual(Array.from(w.wlWinLine(sc)),[w.PK_MIC["hand"+i]]);
    assert.doesNotMatch(w.wlWinLine(sc)[0],/เอซ|แจ็ค|คิง|ควีน|โพแดง|โพดำ|ดอกจิก|ข้าวหลามตัด/);
    for(const variant of [0,1])for(const key of w.wlWinLine(sc,variant))assert.ok(w.WL_AUDIO[key],key);
    if(i===9)assert.match(w.wlWinLine(sc,0)[0],/รอยัลฟลัช/);
  });
  assert.ok(w.pkCmp(w.pkBest("Ah Ad 2d 5s Kh".split(" ")),w.pkBest("As Ac 2c 5h Qd".split(" ")))>0);
  assert.equal(w.pkBest(deck().slice(0,7))[0],2);
});
test("blinds, illegal actions, all-in, split, side pot, fold, cancellation and rebuy",()=>{
  const board="Th Jh Qh Kh Ah".split(" ");
  const p=w.pkNewHand(null,["a","b"],cfg,deck());
  assert.equal(p.bets.a,5);assert.equal(p.bets.b,10);assert.equal(p.toAct,"a");
  assert.equal(w.pkAct(p,"b","check"),false);
  assert.ok(w.pkAct(p,"a","allin"));assert.ok(w.pkAct(p,"b","call"));
  assert.equal(p.seq,2);assert.equal(w.pkResultInfo(p),null);
  w.pkSettle(p,board);assert.equal(p.stacks.a,100);assert.equal(p.stacks.b,100);
  assert.equal(w.pkResultInfo(p).ids.length,2);
  const side=make();
  side.total={a:30,b:80,c:80};side.stacks={a:0,b:0,c:0};
  side.hands={a:["As","Ah"],b:["Ks","Kh"],c:["Qs","Qh"]};
  w.pkSettle(side,"2d 3s 4c 8h 9d".split(" "));
  assert.equal(side.stacks.a,90);assert.equal(side.stacks.b,100);assert.equal(side.stacks.c,0);
  assert.equal(w.pkResultInfo(side).ids[0],"a");assert.equal(w.pkResultInfo(side).side,true);
  w.pkRebuy(side,"c",100);assert.equal(side.stacks.c,100);
  const cancel=make();w.pkCancel(cancel);assert.equal(w.pkResultInfo(cancel),null);
  assert.equal(Object.values(cancel.stacks).reduce((a,b)=>a+b),300);
  const fold=make();w.pkAct(fold,"a","fold");w.pkAct(fold,"b","fold");w.pkSettle(fold,board);
  assert.equal(w.pkResultInfo(fold),null);assert.equal(fold.res.show,false);assert.equal(fold.board.length,0);
  assert.ok(w.pkChipText(w.pkStartMix(1000,[5,10,25,100])).length>0);
});

test("dealer clock measures individual decisions, even on new streets and re-raises",()=>{
  let now=100;
  const ctx={Date:{now:()=>now}};
  vm.runInNewContext(read("data.js"),ctx);
  for(const ms of [14999,15000,15001]){
    const p=ctx.pkNewHand(null,["a","b"],cfg,deck());
    now+=ms;
    assert.ok(ctx.pkAct(p,"a","fold"));
    assert.equal(!!p.last.slow,ms>15000);
  }
  const p=ctx.pkNewHand(null,["a","b"],cfg,deck());
  now+=21000;assert.ok(ctx.pkAct(p,"a","call"));assert.ok(!p.last.slow);
  now+=200;assert.ok(ctx.pkAct(p,"b","check"));
  now+=24000;ctx.pkNextStreet(p,deck().slice(-5));
  now+=200;assert.ok(ctx.pkAct(p,"b","raise",25));assert.ok(!p.last.reraise);
  now+=250;assert.ok(ctx.pkAct(p,"a","raise",50));assert.ok(p.last.reraise);
  now+=250;assert.ok(ctx.pkAct(p,"b","raise",75));assert.ok(p.last.reraise);
  now+=300;assert.ok(ctx.pkAct(p,"a","fold"));assert.ok(!p.last.slow);
});

test("spoken actions are short, never announce ranks, and skip automatic and bot jokes",()=>{
  const h=read("index.html"),calls=[];
  const fx=[];
  const ctx={...w,mp:{me:"spectator",code:"1234"},pkJokes:true,mixer:{fxOn:true,fxVol:65},pkClip:null,pokerSources:new Set(),afterFx:(_,f)=>f(),sfx:k=>fx.push(k),clearSound(){},
    rnd:a=>a[0],tableSay:words=>calls.push(Array.from(words))};
  vm.runInNewContext(h.slice(h.indexOf("  function pokerClipActive("),h.indexOf("  function clearSound(")),ctx);
  vm.runInNewContext(h.slice(h.indexOf("  function mpPkSounds("),h.indexOf("\n  }",h.indexOf("  function mpPkSounds("))+4),ctx);
  const p={...make(),party:true,bots:{},bank:{},away:[],offline:[],ev:"โพแดง",seq:0};
  const out=()=>{calls.length=0;ctx.mpPkSounds(p,false);return calls.flat()};
  const mic=w.PK_MIC;
  assert.deepEqual(out(),[mic.extra]);
  assert.deepEqual(out(),[]);
  for(const [act,label] of [["raise","raise"],["raise","up"],["raise","up"],["check","check"],["fold","fold"],["call","call"],["allin","allin"]]){
    p.last={p:"a",a:act,slow:act!=="fold",reraise:label==="up"};p.seq++;
    const voice=out();assert.equal(voice.length,1);assert.ok([mic[label],...w.PK_TAKES[label]].includes(voice[0]));
  }
  for(const skip of ["timeout","forced","bot","away","offline","muted","none"]){
    p.last={p:"a",a:"fold",slow:true,timeout:skip==="timeout",forced:skip==="forced"};p.seq++;
    p.bots=skip==="bot"?{a:"bold"}:{};
    p.away=skip==="away"?["a"]:[];p.offline=skip==="offline"?["a"]:[];
    ctx.pkJokes=skip!=="muted";
    assert.equal(out().includes(mic.slow),skip==="none",skip);
    assert.deepEqual(out(),[]);
  }
  p.last=null;
  for(const [i,card] of ["As","Kh","5c","Jd","2s"].entries()){
    p.board.push(card);p.street=i<3?1:i-1;
    assert.deepEqual(out(),[[],[],[mic.flop],[mic.fourth],[mic.river]][i]);
  }
  const oldResult=ctx.pkResultInfo;ctx.pkResultInfo=()=>({score:[8,12],royal:true,ids:["a"]});
  fx.length=0;p.res={show:true,win:["a"]};assert.deepEqual(out(),[mic.show,mic.hand9]);
  assert.deepEqual(fx,["reveal"]);ctx.pkResultInfo=oldResult;p.res=null;
  p.h=2;p.board=[];p.street=0;assert.deepEqual(out(),[mic.start]);
  p.h=1;p.seat=Array.from("abcdefgh");assert.deepEqual(out(),[mic.full]);
  ctx.mp.pkSeen=null;ctx.pkJokes=false;assert.deepEqual(out(),[w.PK_TAKES.start[0]]);
  ctx.mp.pkSeen=null;ctx.pkJokes=true;calls.length=0;ctx.mpPkSounds(p,true);assert.deepEqual(calls,[]);
});
test("monitor narrates streets and categories without reading cards, kicker, or outs",()=>{
  const h=read("index.html"),calls=[];
  const ctx={...w,rnd:a=>a[0],mp:{},liveLast:null,liveVoice:true,laFun:true,clearSound(){},loadVoice(){},
    laSplash(){},laJoke:()=>({line:"unwanted"}),afterFx:(delay,f)=>f(),sfx:(...args)=>sounds.push(args),laName:(_,id)=>"seat"+id,liveSpeak:a=>calls.push(Array.from(a))};
  Object.assign(ctx,{pkClip:null,mixer:{fxOn:true,fxVol:65},pokerSources:new Set()});
  vm.runInNewContext(h.slice(h.indexOf("  function pokerClipActive("),h.indexOf("  function clearSound(")),ctx);
  vm.runInNewContext(h.slice(h.indexOf("  function liveAudio("),h.indexOf("\n  }",h.indexOf("  function liveAudio("))+4),ctx);
  const sounds=[],p={rev:0,board:[],history:[],h:1,level:1,seat:[0,1,2,3]};
  const play=action=>{p.action=action;p.rev++;ctx.liveAudio(p);return calls.pop()};
  play("begin");
  assert.deepEqual(sounds.splice(0),[["shuffle"],...Array.from({length:8},()=>["deal"])]);
  p.duel={};assert.deepEqual(play("duel"),[w.PK_MIC.allin]);
  p.board=["Th","Jh","Qh"];assert.deepEqual(play("board"),[w.PK_MIC.flop]);
  p.board.push("Kh");assert.deepEqual(play("board"),[w.PK_MIC.fourth]);
  p.board.push("Ah");p.showdown={rank:9,winners:[0],kicker:[12,9]};
  assert.deepEqual(play("river"),[w.PK_MIC.river,"seat0",w.PK_MIC.hand9]);
  assert.deepEqual(sounds,[["allin"],["flip"],["flip"],["reveal"]]);
  p.showdown.boardPlays=true;
  assert.deepEqual(play("judge"),[w.PK_MIC.show,w.PK_MIC.split]);
  p.showdown={rank:3,winners:[0]};play("judge");
  assert.deepEqual(sounds.slice(4),[["reveal"],["reveal"]]);
});

test("voice rotation, contextual call and human-only banter",()=>{
  for(const key of Object.keys(w.PK_TAKES)){
    const mem={};
    for(let i=0;i<5;i++){
      const prev=mem[key],line=w.pkLine(mem,key,a=>a[0]);
      if(key!=='enable')assert.notEqual(prev,line,key);assert.ok(w.WL_AUDIO[w.wlNorm(line)],line);
    }
  }
  const p=make();
  const who=p.toAct;
  p.stacks[who]=25;
  assert.ok(w.pkAct(p,who,'allin'));
  assert.ok(w.pkAct(p,p.toAct,'call'));
  assert.equal(p.last.callShove,true);
  const g=make();g.stacks[g.toAct]=3;
  assert.ok(w.pkAct(g,g.toAct,'call'));assert.ok(g.last.shoveCall);
  const k={raised:"a",paid:100,buy:{b:300}};
  const cue=(x,info)=>w.pkAside(x,k,true,100,info);
  const check={h:2,last:{a:"check",slow:true,p:"a"}};
  assert.equal(cue(check),"slowCheck");
  assert.equal(cue({...check,bots:{a:"bold"}}),"");
  assert.equal(cue({h:1,street:0,last:{a:"allin",p:"a"}}),"firstPush");
  assert.equal(cue({res:{win:["a"]},last:{a:"fold",p:"b"}}),"noShow");
  assert.equal(cue({res:{},open:true},{ids:["a","b"]}),"tiedShove");
  assert.equal(cue({res:{},upset:true},{ids:["a"]}),"comeback");
  assert.equal(w.pkAside({res:{},buy:{b:400},start:100},k,false,200),"thirdBuy");
  let hit=0;
  for(let h=1;h<=1000;h++){
    const mem={}; if(w.pkFunny(mem,"slowCheck",{h,seq:2},"1234")){hit++;assert.ok(!w.pkFunny(mem,"slowCheck",{h,seq:2},"1234"))}
  }
  assert.ok(hit>130&&hit<230,hit);
});

test("only the five card recordings are loaded and there is no winner music",async()=>{
  const h=read("index.html"),played=[],bus={},wfx={};
  const ac={currentTime:0,createBufferSource(){
    return {playbackRate:{},connect(node){assert.equal(node,bus)},start(){played.push(this.buffer)}};
  }};
  const ctx={ac,document:{hidden:false},mp:{quiet:false},mixer:{fxOn:true,fxVol:65},roomActive:()=>true,
    audioReady:()=>ac,fxBus:bus,decodeClip:async url=>url,WL_CLIPS:wfx,
    loadChunk:async name=>{vm.runInNewContext(read("voice-"+name+".js"),{window:{WL_CLIPS:wfx}});return true}};
  vm.runInNewContext(h.slice(h.indexOf("  var tableFxBank="),h.indexOf("  var tInt=null;")),ctx);
  ctx.warmTableFx();await ctx.tableFxReady;
  const files=wfx[ctx.tableFxBank],keys=["shuffle","deal","flip","fold","reveal"];
  assert.deepEqual(Object.keys(files),keys);
  assert.doesNotMatch(h,/sfx\(["\x27]win["\x27]|name===["\x27]win["\x27]/);
  for(const key of keys)ctx.sfx(key);
  for(let i=1;i<=5;i++)ctx.sfx("win",i,false);
  ctx.sfx("win",5,true);
  assert.deepEqual(played,keys.map(k=>files[k]));
  assert.equal(new Set(played).size,5);
  for(const url of played){
    const mp3=Buffer.from(url.split(",")[1],"base64");
    assert.equal(mp3.subarray(0,3).toString(),"ID3");assert.ok(mp3.length>3000);
  }
  ctx.mp.quiet=true;ctx.sfx("reveal");
  ctx.mp.quiet=false;ctx.mixer.fxOn=false;ctx.sfx("deal");
  ctx.mixer.fxOn=true;ctx.document.hidden=true;ctx.sfx("flip");
  assert.equal(played.length,5);
});
