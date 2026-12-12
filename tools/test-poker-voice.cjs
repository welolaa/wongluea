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
