"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {Monitor}=require("../server/monitor.js");
const config={names:["ปิง","ฟ้า","จูน","นนท์"],sb:5,bb:10,hand:9,minutes:15,dealer:2};
function create(overrides={}){
  const owner={id:"a",ws:true},tv={id:"tv",ws:true},room={owner,members:new Map([[owner.id,owner],[tv.id,tv]])};
  const g=new Monitor(room,()=>{});
  assert.ok(g.start({...config,...overrides}));g.publish();
  g.act=(op,data={},user=owner)=>{
    const ok=g.command(user,{cmd:"desk",op,rev:g.rev,...data});
    if(ok)g.publish();
    return ok;
  };
  return g;
}
test("count a face-down physical river, cancel or confirm only once without peeking",t=>{
  const g=create();t.after(()=>g.stop());
  assert.equal(g.act("countRiver"),false);
  const four=["Ad","Kd","7c","2h"];
  assert.ok(g.act("board",{cards:four}));
  assert.ok(g.act("duel",{entries:[{id:0,cards:["Ks","Kh"]},{id:1,cards:["As","Ah"]}]}));
  assert.equal(g.act("countRiver",{},g.room.members.get("tv")),false);
  assert.ok(g.act("countRiver"));assert.equal(g.pending.cards,null);
  assert.equal(g.act("countRiver"),false);
  assert.ok(g.act("cancelRiver"));g.reveal();assert.ok(!g.p.turnOver);
  assert.ok(g.act("countRiver"));g.reveal();
  assert.ok(g.p.turnOver);assert.equal(g.p.showdown,null);assert.deepEqual(g.p.board,four);
  assert.equal(g.act("countRiver"),false);
  assert.equal(g.act("board",{cards:four.concat("Kh")}),false);
  assert.ok(g.act("board",{cards:four.concat("Kc")}));
  assert.equal(g.p.action,"river");assert.equal(g.pending,null);
  assert.deepEqual(g.p.showdown.winners,[0]);assert.equal(g.p.showdown.rank,7);
  assert.ok(g.act("save"));assert.equal(g.p.turnOver,false);
});
const win={winners:[2],reason:"show",rank:3,pot:400};
test("physical table starts without dealt cards, bets or digital chips, and validates the roster",()=>{
  const g=create(),p=g.view("tv");
  assert.equal(p.control,false);assert.ok(g.view("a").control);
  assert.deepEqual(p.board,[]);assert.equal(p.showdown,null);
  for(const key of ["hands","stacks","bets","deck","buy"])assert.ok(!(key in p));
  assert.deepEqual(g.positions(),{sbSeat:3,bbSeat:0,first:1,post:3});
  assert.equal(g.start({...config,names:["A","B"," a "]}),false);
  assert.equal(g.start({...config,bb:4}),false);
  assert.equal(g.start({...config,minutes:-1}),false);
  assert.equal(g.start({...config,dealer:6}),false);
  assert.equal(g.start({...config,names:Array(11).fill("x")}),false);
});
test("time is shared, shot timer freezes on pause and expired blinds change between hands only",()=>{
  const g=create({minutes:1});
  assert.ok(g.act("shot",{seconds:30}));g.since-=14000;
  assert.ok(g.act("pause"));const paused=g.view("tv");
  assert.ok(paused.shot-paused.elapsed<=16000);assert.equal(paused.elapsed,g.view("a").elapsed);
  assert.ok(g.act("resume"));g.since-=50000;
  assert.equal(g.view("tv").due,true);assert.equal(g.view("a").bb,10);
  assert.equal(g.act("finish",{winners:[2,2],reason:"show"}),false);
  assert.ok(g.act("finish",win));const p=g.view("a");
  assert.equal(p.bb,20);assert.equal(p.h,10);assert.equal(p.shot,null);
  assert.equal(p.dealer,3);assert.equal(p.wins[2],1);assert.equal(p.history[0].bb,10);
  assert.ok(g.act("undo"));assert.equal(g.view("a").bb,10);assert.equal(g.p.history.length,0);assert.equal(g.p.wins[2],0);
  assert.equal(g.act("undo"),false);
});
test("mobile remote needs permission, stale submissions do not advance, remote cannot appoint itself or close",()=>{
  const g=create(),tv=g.room.members.get("tv"),rev=g.rev;
  assert.equal(g.act("finish",win,tv),false);
  assert.equal(g.act("remote",{id:"tv"},tv),false);
  assert.ok(g.act("remote",{id:"tv"}));assert.ok(g.view("tv").control);
  assert.equal(g.act("lobby",{},tv),false);
  assert.equal(g.act("finish",{...win,rev},tv),false);
  assert.ok(g.act("finish",win,tv));
  assert.ok(g.act("remote",{id:null}));assert.equal(g.act("pause",{},tv),false);
  assert.ok(g.act("lobby"));assert.equal(g.active,false);
  g.reopen();assert.equal(g.view("tv").h,10);assert.equal(g.view("tv").control,false);
});
test("breaks begin on the next hand, heads-up dealer posts SB, split wins and skipped hands",()=>{
  const g=create({minutes:0});
  assert.equal(g.act("seats",{ids:[2]}),false);
  assert.ok(g.act("seats",{ids:[0,2]}));
  assert.equal(g.p.seat.length,4);
  assert.equal(g.act("finish",{reason:"fold",winners:[1,2]}),false);
  assert.ok(g.act("finish",{reason:"show",winners:[1,2],pot:250}));
  assert.deepEqual(g.p.wins,[0,1,1,0]);
  assert.equal(g.p.dealer,0);assert.deepEqual(g.positions(),{sbSeat:0,bbSeat:2,first:0,post:2});
  assert.equal(g.act("finish",{reason:"show",winners:[1]}),false);
  assert.equal(g.act("finish",{reason:"show",winners:[2],rank:10}),false);
  assert.equal(g.act("finish",{reason:"skip",winners:[],pot:500}),false);
  assert.equal(g.view("tv").left,null);
  assert.ok(g.act("level"));assert.ok(g.act("finish",{reason:"skip",winners:[]}));
  assert.equal(g.p.dealer,2);assert.equal(g.view("tv").bb,20);
  for(let i=0;i<105;i++)assert.ok(g.act("finish",win));
  assert.equal(g.p.history.length,100);assert.equal(g.p.count,107);assert.equal(g.p.wins[2],106);
  assert.ok(g.act("undo"));assert.equal(g.p.count,106);assert.equal(g.p.history.length,100);
});
test("reorder keeps player identities, next dealer, breaks and heads-up positions",()=>{
  const g=create(),order=[2,1,3,0];
  assert.equal(g.act("layout",{order:[1,1,2,3],dealer:1}),false);
  assert.equal(g.act("layout",{order:[0,3,1],dealer:1}),false);
  assert.ok(g.act("seats",{ids:[0,3]}));
  assert.ok(g.act("layout",{order,dealer:1}));
  assert.deepEqual(g.positions(),{sbSeat:3,bbSeat:0,first:2,post:3});
  assert.deepEqual(g.p.next,[3,0]);
  assert.ok(g.act("finish",win));
  assert.equal(g.p.dealer,3);assert.deepEqual(g.p.wins,[0,0,1,0]);
  assert.deepEqual(g.positions(),{sbSeat:3,bbSeat:0,first:3,post:0});
  assert.equal(g.act("layout",{order,dealer:1}),false);
  assert.ok(g.act("board",{cards:["Ks","Kh","Kc","5h","7s"]}));
  assert.equal(g.act("judge",{entries:[{id:1,cards:["As","Ac"]},{id:3,cards:["Ad","Ah"]}]}),false);
});
const board=["Ks","Kh","3s","6c","7d"];
const entries=[{id:0,cards:["Kc","Ad"]},{id:1,cards:["Kd","Jd"]}];
test("only a controller can publish exposed cards, no duplicates, incomplete or stale input",()=>{
  const g=create(),tv=g.room.members.get("tv");
  assert.equal(g.act("board",{cards:board},tv),false);
  assert.ok(g.act("remote",{id:"tv"}));
  for(const cards of [null,["Ks"],["As","Kh","T"],[4,3,2],["As","As","3c"],["As","Kh","2h","4c","5d","6d"]])
    assert.equal(g.act("board",{cards}),false);
  for(const n of [3,4,0,5]){
    assert.ok(g.act("board",{cards:board.slice(0,n)},tv));
    assert.deepEqual(g.view("a").board,board.slice(0,n));
    if(n<5)assert.equal(g.act("judge",{entries}),false);
  }
  assert.equal(g.act("judge",{entries,rev:g.rev-1}),false);
  for(const other of [null,[],entries.slice(1),[null,entries[1]],[entries[0],entries[0]],
    ...[["As"],["As","As"],["Ad","Td"],["Ks","9c"],["4s","1d"]].map(cards=>[entries[0],{id:1,cards}])])
    assert.equal(g.act("judge",{entries:other}),false);
  assert.equal(g.p.showdown,null);
});
test("server compares kickers, ignores supplied winners, saves and restores the exact hand",()=>{
  const g=create();
  assert.ok(g.act("board",{cards:board}));
  assert.ok(g.act("judge",{entries,winners:[2]}));
  const result=g.view("tv").showdown;
  assert.deepEqual(result.winners,[0]);assert.equal(result.rank,3);assert.deepEqual(result.kicker,[12,9]);
  assert.equal(result.rows[0].best.length,5);assert.ok(result.rows[0].best.includes("Ad"));
  assert.equal(g.act("board",{cards:[]}),false);assert.equal(g.act("finish",win),false);
  assert.equal(g.act("layout",{order:g.p.order,dealer:0}),false);
  assert.ok(g.act("reopen"));assert.equal(g.p.showdown,null);
  assert.equal(g.act("save"),false);assert.ok(g.act("judge",{entries}));
  assert.ok(g.act("save",{pot:400,winners:[1]}));
  assert.deepEqual(g.p.wins,[1,0,0,0]);assert.deepEqual(g.p.board,[]);assert.equal(g.p.showdown,null);
  assert.equal(g.p.history[0].pot,400);assert.deepEqual(g.p.history[0].showdown,result);
  assert.equal(g.act("save"),false);
  assert.ok(g.act("undo"));assert.deepEqual(g.p.board,board);assert.deepEqual(g.p.showdown,result);
  assert.deepEqual(g.p.wins,[0,0,0,0]);
});
test("royal board, wheel, tie across suits and a higher flush",()=>{
  const g=create();
  for(const [cards,a,b,rank,winners,plays] of [
    ["As Ks Qs Js Ts","2h 4d","9s 5s",9,[0,1],true],
    ["As 2d 3c 4d 9h","5c Qc","Ah Ac",4,[0],false],
    ["Ad Kh 5s 5h 8h","As Js","Ac Jd",2,[0,1],false],
    ["2s 4s 6s 8s Js","5s 9d","Kd As",5,[1],false]
  ]){
    assert.ok(g.act("board",{cards:cards.split(" ")}));
    assert.ok(g.act("judge",{entries:[a,b].map((s,id)=>({id,cards:s.split(" ")}))}));
    assert.equal(g.p.showdown.rank,rank);assert.deepEqual(g.p.showdown.winners,winners);
    assert.equal(g.p.showdown.boardPlays,plays);assert.equal(g.p.showdown.kicker,null);
    assert.ok(g.act("save"));
  }
});
const {odds,strength,code}=require("../server/odds.js");
const {pkBest,pkCmp,PK_R}=require("../data.js");
const exposed=[{id:0,cards:["As","Ah"]},{id:1,cards:["Kc","Kd"]}],turn=["6d","Th","2h","8c"];
test("fast odds scorer agrees with official hand evaluator including wheel and two sets",()=>{
  const deck=[...PK_R].flatMap(r=>[..."shdc"].map(s=>r+s));
  let seed=542;
  const cases=["As 2s 3s 4s 5s 6c Ah","As 2h 3s 4s 5s Qc Ah","2s 2c 2h 5h 5d 5s 9d","Ac As 2d 2h Kd Ks Td",
    "9c 9d 9s 9h As Qh 2d","Ah Kh Qh Jh Th 9h 2h","Qs 4s 6s Js Ks 2s 9s"].map(x=>x.split(" "));
  for(let n=0;n<6000;n++){
    for(let i=0;i<7;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const j=i+seed%(52-i);[deck[i],deck[j]]=[deck[j],deck[i]];
    }
    cases.push(deck.slice(0,7));
  }
  const scores=cases.map(cards=>({cards,score:pkBest(cards),fast:strength(cards.map(code))})).sort((a,b)=>a.fast-b.fast);
  for(let i=1;i<scores.length;i++){
    const a=scores[i-1],b=scores[i];
    assert.equal(Math.sign(pkCmp(a.score,b.score)),Math.sign(a.fast-b.fast),a.cards+" vs "+b.cards);
  }
});
test("preflop sampling is repeatable, flop and turn are exact and ties are separate",()=>{
  const pre=odds([],exposed);
  assert.ok(pre.sampled);assert.deepEqual(pre,odds([],exposed));
  assert.ok(pre.rows[0].wins/pre.total>.77&&pre.rows[0].wins/pre.total<.87);
  const flop=odds(turn.slice(0,3),exposed);
  assert.equal(flop.total,990);assert.equal(flop.sampled,false);
  assert.equal(flop.rows[0].wins+flop.rows[1].wins+flop.rows[0].ties,990);
  const last=odds(turn,exposed);
  assert.deepEqual(last.leaders,[0]);assert.equal(last.total,44);assert.equal(last.rows[1].wins,2);
  assert.deepEqual(last.rows[1].outs,["Ks","Kh"]);
  const chop=odds(["2s","3d","4c","5h"],[{id:0,cards:["6s","9c"]},{id:1,cards:["6h","9d"]}]);
  assert.ok(chop.rows.every(r=>r.ties===chop.total&&r.wins===0));
});
test("all-in reveal is private until countdown, rejects collisions, allows cancellation, tracks comeback and undo",()=>{
  const g=create(),tv=g.room.members.get("tv");
  assert.equal(g.act("duel",{entries:exposed},tv),false);
  assert.equal(g.act("duel",{entries:[exposed[0]]}),false);
  assert.ok(g.act("duel",{entries:exposed}));
  assert.equal(g.act("finish",win),false);
  assert.equal(g.act("board",{cards:["As","4c","9d"]}),false);
  assert.equal(g.act("board",{cards:turn.concat("Ks")}),false);
  assert.ok(g.act("board",{cards:turn}));
  assert.equal(g.act("duel",{entries:[exposed[0],{id:1,cards:["Th","Ac"]}]}),false);
  assert.equal(g.act("board",{cards:turn.concat("As")}),false);
  assert.ok(g.act("board",{cards:turn.concat("Ks")}));
  const p=g.view("tv");assert.ok(p.revealLeft>0);assert.deepEqual(p.board,turn);assert.equal(p.showdown,null);
  assert.equal(g.act("save"),false);assert.equal(g.act("pause"),false);
  assert.ok(g.act("cancelRiver"));g.reveal();assert.equal(g.p.showdown,null);
  assert.ok(g.act("board",{cards:turn.concat("Kh")}));
  const rev=g.rev;g.reveal();assert.equal(g.rev,rev+1);
  assert.equal(g.view("tv").revealLeft,0);assert.deepEqual(g.p.showdown.winners,[1]);
  assert.ok(g.act("reopen"));assert.deepEqual(g.p.board,turn);
  assert.ok(g.act("board",{cards:turn.concat("Ks")}));g.reveal();
  assert.ok(g.act("save"));assert.equal(g.p.duel,null);assert.equal(g.p.stats[1].comebacks,1);
  assert.ok(g.act("undo"));assert.equal(g.p.stats[1].comebacks,0);
  assert.ok(g.act("judge",{entries:[{id:0,cards:["4d","4s"]},{id:1,cards:["Qd","Qc"]}]}));
  assert.ok(g.act("save"));assert.equal(g.p.stats[1].comebacks,0);
});
test("streaks break on splits or skipped hands, survive history rotation, and no timer survives lobby",()=>{
  const g=create();
  for(let i=0;i<4;i++)assert.ok(g.act("finish",win));
  assert.ok(g.act("finish",{reason:"show",winners:[1,2]}));
  assert.deepEqual(g.p.stats[2],{solo:4,shared:1,run:0,best:4,comebacks:0});
  for(let i=0;i<100;i++)assert.ok(g.act("finish",{reason:"skip",winners:[]}));
  assert.equal(g.p.stats[2].best,4);
  assert.ok(g.act("duel",{entries:exposed}));assert.ok(g.act("withdraw"));
  assert.ok(g.act("board",{cards:turn}));assert.ok(g.act("duel",{entries:exposed}));
  assert.ok(g.act("board",{cards:turn.concat("Ks")}));assert.ok(g.act("lobby"));
  assert.equal(g.pending,null);g.reopen();assert.deepEqual(g.p.board,turn);
});

test("physical table sound follows the owner, not a remote controller",()=>{
 const g=create();assert.ok(g.view('tv').around);
 assert.ok(g.act("remote",{id:"tv"}));assert.ok(!g.act("around",{value:false},g.room.members.get("tv")));
 assert.ok(g.act("around",{value:false}));assert.equal(g.view("tv").around,false);
});
