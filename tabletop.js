// Single-device poker. No lobby or network session until the user chooses to pair.
(function(){
  "use strict";
  let loading;
  async function prepare(){
    window.WLPhone=window.WLPhone||{};
    if(window.WLPhone.Monitor)return;
    loading??=(async()=>{
      const base=location.hostname.endsWith(".github.io")?"./server/":"./phone-engine/";
      await import(base+"odds.js?v=4ae947fc21c0");
      await import(base+"monitor.js?v=8ce0c40b62db");
    })().catch(e=>{loading=null;throw e});
    await loading;
  }
  const cardOps=["countRiver","board","judge","duel","withdraw","reopen","cancelRiver"];
  const operatorOps=["note","eraseNote","spotClock","gag","silence","recordWin","recordShow"];
  const read=k=>{try{return JSON.parse(sessionStorage.getItem("meow-desk-"+k))}catch{return null}};
  const save=(k,v)=>{try{
    if(v==null)sessionStorage.removeItem("meow-desk-"+k);
    else sessionStorage.setItem("meow-desk-"+k,JSON.stringify(v));
    return true;
  }catch{return false}};

  function create(config,refresh){
    const tablet={id:"tablet"},phone={id:"phone"};
    const monitor=new WLPhone.Monitor({owner:tablet,members:new Map()},publish);
    const local={single:true,table:null,sync:0,connected:()=>true,peers:()=>[],play,card,close,send};
    let resumeOnReturn=false;
    monitor.remote=phone.id;
    if(config){
      if(!monitor.start(config))throw Error("setup");
    }else{
      const saved=read("table");
      if(!saved?.p?.monitor)throw Error("missing");
      Object.assign(monitor,{active:true,rev:saved.rev+1,p:saved.p,saved:saved.undo,carried:saved.elapsed,
        since:saved.at,paused:saved.paused,around:true});
      if(saved.resumeOnReturn)monitor.resume(Date.now());
      // Pending rivers are deliberately never serialized.
      monitor.p.action="restored";
    }
    function publish(){
      local.sync=Date.now();
      local.table=monitor.view(tablet.id);
      local.stored=save("table",{p:monitor.p,rev:monitor.rev,undo:monitor.saved,
        elapsed:local.table.elapsed,at:local.sync,paused:monitor.paused,resumeOnReturn});
      refresh(local);
    }
    function command(actor,d){
      if(!monitor.command(actor,d))return false;
      monitor.publish();
      return true;
    }
    function play(cmd,d){
      if(cmd!=="desk"||["lobby","remote","around"].includes(d.op))return false;
      return command(tablet,{...d,cmd:"desk",rev:monitor.rev});
    }
    function card(d){
      if(local.operator&&operatorOps.includes(d.op)){
        const {op,rev,id,a,to,index,pot,bluff}=d;
        return command(phone,{cmd:"desk",op,rev,id,a,to,index,pot,bluff});
      }
      if(!cardOps.includes(d.op))return false;
      const op={cmd:"desk",op:d.op,rev:d.rev,cards:d.cards};
      if(Array.isArray(d.entries))op.entries=d.entries.map(e=>({id:e?.id,cards:e?.cards}));
      return command(phone,op);
    }
    // Only an approved operator receives current betting information. Never forward past hands.
    function send(link,error=false){
      if(!link?.ready())return;
      const {h,rev,board,names,order,seat,revealLeft,duel,showdown}=local.table;
      const shown=v=>v?{rows:v.rows.map(({id,cards})=>({id,cards}))}:null;
      const floor=local.operator?{...local.table.floor,winners:showdown?.winners||[]}:undefined;
      link.send({t:"state",error,view:{h,rev,board,names,order,seat,revealLeft,floor,turnOver:!!local.table.turnOver,
        duel:shown(duel),showdown:shown(showdown)}});
    }
    function close(keep){
      if(keep){
        resumeOnReturn=!monitor.paused;
        monitor.pause(Date.now());monitor.cancelReveal();publish();
      }else save("table",null);
      monitor.stop();
    }
    local.begin=publish;
    return local;
  }
  // Treat a paired device as an untrusted input. Only use a validated view in the picker.
  function validView(p){
    const cards=a=>Array.isArray(a)&&a.every(v=>typeof v==="string"&&/^[2-9TJQKA][shdc]$/.test(v));
    if(p?.waiting===true)return p.rev===-1&&Number.isSafeInteger(p.h)&&p.h>0&&p.h<=99999&&
      Array.isArray(p.names)&&p.names.length>=2&&p.names.length<=10&&p.names.every(n=>typeof n==="string"&&n.length<=20)&&
      Number.isInteger(p.dealer)&&p.dealer>=0&&p.dealer<p.names.length&&typeof p.operator==="boolean";
    if(!p||p.waiting!=null||!Number.isSafeInteger(p.h)||!Number.isSafeInteger(p.rev)||!Number.isFinite(p.revealLeft)||
      !Array.isArray(p.names)||p.names.length<2||p.names.length>10||p.names.some(n=>typeof n!=="string"||n.length>20)||
      !cards(p.board)||![0,3,4,5].includes(p.board.length))return false;
    const id=n=>Number.isInteger(n)&&n>=0&&n<p.names.length;
    for(const ids of [p.order,p.seat])if(!Array.isArray(ids)||ids.length<2||ids.length>10||!ids.every(id))return false;
    if(p.floor!==undefined){
      const f=p.floor,amount=v=>Number.isSafeInteger(v)&&v>=0&&v<=999999999;
      if(!f||f.pot!=null&&(!Number.isSafeInteger(f.pot)||f.pot<0)||!amount(f.high)||!Array.isArray(f.paid)||f.paid.length!==p.names.length||!f.paid.every(amount)||
        ![f.out,f.locked,f.winners].every(list=>Array.isArray(list)&&list.every(id))||
        ![f.clock,f.next].every(v=>v===null||id(v)))return false;
      const n=f.last;
      if(n&&(!id(n.id)||!["check","call","fold","raise","allin"].includes(n.a)||!amount(n.to)||![0,3,4,5].includes(n.street)))return false;
    }
    for(const result of [p.duel,p.showdown]){
      if(result&&(!Array.isArray(result.rows)||result.rows.length>10||
        result.rows.some(r=>!id(r?.id)||!cards(r?.cards)||r.cards.length!==2)))return false;
    }
    return true;
  }
  // Retry short network interruptions using the device-specific grant, never the one-time code.
  function connect(role,code,change,receive,deferSave=false){
    let socket,timer,timeout,key=code==="resume"?read(role):null,closed=false,retries=0;
    // A waiting phone must never gain access to a different, previously parked table.
    function remember(){deferSave=false;if(key)save(role,key)}
    const link={status:"opening",ready:()=>link.status==="linked"&&socket?.readyState===1,send,close,remember};
    function set(status,detail=""){
      link.status=status;link.detail=detail;change(link);
    }
    function send(data){
      if(socket?.readyState!==1)return false;
      try{socket.send(JSON.stringify(data));return true}catch{return false}
    }
    function close(){
      if(closed)return;
      closed=true;clearTimeout(timer);clearTimeout(timeout);save(role,null);
      send({t:"leave"});socket?.close();
    }
    function fail(reason){close();set("error",reason)}
    function start(){
      if(closed)return;
      const url=new URL("/ws?desk=1",location.href);
      url.protocol=location.protocol==="https:"?"wss:":"ws:";
      try{socket=new WebSocket(url)}catch{return fail("network")}
      timeout=setTimeout(()=>socket.close(),9000);
      socket.onopen=()=>send(key?{t:"resume",key}:role==="tablet"?{t:"open"}:{t:"join",code});
      socket.onmessage=event=>{
        if(closed)return;
        let d;try{d=JSON.parse(event.data)}catch{return}
        clearTimeout(timeout);
        if(d.t==="error")return fail(d.reason);
        if(d.t==="code")return set("code",d.code);
        if(d.t==="confirm")return set("confirm",d.check);
        if(d.t==="linked"||d.t==="away"){
          key=d.key;if(!deferSave)remember();retries=0;set(d.t);return;
        }
        if(!link.ready())return;
        if(role==="tablet"&&d.t==="card"||role==="phone"&&d.t==="state"&&validView(d.view))receive(d);
      };
      socket.onclose=()=>{
        clearTimeout(timeout);
        if(closed)return;
        if(!key||retries>=20)return fail("network");
        set("away");
        timer=setTimeout(start,Math.min(4500,500*++retries));
      };
    }
    queueMicrotask(start);
    return link;
  }
  // QR version 3-L, byte mode, one Reed-Solomon block. No request to a QR provider.
  function qr(canvas,text){
    const bytes=new TextEncoder().encode(text);
    if(bytes.length>53)return false;
    const bits=[];
    function add(n,len){for(let i=len-1;i>=0;i--)bits.push(n>>i&1)}
    add(4,4);add(bytes.length,8);for(const byte of bytes)add(byte,8);add(0,4);
    for(let n=0;bits.length<440;n++)add(n%2?17:236,8);
    function mul(a,b){
      let c=0;
      for(;b;b>>=1){if(b&1)c^=a;a=a<<1^(a&128?285:0)}
      return c;
    }
    let gen=[1],power=1;
    for(let n=0;n<15;n++){
      gen=gen.concat(0).map((v,i)=>v^(i?mul(gen[i-1],power):0));
      power=mul(power,2);
    }
    const ecc=Array(15).fill(0);
    for(let i=0;i<440;i+=8){
      const f=bits.slice(i,i+8).reduce((a,b)=>a*2+b,0)^ecc.shift();
      ecc.push(0);for(let j=0;j<15;j++)ecc[j]^=mul(gen[j+1],f);
    }
    for(const byte of ecc)add(byte,8);
    const size=29,m=Array.from({length:size},()=>Array(size).fill(null));
    for(let i=0;i<size;i++)m[6][i]=m[i][6]=1-i%2;
    function mark(x,y,r){
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        const d=Math.max(Math.abs(i),Math.abs(j));
        if(m[y+j]&&x+i>=0&&x+i<size)m[y+j][x+i]=+(r===2?d!==1:d!==4&&d!==2);
      }
    }
    mark(3,3,4);mark(25,3,4);mark(3,25,4);mark(22,22,2);
    // L, mask pattern 0, format word 0x77c4.
    const fmt=i=>0x77c4>>i&1;
    for(let i=0;i<6;i++)m[i][8]=fmt(i);
    m[7][8]=fmt(6);m[8][8]=fmt(7);m[8][7]=fmt(8);
    for(let i=9;i<15;i++)m[8][14-i]=fmt(i);
    for(let i=0;i<8;i++)m[8][28-i]=fmt(i);
    for(let i=8;i<15;i++)m[14+i][8]=fmt(i);
    m[21][8]=1;
    let at=0,up=true;
    for(let x=28;x>0;x-=2){
      if(x===6)x--;
      for(let j=0;j<size;j++)for(const col of [x,x-1]){
        const y=up?28-j:j;
        if(m[y][col]==null)m[y][col]=(bits[at++]||0)^((col+y)%2===0);
      }
      up=!up;
    }
    const ctx=canvas.getContext("2d");
    canvas.width=canvas.height=37*8;
    ctx.fillStyle="#fff";ctx.fillRect(0,0,296,296);
    ctx.fillStyle="#101812";
    m.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((4+x)*8,(4+y)*8,8,8)}));
    return true;
  }
  window.MeowTable={qr,create,prepare,connect,read,save};
})();
