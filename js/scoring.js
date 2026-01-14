/*
  Simple 10-over scoring engine for MPGB Premier League
  - Ball-by-ball recording
  - Enforces max overs per bowler (2)
  - Supports extras: wide, no-ball, byes, leg byes
  - Supports wickets (NO LBW option per tournament rule)
  - Supports Super Over tie-break recording (manual trigger)
*/

(() => {
  const { toast } = window.MPGBPL;

  function newInnings(battingTeam, bowlingTeam, oversLimit=10){
    return {
      battingTeam, bowlingTeam,
      oversLimit,
      balls: [],           // each: {over, ball, type, runs, extra, wicket, striker, nonStriker, bowler, ts}
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: 0,
      batters: {},         // name -> {runs, balls, fours, sixes, out, howOut}
      bowlers: {},         // name -> {balls, runs, wickets, overs}
      striker: "",
      nonStriker: "",
      bowler: ""
    };
  }

  function oversFromLegalBalls(legalBalls){
    const o = Math.floor(legalBalls/6);
    const b = legalBalls%6;
    return o + b/10; // e.g., 3.4
  }

  function ensurePlayer(map, name, init){
    if(!name) return null;
    if(!map[name]) map[name] = init();
    return map[name];
  }

  function addBall(inn, evt){
    // evt: {type:"RUN|WIDE|NOBALL|BYE|LBE|WICKET", runs:int, wicket?:{kind, batterOut, fielder}, striker, nonStriker, bowler, swap?:bool}
    if(!inn.striker || !inn.nonStriker || !inn.bowler){
      throw new Error("Striker / Non-striker / Bowler must be set.");
    }

    const isLegal = (evt.type === "RUN" || evt.type === "WICKET" || evt.type === "BYE" || evt.type === "LBE");
    const extraRuns = (evt.type === "WIDE" || evt.type === "NOBALL") ? 1 : 0;
    const addRuns = (evt.runs||0) + extraRuns;

    // Bowler cap (2 overs = 12 legal balls)
    const bow = ensurePlayer(inn.bowlers, inn.bowler, () => ({balls:0, runs:0, wickets:0}));
    if(isLegal && bow.balls >= 12){
      throw new Error("This bowler has already bowled maximum 2 overs.");
    }

    // Update totals
    inn.runs += addRuns;
    if(evt.type === "WIDE" || evt.type === "NOBALL"){
      bow.runs += addRuns;
    }else if(evt.type === "BYE" || evt.type === "LBE"){
      // not charged to bowler (except no-ball/wide already handled)
    }else{
      bow.runs += addRuns;
    }

    // Batter stats
    const bat = ensurePlayer(inn.batters, inn.striker, () => ({runs:0, balls:0, fours:0, sixes:0, out:false, howOut:""}));
    if(isLegal && evt.type !== "BYE" && evt.type !== "LBE"){
      bat.balls += 1;
      bat.runs += (evt.runs||0);
      if(evt.runs === 4) bat.fours += 1;
      if(evt.runs === 6) bat.sixes += 1;
    }else if(isLegal && (evt.type === "BYE" || evt.type === "LBE")){
      bat.balls += 1;
      // no runs to batter
    }

    // Wickets
    if(evt.type === "WICKET"){
      inn.wickets += 1;
      bow.wickets += 1;
      const outName = evt.wicket?.batterOut || inn.striker;
      const outBat = ensurePlayer(inn.batters, outName, () => ({runs:0, balls:0, fours:0, sixes:0, out:false, howOut:""}));
      outBat.out = true;
      outBat.howOut = evt.wicket?.kind || "Wicket";
    }

    // Balls/overs
    if(isLegal){
      inn.legalBalls += 1;
      bow.balls += 1;
      inn.overs = oversFromLegalBalls(inn.legalBalls);
    }

    // Record
    const over = Math.floor(inn.legalBalls/6);
    const ball = inn.legalBalls%6;
    inn.balls.push({
      over, ball,
      ...evt,
      striker: inn.striker,
      nonStriker: inn.nonStriker,
      bowler: inn.bowler,
      ts: new Date().toISOString()
    });

    // Strike swap logic
    const shouldSwap = (() => {
      if(!isLegal) return false; // for simplicity; wide/no-ball swap handled manually via "swap" flag if needed
      if(evt.type === "WICKET") return false;
      const r = evt.runs||0;
      // odd runs swap
      if((r % 2) === 1) return true;
      // bye/lbe odd swap
      if((evt.type === "BYE" || evt.type === "LBE") && (r % 2) === 1) return true;
      return false;
    })();

    if(shouldSwap) swapStrike(inn);

    // End of over -> swap strike
    if(isLegal && (inn.legalBalls % 6) === 0){
      swapStrike(inn);
      inn.bowler = ""; // force set next over bowler
    }

    // Innings complete?
    const completed = (inn.wickets >= 10) || (inn.legalBalls >= inn.oversLimit*6);
    return { completed };
  }

  function undoLastBall(inn){
    const last = inn.balls.pop();
    if(!last) return;
    // Full recalculation is safest
    const snap = JSON.parse(JSON.stringify(inn));
    const fresh = newInnings(snap.battingTeam, snap.bowlingTeam, snap.oversLimit);
    fresh.striker = snap.striker;
    fresh.nonStriker = snap.nonStriker;
    fresh.bowler = snap.bowler;
    const balls = snap.balls; // without last
    // Re-play
    for(const b of balls){
      // restore current players from recorded (best-effort)
      fresh.striker = b.striker;
      fresh.nonStriker = b.nonStriker;
      fresh.bowler = b.bowler || fresh.bowler;
      addBall(fresh, b);
      if(!fresh.bowler && b.bowler) fresh.bowler = b.bowler;
    }
    Object.assign(inn, fresh);
  }

  function swapStrike(inn){
    const t = inn.striker;
    inn.striker = inn.nonStriker;
    inn.nonStriker = t;
  }

  function newMatchState(matchId, a, b){
    return {
      matchId,
      a, b,
      status:"NOT_STARTED", // LIVE, INN_BREAK, COMPLETED
      toss:{winner:"", decision:""}, // decision: BAT/BOWL
      oversLimit:10,
      innings: [], // [innings1, innings2] with computed totals; optional superOver array
      superOvers: [], // each {inningsA, inningsB, winner}
      winner:"",
      result:"",
      completed:false,
      updatedAt:null
    };
  }

  window.MPGBPL_SCORING = {
    newInnings,
    newMatchState,
    addBall,
    undoLastBall,
    swapStrike
  };
})();
