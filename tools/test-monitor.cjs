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
const win={winners:[2],reason:"show",rank:3,pot:400};
test("physical table has no cards, bets or digital chips, and validates the roster",()=>{
  const g=create(),p=g.view("tv");
  assert.equal(p.control,false);assert.ok(g.view("a").control);
  for(const key of ["hands","stacks","bets","board","buy"])assert.ok(!(key in p));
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
