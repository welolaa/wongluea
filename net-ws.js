/* Multi-phone rooms through the game's own server (WebSocket at /ws).
   Same shape as net.js: join(name, {host, name}) -> {peers, presence, onPeers, connected, leave}. */
(function(){
  function clone(o){ return JSON.parse(JSON.stringify(o || {})); }
  function wsUrl(lan){ return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + location.pathname.replace(/[^\/]*$/, "") + (lan==="phone"?"ws?phone=1":lan?"ws?lan=1":"ws"); }

  // Keep a nickname on the same connection from the room list through joining.
  function watch(name, onList, onName, onProfile, lan){
    var socket = new WebSocket(wsUrl(lan)), timer;
    function request(msg){
      if(socket.readyState !== 1) return false;
      socket.send(JSON.stringify(msg));
      if(!timer) timer = setTimeout(function(){ socket.close(); }, 10000);
      return true;
    }
    function refresh(){ return request({t:"watch"}); }
    function rename(n){ return request({t:"rename",name:n}); }
    function take(){
      clearTimeout(timer);
      socket.onopen = socket.onmessage = socket.onclose = null;
      return socket.readyState < 2 ? socket : null;
    }
    socket.onopen = function(){ refresh(); if(name) request({t:"rename",name:name,auto:true}); };
    socket.onmessage = function(ev){
      var d; try{ d = JSON.parse(ev.data); }catch(e){ return; }
      clearTimeout(timer); timer = null;
      if(d.t === "rooms" && Array.isArray(d.rooms)) onList(d.rooms);
      if(d.t === "named") onName(d);
      if(d.t === "profile" && onProfile) onProfile(d);
    };
    socket.onclose = function(){ clearTimeout(timer); onList(null); };
    return {refresh:refresh, rename:rename, take:take, close:function(){ take(); socket.close(); }};
  }

  function seat(){
    try{return JSON.parse(sessionStorage.getItem("wongluea-seat"));}catch(e){return null;}
  }
  function remember(value){
    try{
      if(value)sessionStorage.setItem("wongluea-seat",JSON.stringify(value));
      else sessionStorage.removeItem("wongluea-seat");
    }catch(e){}
  }
  function join(roomName, opts){
    opts = opts || {};
    var code = String(roomName).replace(/^wl-/, ""), isHost = !!opts.host, myName = String(opts.name || "");
    var pin = opts.pin || "", resume = opts.resume || null, listed = opts.listed === true;
    var lan=opts.lan, lobby = opts.watch, onName = opts.onName, onSound=opts.onSound, onReaction=opts.onReaction, onTableError=opts.onTableError;
    var avatar=opts.avatar, pokerLobby=opts.pokerLobby;
    var night=opts.night?1:0, alibi=opts.alibi?1:0, onProfile=opts.onProfile;
    opts = null;
    var me = null, ws = null, pres = {}, mine = { nm: myName, c: code, avatar:avatar }, handlers = [], errHandlers = [];
    var closed = false, isConnected = false, snap = Object.freeze([]), settled = false, retry = null;

    function snapshot(){
      snap = Object.freeze(Object.keys(pres).map(function(id){
        return Object.freeze({ peer: id, by: null, isMe: id === me, sameTab: id === me, kind: "viewer",
          guest: false, presence: Object.freeze(pres[id] || {}), updatedAt: Date.now() });
      }));
      return snap;
    }
    function changed(){
      snapshot(); var ch = { peers: snap, joined: [], left: [], updated: [] };
      setTimeout(function(){ handlers.slice().forEach(function(h){ try{ h(ch); }catch(e){ console.error(e); } }); }, 0);
    }
    function send(m){ if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); }

    var api = {
      name: roomName, isPeer: true, locked: false,
      party:false, saved:false, table:null, pokerLobby:null,
      play:function(cmd,args){
        if(!isConnected||ws.readyState!==1)return;
        send(Object.assign({},args,{t:"table",cmd:cmd,rev:api.table?.rev??api.pokerLobby?.rev??0}));
      },
      sound:function(index){if(api.table&&isConnected)send({t:"sound",index:index});},
      react:function(index,target){if(api.table&&isConnected)send({t:"reaction",index:index,target:target});},
      nickname: function(){ return myName; },
      rename: function(name){
        if (!isConnected || ws.readyState !== 1) return false;
        send({t:"rename",name:name}); return true;
      },
      peers: function(){ return snap; },
      connected: function(){ return isConnected; },
      onPeers: function(h, onErr){
        handlers.push(h); errHandlers.push(onErr);
        setTimeout(function(){ try{ h({ peers: snapshot(), joined: [], left: [], updated: [] }); }catch(e){} }, 0);
        return function(){ handlers = handlers.filter(function(x){ return x !== h; }); errHandlers = errHandlers.filter(function(x){return x !== onErr;}); };
      },
      presence: function(patch){
        if(api.table||api.pokerLobby)return Promise.resolve();
        for (var k in patch){ if (patch[k] === null) delete mine[k]; else mine[k] = clone({ v: patch[k] }).v; }
        if (me){ pres[me] = clone(mine); changed(); }
        if (isConnected) send({ t: "pres", p: mine });
        return Promise.resolve();
      },
      leave: function(){ remember(null); closed = true; isConnected = false; clearTimeout(retry); resume = null; send({ t: "leave" }); try{ ws && ws.close(); }catch(e){} return Promise.resolve(); }
    };

    return new Promise(function(resolve, reject){
      function done(ok, val){ if (settled) return; settled = true; (ok ? resolve : reject)(val); }
      var first = true;
      function connect(){
        if (closed) return;
        const wire=(lobby && lobby.take()) || new WebSocket(wsUrl(lan));
        ws=lan==="phone"?window.WLPhone.open(wire,wsUrl(lan),isHost,code):wire;
        lobby = null;
        ws.onopen = function(){
          if (closed) return ws.close();
          send({ t:"join", code:code, name:myName, avatar:avatar, host:isHost, pin:pin, listed:listed, reconnect:true, party:1, night:night, alibi:alibi, resume:resume, lobbies:1, pokerLobby:resume?undefined:pokerLobby });
          pin = "";
        };
        ws.onmessage = function(ev){
          var d; try{ d = JSON.parse(ev.data); }catch(e){ return; }
          if (closed) return;
          if (d.t === "profile" && onProfile)onProfile(d);
          else if (d.t === "joined"){
            if (listed && !d.resume) { api.leave(); done(false,{code:"version"}); return; }
            if (d.name && d.name !== myName) {
              mine.nm = myName = d.name;
              if (!first && onName) onName(d);
            }
            api.lobbies=d.lobbies===1;
            if(pokerLobby&&!api.lobbies){api.leave();done(false,{code:"version"});return}
            pokerLobby=null;
            api.party=!!d.party;
            if(api.party){isHost=!!d.host;mine.r=isHost?"host":"p";}
            me = d.id; resume = d.resume; api.locked = !!d.locked; isConnected = true; first = false;
            if(!api.party)send({t:"pres",p:mine});
          }
          else if (d.t === "named"){
            if(d.name) mine.nm = myName = d.name;
            if(onName) onName(d);
          }
          else if(d.t==="tableError"){if(onTableError)onTableError(d.code);}
          else if(d.t==="sound"){if(onSound)onSound(d);}
          else if(d.t==="reaction"){if(onReaction)onReaction(d);}
          else if (d.t === "all" && d.pres){
            var was=api.table||api.pokerLobby;
            api.pokerLobby=d.pokerLobby||null;
            pres=d.pres;api.nightScores=d.nightScores||[];api.table=d.table||null;api.saved=!!d.saved;api.deskSaved=!!d.deskSaved;
            api.resting=!!(d.away&&d.away.includes(me));
            if((was||api.table||api.pokerLobby)&&pres[me]){
              mine=clone(pres[me]);isHost=mine.r==="host";
            }else if(me){
              if(pres[me]?.avatar)mine.avatar=pres[me].avatar;
              pres[me]=clone(mine);
            }
            if(api.table||api.pokerLobby){
              api.sync=Date.now();
              remember(lan==="phone"&&isHost?null:{lan:lan,code:code,name:myName,host:isHost,resume:resume});
            }
            else remember(null);
            changed();done(true,api);
          }
          else if (d.t === "err"){
            remember(null);closed = true; isConnected = false; ws.close();
            if (!settled) done(false, {code:d.code});
            else errHandlers.slice().forEach(function(h){ if(h) h({code:d.code}); });
          }
        };
        ws.onclose = function(){
          var was = isConnected; isConnected = false;
          if (closed) return;
          if (first && !settled){ done(false, { code: "timeout" }); closed = true; return; }
          if (was) changed(); // keep seats and host state while reconnecting
          retry = setTimeout(connect, 2000);
        };
        if(ws.readyState === 1) ws.onopen();
      }
      setTimeout(function(){ if (!settled){ closed = true; try{ ws && ws.close(); }catch(e){} done(false, { code: "timeout" }); } }, lan==="phone"?18000:12000);
      connect();
    });
  }
  window.WLNet = { isPeer: true, join: join, watch: watch, seat:seat };
})();
