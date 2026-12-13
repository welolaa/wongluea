"use strict";
// Only exposed cards from the physical table. Results always use pkBest in monitor.js.
const {PK_R,pkBest,pkCmp}=typeof module!=="undefined"?require("../data.js"):globalThis;
const suits="shdc",deck=[...PK_R].flatMap(r=>[...suits].map(s=>r+s));
const code=c=>deck.indexOf(c);
const samples=12000;
function straight(bits){
  const starts=bits&(bits>>1)&(bits>>2)&(bits>>3)&(bits>>4);
  return starts?35-Math.clz32(starts):(bits&4111)===4111?3:-1;
}
function top(bits,n){
  let score=0;
  for(let i=0;i<n;i++){
    const r=31-Math.clz32(bits);
    score=score*16+r;bits^=1<<r;
  }
  return score;
}
// Compare categories and tie breakers without allocating 21 five-card hands per trial.
function strength(cards){
  let all=0,pairs=0,trips=0,quads=0,s=0,h=0,d=0,c=0;
  for(let i=0;i<7;i++){
    const card=cards[i],bit=1<<(card>>2);
    quads|=trips&bit;trips|=pairs&bit;pairs|=all&bit;all|=bit;
    switch(card&3){case 0:s|=bit;break;case 1:h|=bit;break;case 2:d|=bit;break;case 3:c|=bit;}
  }
  const flush=five(s)||five(h)||five(d)||five(c);
  if(flush){
    const high=straight(flush);
    return high>=0?0x800000+high:0x500000+top(flush,5);
  }
  if(quads)return 0x700000+top(quads,1)*16+top(all^quads,1);
  const set=trips?top(trips,1):-1;
  if(trips&&(pairs^(1<<set)))return 0x600000+set*16+top(pairs^(1<<set),1);
  const run=straight(all);
  if(run>=0)return 0x400000+run;
  if(trips)return 0x300000+set*256+top(all^trips,2);
  if(!pairs)return top(all,5);
  const pair=top(pairs,1),others=pairs^(1<<pair);
  if(!others)return 0x100000+pair*4096+top(all^pairs,3);
  const second=top(others,1);
  return 0x200000+pair*256+second*16+top(all^(1<<pair)^(1<<second),1);
}
function five(mask){
  let bits=mask;
  for(let i=0;i<4;i++)bits&=bits-1;
  return bits?mask:0;
}
function odds(board,entries){
  const seen=new Set(board.concat(...entries.map(e=>e.cards)));
  const rest=deck.filter(c=>!seen.has(c)).map(code);
  const cards=new Uint8Array(7);cards.set(board.map(code));
  const holes=entries.map(e=>e.cards.map(code)),scores=new Int32Array(entries.length);
  const rows=entries.map(({id,cards})=>({id,cards:cards.slice(),wins:0,ties:0,outs:[]}));
  let total=0;
  function trial(){
    total++;
    let high=-1,count=0;
    for(let i=0;i<holes.length;i++){
      cards[5]=holes[i][0];cards[6]=holes[i][1];
      const value=scores[i]=strength(cards);
      if(value>high){high=value;count=1}else if(value===high)count++;
    }
    for(let i=0;i<rows.length;i++)if(scores[i]===high){
      if(count>1)rows[i].ties++;
      else{
        rows[i].wins++;
        if(board.length===4)rows[i].outs.push(deck[cards[4]]);
      }
    }
  }
  let leaders=[];
  if(board.length){
    const made=entries.map(e=>pkBest(board.concat(e.cards)));
    const best=made.reduce((a,b)=>pkCmp(a,b)>0?a:b);
    leaders=rows.filter((_,i)=>pkCmp(made[i],best)===0).map(r=>r.id);
    if(board.length===4)for(const last of rest){cards[4]=last;trial()}
    else for(let i=0;i<rest.length;i++)for(let j=i+1;j<rest.length;j++){
      cards[3]=rest[i];cards[4]=rest[j];trial();
    }
  }else{
    // Repeatable partial Fisher-Yates sampling prevents jumps on edits/reconnects.
    let state=0x394dca2b;
    for(let n=0;n<samples;n++){
      for(let i=0;i<5;i++){
        state^=state<<13;state^=state>>>17;state^=state<<5;
        const j=i+Math.floor((state>>>0)/4294967296*(rest.length-i));
        cards[i]=rest[j];rest[j]=rest[i];rest[i]=cards[i];
      }
      trial();
    }
  }
  return {rows,total,leaders,sampled:!board.length};
}
if(typeof module!=="undefined")module.exports={odds,strength,code};
else Object.assign(globalThis.WLPhone,{odds,strength,code});
