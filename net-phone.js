/* Phone LAN: the website introduces the two browsers. Only the host runs the game.
   RTC carries ordered game messages directly, without a STUN/TURN relay. */
(function(){
  "use strict";
  const engine=window.WLPhone=Object.assign(window.WLPhone||{},{open,randomInt});
  const token=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,"0")).join("");
  function randomInt(min,max){
    if(max===undefined){max=min;min=0}
    const n=max-min,out=new Uint32Array(1);
    if(!Number.isSafeInteger(n)||n<=0||n>0x100000000)throw RangeError("Invalid random range");
    const limit=0x100000000-(0x100000000%n);
    do{crypto.getRandomValues(out)}while(out[0]>=limit);
    return min+out[0]%n;
  }
  let assets;
  function loadHost(){
    return assets??=Promise.all([
      import("./room-core.js?v=a7cace5affc8"),import("./net.js?v=d3b02feb4c5a"),
      import("./phone-engine/poker.js?v=ac9e83e825a9"),
      import("./phone-engine/alibi.js?v=6e05e37b0a40").then(()=>import("./phone-engine/night.js?v=040108872a27")),
      import("./phone-engine/odds.js?v=4ae947fc21c0").then(()=>import("./phone-engine/monitor.js?v=8ce0c40b62db"))
    ]).catch(err=>{assets=null;throw err});
  }
  async function description(pc,offer){
    await pc.setLocalDescription(offer?await pc.createOffer():await pc.createAnswer());
    if(pc.iceGatheringState!=="complete")await new Promise(resolve=>{
      function done(){clearTimeout(timer);pc.onicegatheringstatechange=null;resolve()}
      const timer=setTimeout(done,2300);
      pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==="complete")done()};
    });
    return pc.localDescription.sdp;
  }
  function keepAwake(){
    let lock,active=true;
    async function request(){
      if(!active||document.hidden||!navigator.wakeLock||lock&&!lock.released)return;
      try{
        lock=await navigator.wakeLock.request("screen");
        if(!active)await lock.release();
      }catch{}
    }
    request();document.addEventListener("visibilitychange",request);
    return ()=>{active=false;document.removeEventListener("visibilitychange",request);lock?.release().catch(()=>{})};
  }
  function open(wire,url,host,code){
    const peers=new Map(), clients=new Set();
    let relay,self,hello,guest,summary,restore,retry,done=false;
    const socket={readyState:0,send,close};
    function emit(raw){
      queueMicrotask(()=>{if(!done)socket.onmessage?.({data:raw})});
    }
    function fail(reason){emit(JSON.stringify({t:"err",code:reason}))}
    function signal(d){if(wire.readyState===1)wire.send(JSON.stringify(d))}
    function leaving(event){if(!event.persisted)close()}
    function close(){
      if(done)return;
      done=true;socket.readyState=3;clearTimeout(retry);
      if(host)window.removeEventListener("pagehide",leaving);
      restore?.();
      if(self?.room)relay.leave(self,true);
      for(const p of peers.values())p.drop();
      wire.close();clients.clear();
    }
    function publish(row){
      if(!row||done)return;
      summary=row;
      signal({t:"info",count:row.count,playing:row.playing,monitor:!!row.monitor,host:row.host,avatar:row.avatar});
    }
    function accept(client,raw){
      if(typeof raw!=="string"||raw.length>8192||client.readyState!==1)return;
      let d;try{d=JSON.parse(raw)}catch{return}
      if(!d||typeof d!=="object"||d.t==="watch")return;
      if(!client.room&&d.t!=="join")return;
      if(d.t==="join"&&(d.code!==code||d.host!==(client===self)))return;
      relay.receive(client,d);
    }
    function localHost(){
      relay=engine.createRooms({...engine,clients,token,mobileHost:true,changed:publish,
        proof:(_,pin)=>pin,equal:(a,b)=>a===b});
      self={readyState:1,send:emit,close:()=>{}};
      clients.add(self);
      accept(self,JSON.stringify(hello));
      hello.pin="";
      restore=keepAwake();
      window.addEventListener("pagehide",leaving);
    }
    function send(raw){
      if(done)return;
      if(!hello){
        hello=JSON.parse(raw);
        if(host){
          loadHost().then(()=>{if(!done)announce()}).catch(()=>fail("host_load"));
        }else signal({t:"dial",code});
        return;
      }
      if(host&&self)accept(self,raw);
      else if(guest?.readyState==="open")guest.send(raw);
    }
    function announce(){
      signal({t:"host",code,host:summary?.host||hello.name,avatar:summary?.avatar||hello.avatar,locked:summary?.locked||!!hello.pin});
    }
    function introduce(id){
      if(peers.size>=32||peers.has(id))return;
      const pc=new RTCPeerConnection({iceServers:[]});
      let ch,client,ended=false,stall,heartbeat;
      const timeout=setTimeout(drop,11000);
      function drop(){
        if(ended)return;
        ended=true;clearTimeout(timeout);clearTimeout(stall);clearInterval(heartbeat);peers.delete(id);
        if(client){
          client.readyState=3;clients.delete(client);
          if(!done)relay.leave(client,false);
        }
        ch?.close();pc.close();
        if(!host&&!done){
          if(!guest)fail("wifi");
          else{close();socket.onclose?.()}
        }
      }
      function bind(channel){
        if(ch||channel.label!=="meow"){channel.close();return}
        ch=channel;
        ch.onclose=drop;ch.onerror=drop;
        ch.onopen=()=>{
          clearTimeout(timeout);
          if(done||ended){drop();return}
          if(host){
            client={readyState:1,send:raw=>{
              if(ch.readyState!=="open")return;
              if(ch.bufferedAmount>1024*1024){drop();return}
              // Ordered fragments also fit browsers with a small SCTP message limit.
              try{
                while(raw.length>4096){
                  const size=/[\uD800-\uDBFF]/.test(raw[4095])?4095:4096;
                  ch.send("+"+raw.slice(0,size));raw=raw.slice(size);
                }
                ch.send("="+raw);
              }catch{drop()}
            },close:drop};
            clients.add(client);
            ch.onmessage=({data})=>{
              if(data!=="?")return accept(client,data);
              if(ch.readyState==="open")try{ch.send("!")}catch{drop()}
            };
          }else{
            guest=ch;wire.close();
            // Mobile browsers can silently suspend or kill a background host.
            // A guest probes the host directly, even when the directory is offline.
            let pending="",missed=0;
            heartbeat=setInterval(()=>{
              if(missed>=3||ch.readyState!=="open")return drop();
              try{missed++;ch.send("?")}catch{drop()}
            },2000);
            ch.onmessage=({data})=>{
              missed=0;
              if(data==="!")return;
              if(typeof data!=="string"||pending.length+data.length>1024*1024){drop();return}
              if(data[0]==="+")pending+=data.slice(1);
              else if(data[0]==="="){emit(pending+data.slice(1));pending=""}
            };
            ch.send(JSON.stringify(hello));hello.pin="";
          }
        };
      }
      pc.onconnectionstatechange=()=>{
        if(pc.connectionState==="failed"||pc.connectionState==="closed")drop();
        if(pc.connectionState==="disconnected")stall??=setTimeout(drop,7000);
        if(pc.connectionState==="connected"){clearTimeout(stall);stall=null}
      };
      const p={pc,drop};peers.set(id,p);
      if(host)bind(pc.createDataChannel("meow"));
      else pc.ondatachannel=e=>bind(e.channel);
      return p;
    }
    async function message(e){
      if(done||!hello)return;
      let p;
      try{
        const d=JSON.parse(e.data);
        if(d.t==="err"){
          if(host&&self&&d.code==="room_taken"){wire.close();return}
          return fail(!host&&hello.resume&&d.code==="no_room"?"room_closed":d.code);
        }
        if(host&&d.t==="ready"){
          if(self)publish(summary);else localHost();
        }else if(host&&self&&d.t==="dial"){
          p=introduce(d.id);
          if(p)signal({t:"offer",id:d.id,sdp:await description(p.pc,true)});
        }else if(host&&d.t==="answer"){
          p=peers.get(d.id);
          if(p)await p.pc.setRemoteDescription({type:"answer",sdp:d.sdp});
        }else if(!host&&d.t==="offer"&&!guest){
          p=introduce("host");if(!p)return;
          await p.pc.setRemoteDescription({type:"offer",sdp:d.sdp});
          signal({t:"answer",sdp:await description(p.pc,false)});
        }
      }catch{
        if(p)p.drop();
        else if(!host||!self)fail("wifi");
      }
    }
    function listen(){
      wire.onmessage=message;
      wire.onopen=()=>{
        if(done)return;
        if(self){announce();return}
        socket.readyState=1;socket.onopen?.();
      };
      wire.onclose=()=>{
        if(done||guest)return;
        if(!host||!self){fail("wifi");return}
        // A dropped introduction socket should not stop an existing table.
        retry=setTimeout(()=>{if(!done){wire=new WebSocket(url);listen()}},2500);
      };
      if(wire.readyState===1)queueMicrotask(wire.onopen);
    }
    listen();
    return socket;
  }
})();
