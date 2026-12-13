"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Table}=require("../server/poker.js");
const {pkHint,pkBest,pkName}=require("../data.js");
function start(t,count=2,cfg={}){
  const members=new Map();
  for(let i=0;i<count;i++){
    const id="p"+i;members.set(id,{id,ws:true,pres:{nm:id}});
  }
  const g=new Table({owner:members.get("p0"),members},cfg,()=>{});
  t.after(()=>g.stop());
  assert.ok(g.start());g.publish();
  g.ask=(id,cmd,args={})=>{
    const ok=g.command(members.get(id),{cmd,h:g.p.h,rev:g.rev,...args});
    if(ok)g.publish();
    return ok;
  };
  return g;
}

test("online heads-up outs use exposed cards only, count down, and highlight a river reversal",t=>{
  const g=start(t,4,{start:1000,sb:5}),p=g.p;
  g.board=["Ad","Kd","7c","2h","Kc"];
  p.hands={p0:["Ks","Kh"],p1:["4c","4d"],p2:["3s","6h"],p3:["As","Ah"]};
  const act=(i,action,to)=>assert.ok(g.ask("p"+i,"move",{action,to}));
  act(3,"raise",50);act(0,"call");act(1,"fold");act(2,"call");
  g.tick();act(2,"check");act(3,"raise",100);act(0,"raise",300);act(2,"fold");act(3,"call");
  g.tick();act(3,"allin");
  assert.equal(g.view("p1").chase,undefined);assert.equal(g.view("p1").hands.p0,undefined);
  act(0,"call");
  const turn=g.view("p1");
  assert.ok(turn.remaining>3200);assert.equal(turn.odds.p0,2.3);
  assert.deepEqual(turn.chase,{id:"p0",outs:["Kc"]});
  assert.equal(turn.hands.p2,undefined);
  g.board[4]="5c";g.advance();
  assert.deepEqual(g.view("p1").chase,turn.chase);
  g.board[4]="Kc";g.tick();g.tick();
  assert.ok(p.upset);assert.equal(p.res.pay.p0,2055);assert.equal(p.chase,undefined);
});
test("private strength, real draws, wheel and exactly five highlighted cards",()=>{
  assert.match(pkHint(["As","Ac"],[]),/แพร์ A/);
  assert.match(pkHint(["As","2s"],["3s","4s","Qd"]),/ลุ้นฟลัช.*ลุ้นสเตรท/);
  assert.doesNotMatch(pkHint(["As","2s"],["3s","4s","Qd","Kh","7c"]),/ลุ้น/);
  assert.match(pkHint(["As","Ac"],["Ad","4s","5d"]),/ตอง/);
  const best=[];
  assert.equal(pkName(pkBest(["2s","5d","3d","Ks","Ah","4h","9c"],best)),"สเตรท ถึง 5");
  assert.deepEqual(best.sort(),["2s","3d","4h","5d","Ah"]);
  pkBest(["2s","5d","Ts","Js","Qs","Ks","As"],best);
  assert.equal(best.length,5);
  assert.deepEqual(best,["Ts","Js","Qs","Ks","As"]);
});

test("only the winner may voluntarily show one or both. Rabbit hunt never changes payouts or history",t=>{
  const g=start(t),p=g.p;
  assert.equal(g.ask("p0","flash",{mask:3}),false);
  assert.equal(g.ask("p1","rabbit"),false);
  assert.ok(g.ask("p0","move",{action:"call"}));
  assert.ok(g.ask("p1","move",{action:"check"}));
  g.tick();
  assert.ok(g.ask("p1","move",{action:"raise",to:45}));
  assert.ok(g.ask("p0","move",{action:"fold"}));
  const result=JSON.stringify([p.res,p.board,p.stacks,g.stats,g.history]);
  assert.equal(g.stats.p1.steals,1);
  assert.equal(g.stats.p0.lost,10);
  assert.equal(g.stats.p0.folds,1);
  assert.equal(g.view("p0").hands.p1,undefined);
  assert.deepEqual(g.view("p0").hands.p0,p.hands.p0);
  assert.equal(g.ask("p0","flash",{mask:1}),false);
  assert.equal(g.ask("p1","flash",{mask:4}),false);
  assert.ok(g.ask("p1","flash",{mask:2}));
  assert.deepEqual(g.view("p0").hands.p1,[null,p.hands.p1[1]]);
  assert.deepEqual(g.view("p1").hands.p1,p.hands.p1);
  assert.deepEqual(g.view("viewer").hands.p1,[null,p.hands.p1[1]]);
  assert.equal(g.view("viewer").hands.p0,undefined);
  assert.ok(g.ask("p0","rabbit"));assert.equal(g.ask("p1","rabbit"),false);
  assert.equal(p.rabbit.length,2);assert.deepEqual(p.board.concat(p.rabbit),g.board);
  assert.ok(g.ask("p1","flash",{mask:1}));
  assert.deepEqual(g.view("p0").hands.p1,p.hands.p1);
  assert.equal(JSON.stringify([p.res,p.board,p.stacks,g.stats,g.history]),result);
  assert.ok(g.ask("p0","next"));assert.equal(g.view("p0").rabbit,undefined);
  assert.equal(g.view("p0").hands.p1,undefined);assert.equal(g.p.flash,undefined);
  assert.ok(g.ask("p1","move",{action:"fold"}));
  assert.equal(g.ask("p0","flash",{h:1,mask:3}),false);
  assert.equal(g.ask("p0","rabbit",{h:1}),false);
  assert.ok(g.ask("p0","flash",{mask:3}));
  assert.deepEqual(g.view("p1").hands.p0,g.p.hands.p0);
});

test("sit out auto-folds a call, auto-checks for free and reserves the exact stack",t=>{
  const g=start(t,3);
  assert.ok(g.ask("p0","away",{value:true}));
  assert.ok(g.p.folded.includes("p0"));
  assert.ok(g.ask("p1","move",{action:"fold"}));
  const chips=g.p.stacks.p0;
  assert.ok(g.ask("p0","next"));assert.ok(!g.p.seat.includes("p0"));
  assert.equal(g.view("p0").hands.p0,undefined);
  assert.equal(g.p.stacks.p0,chips);assert.equal(g.view("p0").away[0],"p0");
  assert.ok(g.ask("p0","away",{value:false}));
  assert.ok(!g.p.seat.includes("p0"));
  assert.ok(g.ask("p0","cancel"));
  assert.equal(g.ask("p1","rabbit"),false);
  assert.ok(g.ask("p0","next"));
  assert.ok(g.p.seat.includes("p0"));
  assert.equal(g.p.stacks.p0+(g.p.total.p0||0),chips);
  const h=start(t);
  assert.ok(h.ask("p0","move",{action:"call"}));
  assert.ok(h.ask("p1","away",{value:true}));
  assert.equal(h.p.last.a,"check");assert.equal(h.p.last.timeout,false);
  h.tick();h.tick();assert.equal(h.p.last.a,"check");assert.equal(h.p.last.p,"p1");
});

test("only the owner can route table sound, without restarting a decision",t=>{
 const g=start(t,2,{around:true});
 assert.equal(g.view("p1").around,true);
 const until=g.deadline;
 assert.ok(!g.ask("p1","around",{value:false}));
 assert.ok(!g.ask("p0","around",{value:1}));
 assert.ok(g.ask("p0","around",{value:false}));
 assert.equal(g.deadline,until);assert.equal(g.view("p1").around,false);
 assert.ok(g.ask(g.p.toAct,"move",{action:"fold"}));
 assert.ok(g.ask("p0","next"));assert.equal(g.p.around,false);
});
