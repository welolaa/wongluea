/* Multi-phone rooms through the game's own server (WebSocket at /ws).
   Same shape as net.js: join(name, {host, name}) -> {peers, presence, onPeers, connected, leave}. */
(function(){
  function clone(o){ return JSON.parse(JSON.stringify(o || {})); }
  function wsUrl(){ return (location.protocol === "https:" ? "wss://" : "ws://") + location.host + location.pathname.replace(/[^\/]*$/, "") + "ws"; }

  function join(roomName, opts){
    opts = opts || {};
    var code = String(roomName).replace(/^wl-/, ""), isHost = !!opts.host, myName = String(opts.name || "");
    var me = null, ws = null, pres = {}, mine = { nm: myName, c: code }, handlers = [], errHandlers = [];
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
      name: roomName, isPeer: true,
      peers: function(){ return snap; },
      connected: function(){ return isConnected; },
      onPeers: function(h, onErr){
        handlers.push(h); errHandlers.push(onErr);
        setTimeout(function(){ try{ h({ peers: snapshot(), joined: [], left: [], updated: [] }); }catch(e){} }, 0);
        return function(){ handlers = handlers.filter(function(x){ return x !== h; }); };
      },
      presence: function(patch){
        for (var k in patch){ if (patch[k] === null) delete mine[k]; else mine[k] = clone({ v: patch[k] }).v; }
        if (me){ pres[me] = clone(mine); changed(); }
        if (isConnected) send({ t: "pres", p: mine });
        return Promise.resolve();
      },
      leave: function(){ closed = true; isConnected = false; clearTimeout(retry); send({ t: "leave" }); try{ ws && ws.close(); }catch(e){} return Promise.resolve(); }
    };

    return new Promise(function(resolve, reject){
      function done(ok, val){ if (settled) return; settled = true; (ok ? resolve : reject)(val); }
      var first = true;
      function connect(){
        if (closed) return;
        ws = new WebSocket(wsUrl());
        ws.onopen = function(){
          // after a drop the host takes its room back; a player rejoins it
          send({ t: "join", code: code, name: myName, host: isHost });
        };
        ws.onmessage = function(ev){
          var d; try{ d = JSON.parse(ev.data); }catch(e){ return; }
          if (d.t === "joined"){ me = d.id; isConnected = true; first = false; send({ t: "pres", p: mine }); }
          else if (d.t === "all" && d.pres){ pres = d.pres; if (me) pres[me] = clone(mine); changed(); done(true, api); }
          else if (d.t === "err"){
            if (first){ closed = true; done(false, { code: d.code }); try{ ws.close(); }catch(e){} }
            else { isConnected = false; retry = setTimeout(function(){ try{ ws.close(); }catch(e){} }, 0); }
          }
        };
        ws.onclose = function(){
          var was = isConnected; isConnected = false;
          if (closed) return;
          if (first && !settled){ done(false, { code: "timeout" }); closed = true; return; }
          if (was){ pres = {}; if (me) pres[me] = clone(mine); changed(); }
          retry = setTimeout(connect, 2000);
        };
      }
      setTimeout(function(){ if (!settled){ closed = true; try{ ws && ws.close(); }catch(e){} done(false, { code: "timeout" }); } }, 12000);
      connect();
    });
  }
  window.WLNet = { isPeer: true, join: join };
})();
