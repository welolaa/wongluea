"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const {Night}=require("../server/night");
const {WL_GUIDES,WL_NIGHT,wlPhraseGroups}=require("../data");

test("every cover and the physical table have narrated Thai steps",()=>{
  const ids=new Set([...WL_NIGHT.map(g=>g.id),"party","story","life","kings","wheel","bomb","hilo","guess","spy","vote","who","fast","poker","monitor"]);
  assert.deepEqual(new Set(Object.keys(WL_GUIDES)),ids);
  assert.equal(wlPhraseGroups().guide.length,Object.values(WL_GUIDES).flat().length);
  for(const key of ids){
    assert.ok(WL_GUIDES[key].length>=3,key);
    for(const line of WL_GUIDES[key])assert.match(line,/[ก-ฮ]/);
    assert.ok(readFileSync(require.resolve("../covers/"+(key==="monitor"?"poker":key)+".webp")).length>0);
  }
});

test("life decks have distinct questions, options, follow-ups and Thai narration",()=>{
  const {WL_LIFE}=require("../data");
  const cards=WL_LIFE.flatMap(set=>set.cards);
  assert.equal(WL_LIFE.length,3);
  assert.ok(WL_LIFE.every(set=>set.cards.length===8));
  assert.equal(new Set(cards.map(c=>c[0])).size,24);
  assert.equal(wlPhraseGroups().life.length,48);
  for(const c of cards){
    assert.equal(c.length,5);assert.equal(new Set(c).size,5);
    for(const text of c)assert.match(text,/[ก-ฮ]/);
  }
});

function setup(){
  const user={id:"player",ws:{},pres:{nm:"บอทมะลิ"}};
  const room={members:new Map([[user.id,user]]),owner:user};
  const game=new Night(room,()=>{});
  return {room,user,game};
}

for(const entry of WL_NIGHT.filter(g=>g.id!=="bluff")){
  test(entry.id+" requires real players and refuses bots even with enough people",()=>{
    const {user,room,game}=setup(),players=[user.id];
    for(let i=1;i<entry.min;i++){
      const id="p"+i;
      room.members.set(id,{id,ws:{},pres:{nm:"คนที่ "+(i+1)}});
      players.push(id);
    }
    try{
      const start=(ids,bots)=>game.start({game:entry.id,players:ids,bots});
      assert.equal(start([user.id],entry.min-1),false);
      assert.equal(start(players,1),false);
      assert.equal(start(players,0),true);
      const view=game.view(user.id);
      assert.deepEqual(view.ids,players);
      assert.equal(view.bots,undefined);
      assert.equal(game.botTimers.length,0);
      assert.equal(room.members.size,players.length);
    }finally{game.stop()}
  });
}

test("bluff limits virtual seats, needs a person and clears scheduled moves",()=>{
  const {user,room,game}=setup();
  const run=(bots,players=[user.id])=>game.start({game:"bluff",bots,players});
  for(const n of [-1,0,2.5,6,"3",true,null])assert.equal(run(n),false);
  assert.equal(run(4,[]),false);
  assert.equal(run(4,["bot0"]),false);
  assert.ok(run(5));
  try{
    assert.equal(game.ids.length,6);
    assert.equal(new Set(Object.values(game.view(user.id).names)).size,6);
    assert.equal(room.members.size,1);
    const hand=game.view(user.id).mine.cards;
    if(game.pub.turn===user.id){
      assert.ok(game.command(user,{cmd:"nightAct",seq:game.seq,op:"send",value:{rank:hand[0][0],cards:[hand[0]]}}));
    }
    assert.equal(game.botTimers.length,1);
  }finally{game.stop()}
  assert.equal(game.botTimers.length,0);
});

test("bluff with one person and three bots completes and restarts",()=>{
  const {room,user,game:g}=setup(),jobs=[];
  const clear=g.clearBots.bind(g);
  g.clearBots=()=>{clear();jobs.length=0};
  g.later=(ms,run)=>{assert.ok(ms>=1000);jobs.push(run)};
  const act=g.command.bind(g);
  let moves=0;
  g.command=(m,d)=>{
    const ok=act(m,d);
    if(m!==user){assert.equal(ok,true,"invalid bot action "+g.key);moves++}
    return ok;
  };
  assert.equal(g.start({game:"bluff",bots:3,players:[user.id]}),true);
  try{
    assert.equal(g.view(user.id).offline.length,0);
    assert.equal(g.view(user.id).bots.length,3);
    assert.equal(g.view("spectator").mine.cards,undefined);
    for(let step=0;step<400&&!g.result;step++){
      if(jobs.length){jobs.shift()();continue}
      const s=g.view(user.id);
      if(s.key==="challenge"){g.advance();continue}
      assert.ok(s.mine.can,"missing bot move for "+s.key);
      const card=s.mine.cards[0];
      const value=s.key==="play"?{cards:[card],rank:card[0]}:"trust";
      assert.ok(g.command(user,{cmd:"nightAct",seq:g.seq,op:"send",value}));
    }
    assert.ok(g.result);
    assert.ok(moves>0);
    assert.equal(room.members.size,1);
    assert.equal(user.points.played,1);
    assert.ok(g.command(user,{cmd:"nightAct",seq:g.seq,op:"again"}));
    assert.equal(g.round,2);
  }finally{g.stop()}
});
