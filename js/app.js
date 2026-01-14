(() => {
  const $ = (s, el=document) => el.querySelector(s);
  const $$ = (s, el=document) => Array.from(el.querySelectorAll(s));
  const esc = (s) => (s ?? "").toString().replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmtDate = (iso) => {
    if(!iso) return "";
    const d = new Date(iso+"T00:00:00");
    return d.toLocaleDateString(undefined, {day:"2-digit", month:"short", year:"numeric"});
  };

  const STORE_KEY = "mpgbpl_state_v1";
  const DEMO_PIN_DEFAULT = "1127"; // change in admin page > Settings
  const state = {
    adminPin: DEMO_PIN_DEFAULT,
    results: {}, // matchId -> result object (see scoring.js)
    teams: {},   // team -> roster (optional)
    lastSync: null
  };

  function loadState(){
    try{
      const raw = localStorage.getItem(STORE_KEY);
      if(raw){
        const s = JSON.parse(raw);
        Object.assign(state, s);
      }
    }catch(e){}
  }
  function saveState(){
    state.lastSync = new Date().toISOString();
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  }

  async function loadTournament(){
    const res = await fetch("data/tournament.json", {cache:"no-store"});
    return await res.json();
  }

  function toast(msg){
    const t = $("#toast");
    if(!t) return;
    t.textContent = msg;
    t.style.display = "block";
    clearTimeout(toast._t);
    toast._t = setTimeout(()=>t.style.display="none", 2200);
  }

  function isAdminAuthed(){
    return sessionStorage.getItem("mpgbpl_admin_authed") === "1";
  }
  function requireAdmin(){
    if(!isAdminAuthed()){
      location.href = "admin.html?next="+encodeURIComponent(location.pathname.split("/").pop() || "index.html");
    }
  }

  // Points calculation (Group stage)
  function computePointsTable(t){
    const groups = t.groups;
    const rowsByGroup = {};
    const blankRow = (team) => ({team, P:0, W:0, L:0, T:0, NR:0, RunsFor:0, OversFor:0, RunsAg:0, OversAg:0, Pts:0});
    for(const g of Object.keys(groups)){
      rowsByGroup[g] = {};
      for(const team of groups[g].teams){
        rowsByGroup[g][team] = blankRow(team);
      }
    }

    for(const m of t.league_schedule.matches){
      const r = state.results[m.matchId];
      if(!r || !r.completed) continue;
      const g = m.group;
      const A = m.a, B = m.b;
      if(!rowsByGroup[g]?.[A] || !rowsByGroup[g]?.[B]) continue;

      const ra = rowsByGroup[g][A];
      const rb = rowsByGroup[g][B];
      ra.P++; rb.P++;

      const aIn = r.innings?.[0], bIn = r.innings?.[1];
      if(aIn && bIn){
        ra.RunsFor += aIn.runs; ra.OversFor += aIn.overs;
        ra.RunsAg  += bIn.runs; ra.OversAg  += bIn.overs;
        rb.RunsFor += bIn.runs; rb.OversFor += bIn.overs;
        rb.RunsAg  += aIn.runs; rb.OversAg  += aIn.overs;
      }

      if(r.result === "NR"){
        ra.NR++; rb.NR++; ra.Pts+=1; rb.Pts+=1;
      }else if(r.winner === A){
        ra.W++; rb.L++; ra.Pts+=2;
      }else if(r.winner === B){
        rb.W++; ra.L++; rb.Pts+=2;
      }else if(r.result === "TIE"){
        ra.T++; rb.T++; ra.Pts+=1; rb.Pts+=1;
      }
    }

    const nrr = (x) => {
      const of = x.OversFor || 0, oa = x.OversAg || 0;
      if(of === 0 || oa === 0) return 0;
      return (x.RunsFor/of) - (x.RunsAg/oa);
    };

    const out = {};
    for(const g of Object.keys(rowsByGroup)){
      const arr = Object.values(rowsByGroup[g]).map(r => ({...r, NRR: nrr(r)}));
      arr.sort((a,b)=> (b.Pts-a.Pts) || (b.NRR-a.NRR) || (b.W-a.W) || a.team.localeCompare(b.team));
      out[g] = arr;
    }
    return out;
  }

  // Public API
  window.MPGBPL = {
    $, $$, esc, fmtDate,
    loadState, saveState, state,
    loadTournament,
    toast,
    isAdminAuthed, requireAdmin,
    computePointsTable
  };

  // Service worker
  if("serviceWorker" in navigator){
    navigator.serviceWorker.register("./sw.js").catch(()=>{});
  }
})();
