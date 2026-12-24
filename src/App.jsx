import { useState, useEffect, useRef } from "react";
import { db, auth } from "./firebase.js";
import { onAuthStateChanged, signOut, getRedirectResult } from "firebase/auth";
import {
  collection, addDoc, deleteDoc, doc, onSnapshot, setDoc,
  query, orderBy, updateDoc, where, getDocs, getDoc, arrayUnion, arrayRemove, runTransaction, writeBatch
} from "firebase/firestore";

// ─── DATA IMPORTS ───────────────────────────────────────
import { COURSES } from "./data/courses.js";
import { PGA_EVENTS, getPGACourse, getNextPGA } from "./data/pga2027.js";

// ─── UTILITY IMPORTS ────────────────────────────────────
import { calcPar, fmtRange, fmtR, calcHandicap, countHIO, RelPar, genLiveCode, isRoundSealed, computeCourseRecords, computeAchievements, isLeagueRound, isRoundHiddenForDisplay, championshipFingerprints, roundHoleCount, isCompleteRound, leagueHandicap, todayStr, cleanName, fmtHcp } from "./utils/helpers.jsx";
import { generateCourse } from "./utils/generate.js";
import { C, btnS, inputS, smallInput } from "./utils/theme.js";
import { generateRRSchedule, LEAGUE_FORMATS, MIN_LEAGUE_PLAYERS, MAX_LEAGUE_PLAYERS, effectivePlayoffSize, nextPlayoffSlot, leagueProgress, matchResult, matchStarted, matchDeadline, headToHead } from "./data/league.js";

// ─── COMPONENT IMPORTS ──────────────────────────────────
import HomeTab from "./components/HomeTab.jsx";
import LeagueTab from "./components/LeagueTab.jsx";
import CoursesTab from "./components/CoursesTab.jsx";
import RoundDetailOverlay from "./components/RoundDetailOverlay.jsx";
import NotificationsPanel from "./components/NotificationsPanel.jsx";
import AuthScreen from "./components/AuthScreen.jsx";
import PlayTab from "./components/PlayTab.jsx";
import LeaderboardTab from "./components/LeaderboardTab.jsx";
import StatsTab from "./components/StatsTab.jsx";

const DAY_MS=86_400_000;
// One key per round, made when it's set up. Saved docs are named after it, so
// tapping Save twice (or retrying after a dropped connection) can't duplicate.
const newRoundKey=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const roundDocId=(key,p)=>`${key}_${encodeURIComponent(p)}`;
const emptyHole=()=>({shots:[],total:0,onGreen:false,putts:0,done:false,score:null,holeOut:false});
const sum=a=>a.reduce((t,v)=>t+(v||0),0);

// ─── MAIN APP ───────────────────────────────────────────
export default function App(){
  const[tab,setTab]=useState("home");
  // `me` is the display name of the player linked to the current Firebase
  // Auth user. Resolved by the onAuthStateChanged effect — until that fires
  // we show a loading/auth screen, NOT the typed-name welcome screen.
  const[me,setMe]=useState("");
  const[authUser,setAuthUser]=useState(null);
  const[authReady,setAuthReady]=useState(false);
  const[players,setPlayers]=useState([]);const[rounds,setRounds]=useState([]);const[customCourses,setCustomCourses]=useState([]);const[loaded,setLoaded]=useState(false);
  const[selCourse,setSelCourse]=useState(null);const[roundPlayers,setRoundPlayers]=useState([]);const[playMode,setPlayMode]=useState("setup");
  const[curPlayerIdx,setCurPlayerIdx]=useState(0);const[curHole,setCurHole]=useState(0);const[holeState,setHoleState]=useState({});
  const[allScores,setAllScores]=useState({});const[allShotLogs,setAllShotLogs]=useState({});
  const[hideScores,setHideScores]=useState(false);const[nine,setNine]=useState(0);
  const[showScorecard,setShowScorecard]=useState(false);
  const[useHdcp,setUseHdcp]=useState(false);const[hdcps,setHdcps]=useState({});
  // Quick Score doesn't capture per-shot data, so putts have to be entered
  // separately (otherwise the Avg Putts column on the leaderboard ignores
  // these rounds). Stored per-player on the active round; saveRound uses it
  // as a fallback when there are no shot logs.
  const[quickPutts,setQuickPutts]=useState({});
  const[creating,setCreating]=useState(false);const[ccName,setCcName]=useState("");const[ccLevel,setCcLevel]=useState("Medium");
  const[ccTournament,setCcTournament]=useState("");const[ccHoles,setCcHoles]=useState(()=>Array.from({length:18},(_,i)=>({num:i+1,par:4,rangeMin:10,rangeMax:12})));const[ccNine,setCcNine]=useState(0);
  const[leagueView,setLeagueView]=useState("standings");const[leagueRdFilter,setLeagueRdFilter]=useState("all");
  const[tEntries,setTEntries]=useState([]);const[showTourney,setShowTourney]=useState(false);
  const[activeTourney,setActiveTourney]=useState(null);const[tShowAdj,setTShowAdj]=useState(false);
  const[myTHdcp,setMyTHdcp]=useState("");
  const[liveId,setLiveId]=useState(null);const[liveData,setLiveData]=useState(null);
  const[joinInput,setJoinInput]=useState("");const[showJoin,setShowJoin]=useState(false);
  const[liveScoreMode,setLiveScoreMode]=useState("keeper");
  const[savedHoleStates,setSavedHoleStates]=useState({});
  const[holeCount,setHoleCount]=useState(18);const[nineType,setNineType]=useState("front");
  // Draft prompt: shown at app load if a previous round was abandoned mid-play.
  const[draftPrompt,setDraftPrompt]=useState(null);
  const[roundKey,setRoundKey]=useState(newRoundKey);
  const[saving,setSaving]=useState(false);const savingRef=useRef(false);
  // Which collections have delivered their first snapshot.
  const[got,setGot]=useState({});const dataReady=!!(got.rounds&&got.leagues&&got.leagueMatches);
  const[newPlayer,setNewPlayer]=useState("");
  // Room code from a shared ?live=CODE link, joined once we know who you are.
  const[linkCode,setLinkCode]=useState(()=>{try{return new URLSearchParams(window.location.search).get("live");}catch(e){return null;}});

  // ─── LEAGUE STATE ─────────────────────────────────────
  const[leagues,setLeagues]=useState([]);
  const[leagueMatches,setLeagueMatches]=useState([]);
  const[selectedLeague,setSelectedLeague]=useState("s1");
  const[activeLeagueMatch,setActiveLeagueMatch]=useState(null);
  const[notifications,setNotifications]=useState([]);
  const[showNotifications,setShowNotifications]=useState(false);

  // ─── FEATURE STATE (Course Records, Round Detail, Player Profile, Edit Round, Share) ───
  const[newRecordInfo,setNewRecordInfo]=useState(null);
  const[detailRound,setDetailRound]=useState(null);
  const[profilePlayer,setProfilePlayer]=useState(null);
  const[editingRound,setEditingRound]=useState(false);
  const[editScores,setEditScores]=useState(null);
  const[shareMode,setShareMode]=useState(null); // null | "single" | "group"
  const[shareOverlay,setShareOverlay]=useState(false);
  const shareRef=useRef(null);
  const[lbHoleFilter,setLbHoleFilter]=useState(18);const[statsMode,setStatsMode]=useState("all");const[lvlFilter,setLvlFilter]=useState("all");

  const allCourses=[...COURSES,...customCourses];
  const isLive=!!liveId&&!!liveData;
  const isKeeperHost=isLive&&liveScoreMode==="keeper"&&liveData?.host===me;
  const isSpectator=isLive&&liveScoreMode==="keeper"&&liveData?.host!==me;
  // Whose cards this phone is responsible for, and the holes being played.
  const scorers=isSpectator?[]:isLive&&liveScoreMode==="self"?[me]:roundPlayers;
  const firstHole=holeCount===9&&nineType==="back"?9:0;const lastHole=firstHole+holeCount-1;
  const cardOf=p=>Array.from({length:holeCount},(_,i)=>allScores[p]?.[firstHole+i]??null);
  const anyScore=p=>cardOf(p).some(v=>v!=null);
  const missingHoles=p=>cardOf(p).map((v,i)=>v==null?firstHole+i:null).filter(v=>v!=null);
  const hasProgress=!!selCourse&&(!!liveId||Object.values(allScores).some(sc=>sc?.some(v=>v!=null))||Object.values(holeState).some(h=>h?.shots?.length));

  // ─── AUTH STATE ────────────────────────────────────────
  // Auth is temporarily disabled — the app reads `me` from localStorage
  // on mount and lets the user pick/create a player inline. The auth
  // wiring and AuthScreen component are kept in the codebase so they
  // can be re-enabled later without rewriting from scratch.
  useEffect(() => {
    try {
      const stored = localStorage.getItem("sg-me") || "";
      if (stored) setMe(stored);
    } catch (e) {}
    setAuthReady(true);
  }, []);
  // Persist `me` so picking once carries across reloads.
  useEffect(() => {
    try {
      if (me) localStorage.setItem("sg-me", me);
      else localStorage.removeItem("sg-me");
    } catch (e) {}
  }, [me]);

  // ─── FIREBASE LISTENERS ────────────────────────────────
  useEffect(()=>{const u=[];
    const listen=(name,q,set,map)=>u.push(onSnapshot(q,s=>{set(map?map(s):s.docs.map(d=>({id:d.id,...d.data()})));setGot(g=>g[name]?g:{...g,[name]:true});},e=>console.error("Listener failed: "+name,e)));
    // Two docs with the same name are the same person: keep the oldest.
    listen("players",collection(db,"players"),setPlayers,s=>{const seen=new Set();return s.docs.map(d=>({id:d.id,...d.data()})).filter(p=>p.name).sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)).filter(p=>{const k=p.name.trim().toLowerCase();if(seen.has(k))return false;seen.add(k);return true;});});
    listen("rounds",query(collection(db,"rounds"),orderBy("createdAt","desc")),setRounds);
    listen("customCourses",collection(db,"customCourses"),setCustomCourses,s=>s.docs.map(d=>({id:d.id,...d.data(),generated:true})));
    listen("pgaTourneys",collection(db,"pgaTourneys"),setTEntries);
    listen("leagues",collection(db,"leagues"),setLeagues);
    listen("leagueMatches",collection(db,"leagueMatches"),setLeagueMatches);
    const t=setTimeout(()=>setLoaded(true),8000);// never strand anyone on the splash
    return()=>{clearTimeout(t);u.forEach(x=>x());};
  },[]);
  useEffect(()=>{if(got.players)setLoaded(true);},[got.players]);

  // Notifications: only subscribe to mine. Re-runs when `me` changes so a
  // mid-session player switch picks up the right inbox.
  useEffect(()=>{
    if(!me){setNotifications([]);return;}
    const unsub=onSnapshot(query(collection(db,"notifications"),where("recipient","==",me)),s=>{
      // Sorted here: ordering in the query would need a composite index.
      setNotifications(s.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)));
    },e=>console.error("Listener failed: notifications",e));
    return ()=>unsub();
  },[me]);

  // ─── ROUND DRAFTS (this phone, per player) ──────────────
  // The round in progress is mirrored to localStorage on every change, so a
  // refresh, a dead battery or switching player never loses it. Offered back
  // on the next load; dropped once saved, abandoned or 3 days old.
  const draftKey=me?`sg-draft-${me}`:null;
  function clearDraft(){try{if(draftKey)localStorage.removeItem(draftKey);}catch(e){}}
  useEffect(()=>{
    if(!draftKey||!dataReady)return;
    try{
      const d=JSON.parse(localStorage.getItem(draftKey)||"null");
      if(!d)return;
      const owed=(d.liveId&&d.liveScoreMode==="self"?[me]:Object.keys(d.allScores||{})).filter(p=>d.allScores?.[p]?.some(v=>v!=null));
      const saved=owed.length>0&&owed.every(p=>rounds.some(x=>x.id===roundDocId(d.roundKey,p)));
      if(!d.selCourse||saved||Date.now()-(d.savedAt||0)>3*DAY_MS){clearDraft();return;}
      if(hasProgress)return;
      // Was only watching: pointless to go back once that room has closed.
      if(d.watching){const key=draftKey;getDoc(doc(db,"liveRounds",d.liveId)).then(x=>{if(x.exists()&&x.data().status!=="finished")setDraftPrompt(d);else localStorage.removeItem(key);}).catch(()=>{});}
      else setDraftPrompt(d);
    }catch(e){clearDraft();}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[draftKey,dataReady]);
  useEffect(()=>{
    if(!draftKey||!dataReady||draftPrompt||!selCourse||savingRef.current)return;
    if(playMode==="setup"&&!hasProgress)return;
    try{localStorage.setItem(draftKey,JSON.stringify({savedAt:Date.now(),roundKey,selCourse,roundPlayers,allScores,allShotLogs,savedHoleStates,holeState,curHole,curPlayerIdx,holeCount,nineType,nine,playMode,hideScores,useHdcp,hdcps,quickPutts,activeTourney,activeLeagueMatch,liveId,liveScoreMode,watching:isSpectator}));}catch(e){}
  },[draftKey,dataReady,draftPrompt,roundKey,selCourse,roundPlayers,allScores,allShotLogs,savedHoleStates,holeState,curHole,curPlayerIdx,holeCount,nineType,nine,playMode,hideScores,useHdcp,hdcps,quickPutts,activeTourney,activeLeagueMatch,liveId,liveScoreMode,hasProgress,isSpectator]);
  function resumeDraft(){
    const d=draftPrompt;if(!d)return;
    setRoundKey(d.roundKey||newRoundKey());setSelCourse(d.selCourse);setRoundPlayers(d.roundPlayers||[]);
    setAllScores(d.allScores||{});setAllShotLogs(d.allShotLogs||{});setSavedHoleStates(d.savedHoleStates||{});setHoleState(d.holeState||{});
    setCurHole(d.curHole||0);setCurPlayerIdx(d.curPlayerIdx||0);setHoleCount(d.holeCount||18);setNineType(d.nineType||"front");setNine(d.nine||0);
    setHideScores(!!d.hideScores);setUseHdcp(!!d.useHdcp);setHdcps(d.hdcps||{});setQuickPutts(d.quickPutts||{});
    setActiveTourney(d.activeTourney||null);setActiveLeagueMatch(d.activeLeagueMatch||null);
    setLiveScoreMode(d.liveScoreMode||"keeper");setLiveId(d.liveId||null);
    setPlayMode(d.playMode||"setup");setDraftPrompt(null);setTab("play");
  }
  function discardDraft(){if(!confirm("Discard this round? Its scores will be gone for good."))return;clearDraft();setDraftPrompt(null);}

  // Deadline checker. There's no server, so any member's phone does it when the
  // app loads. The transaction re-reads the match, so two phones (or a score
  // coming in at the same moment) can't both act on it.
  useEffect(()=>{
    if(!dataReady||!me)return;
    let cancelled=false;
    (async()=>{
      for(const lg of leagues.filter(l=>l.status==="active"&&l.players?.includes(me)))for(const m of leagueMatches.filter(x=>x.leagueId===lg.id&&x.status!=="complete")){
        if(cancelled)return;
        const late=(l,x)=>{const d=matchDeadline(l,x);return d!=null&&Date.now()>d;};
        if(!late(lg,m))continue;
        try{
          const winner=await runTransaction(db,async tx=>{
            const ref=doc(db,"leagueMatches",m.id);
            const ls=await tx.get(doc(db,"leagues",lg.id)),ms=await tx.get(ref);
            const cur=ms.data();
            if(!ls.exists()||!cur||cur.status==="complete"||!late(ls.data(),cur))return undefined;
            // One card in → they win. None → both take a loss.
            const w=cur.p1Total!=null?cur.player1:cur.p2Total!=null?cur.player2:null;
            tx.update(ref,{status:"complete",resultsSeenBy:[],forfeit:true,margin:0,winner:w,doubleForfeit:!w});
            return w;
          });
          if(winner!==undefined)await Promise.all([m.player1,m.player2].filter(Boolean).map(p=>writeNotification(p,"match_forfeited",{matchId:m.id,leagueId:lg.id,leagueName:lg.name,winner,manual:false})));
        }catch(e){/* offline — next load retries */}
      }
    })();
    return()=>{cancelled=true;};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[dataReady,me,leagues,leagueMatches]);

  // League progression. leagueProgress() works out what a league needs next
  // (build the bracket, fill the next round, crown the champion); this writes it
  // from whichever member's phone gets there first. It's the only place that
  // advances a season — saves, forfeits, edits and resets just change the match.
  const progressBusy=useRef(false);const[progressTick,setProgressTick]=useState(0);
  useEffect(()=>{
    if(!dataReady||!me||progressBusy.current)return;
    const lg=leagues.find(l=>l.players?.includes(me)&&leagueProgress(l,leagueMatches.filter(m=>m.leagueId===l.id)));
    if(!lg)return;
    progressBusy.current=true;
    advanceLeague(lg).catch(e=>{console.error(e);return false;}).then(did=>{progressBusy.current=false;if(did)setProgressTick(t=>t+1);});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[dataReady,me,leagues,leagueMatches,progressTick]);
  async function advanceLeague(lg){
    const ids=(await getDocs(query(collection(db,"leagueMatches"),where("leagueId","==",lg.id)))).docs.map(d=>d.id);
    const step=await runTransaction(db,async tx=>{
      const lref=doc(db,"leagues",lg.id);const ls=await tx.get(lref);if(!ls.exists())return null;
      const ms=(await Promise.all(ids.map(id=>tx.get(doc(db,"leagueMatches",id))))).filter(d=>d.exists()).map(d=>({id:d.id,...d.data()}));
      const next=leagueProgress({id:lg.id,...ls.data()},ms);if(!next)return null;
      next.create.forEach(({id,...m})=>tx.set(doc(db,"leagueMatches",id),{...m,createdAt:Date.now()}));
      next.slots.forEach(x=>tx.update(doc(db,"leagueMatches",x.id),x.patch));
      if(next.status)tx.update(lref,{status:next.status,...(next.champion?{champion:next.champion}:{})});
      return next;
    });
    if(!step)return false;
    const tell=(type,extra)=>Promise.all((lg.players||[]).map(p=>writeNotification(p,type,{leagueId:lg.id,leagueName:lg.name,...extra})));
    if(step.create.length)await tell("playoffs_created");
    if(step.status==="complete")await tell("season_complete",{champion:step.champion});
    return true;
  }

  // Open the League tab on the league you're actually playing in.
  const pickedFor=useRef(null);
  useEffect(()=>{
    if(!dataReady||!me||pickedFor.current===me)return;pickedFor.current=me;
    const rank={playoffs:0,active:0,lobby:1};
    const mine=leagues.filter(l=>l.players?.includes(me)&&rank[l.status]!=null).sort((a,b)=>rank[a.status]-rank[b.status]||(b.createdAt||0)-(a.createdAt||0));
    setSelectedLeague(mine[0]?.id||"s1");
  },[dataReady,me,leagues]);

  // Shared live-round link.
  useEffect(()=>{
    if(!linkCode||!me||!dataReady||draftPrompt||(liveId&&!liveData))return;
    setLinkCode(null);try{window.history.replaceState(null,"",window.location.pathname);}catch(e){}
    joinLive(linkCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[linkCode,me,dataReady,draftPrompt,liveId,liveData]);

  useEffect(()=>{
    if(!liveId){setLiveData(null);return;}
    const unsub=onSnapshot(doc(db,"liveRounds",liveId),snap=>{if(snap.exists())setLiveData({id:snap.id,...snap.data()});else{setLiveId(null);setLiveData(null);}});
    return()=>unsub();
  },[liveId]);

  useEffect(()=>{
    if(!liveData||!me)return;
    // Only update roundPlayers when the player list actually changed — the
    // snapshot fires on every write (scores, etc.) and we don't want to
    // clobber any local ordering that didn't come from the server.
    setRoundPlayers(prev=>{
      const incoming=liveData.players||[];
      const sameMembers=prev.length===incoming.length&&incoming.every(p=>prev.includes(p));
      if(sameMembers)return prev;
      const all=new Set([...prev,...incoming]);
      return [...all];
    });
    if(isKeeperHost)return;
    setAllScores(prev=>{
      const m={...prev};
      liveData.players.forEach(p=>{
        const shouldMerge=liveScoreMode==="keeper"||p!==me;
        if(shouldMerge&&liveData.scores?.[p])m[p]=liveData.scores[p];
      });
      return m;
    });
  },[liveData,me,liveScoreMode,isKeeperHost]);

  const scoresJson=JSON.stringify(allScores);
  // Re-trigger sync on mode switch too, otherwise a host who flips from
  // self → keeper has stale closure semantics for 600ms.
  useEffect(()=>{if(!liveId||!me)return;const t=setTimeout(()=>syncMyScores(),600);return()=>clearTimeout(t);},[scoresJson,liveId,liveScoreMode,me]);

  // Stale live-round cleanup. Runs once when leagues/me load; only the host
  // of each room executes the write, so we don't pile up duplicate writes.
  // Threshold: 6 hours of inactivity → mark finished.
  useEffect(()=>{
    if(!loaded||!me)return;
    let cancelled=false;
    (async()=>{
      try{
        const snap=await getDocs(query(collection(db,"liveRounds"),where("host","==",me),where("status","==","playing")));
        const cutoff=Date.now()-6*60*60*1000;
        for(const d of snap.docs){
          if(cancelled)return;
          const data=d.data();
          const last=data.lastActivity||data.createdAt||0;
          if(last<cutoff){
            try{await updateDoc(d.ref,{status:"finished",autoFinishedAt:Date.now()});}catch(e){}
          }
        }
      }catch(e){/* ignore — best effort */}
    })();
    return ()=>{cancelled=true;};
  },[loaded,me]);

  // ─── DB HELPERS ────────────────────────────────────────
  async function pickNewPlayer(){
    const n=cleanName(newPlayer);if(!n)return;
    const have=players.find(p=>p.name.toLowerCase()===n.toLowerCase());
    if(!have)try{await addDoc(collection(db,"players"),{name:n,createdAt:Date.now()});}catch(e){alert("Couldn't add you: "+e.message);return;}
    setNewPlayer("");setMe(have?have.name:n);
  }
  async function deleteRoundFromDB(id){await deleteDoc(doc(db,"rounds",id));}
  async function saveCoursetoDB(course){return(await addDoc(collection(db,"customCourses"),{name:course.name,level:course.level,holes:course.holes,tournament:course.tournament||"",createdAt:Date.now(),createdBy:me||""})).id;}
  async function deleteCourseFromDB(id){
    const c=customCourses.find(x=>x.id===id);if(!c)return;
    const live=leagues.filter(l=>l.status!=="complete");
    if(leagueMatches.some(m=>m.course===c.name&&m.status!=="complete"&&live.some(l=>l.id===m.leagueId))||live.some(l=>l.championshipCourse===c.name||(l.status==="lobby"&&(l.coursesByRound||[]).includes(c.name)))){alert(`${c.name} is being used in a league right now, so it can't be removed yet.`);return;}
    if(!confirm(`Remove ${c.name} for everyone? Rounds already played there are kept.`))return;
    await deleteDoc(doc(db,"customCourses",id));
  }
  // ─── NOTIFICATIONS ─────────────────────────────────────
  async function writeNotification(recipient, type, payload) {
    if (!recipient) return;
    try {
      await addDoc(collection(db, "notifications"), {
        recipient, type, payload: payload || {},
        read: false, createdAt: Date.now()
      });
    } catch (e) { /* non-critical: don't block the parent action if notify fails */ }
  }
  async function markNotificationRead(id) {
    await updateDoc(doc(db, "notifications", id), { read: true });
  }
  async function markAllNotificationsRead() {
    const unread = notifications.filter(n => !n.read);
    await Promise.all(unread.map(n => updateDoc(doc(db, "notifications", n.id), { read: true })));
  }
  async function deleteNotification(id) {
    await deleteDoc(doc(db, "notifications", id));
  }

  // ─── LIVE ROUND FUNCTIONS ──────────────────────────────
  const goingLive=useRef(false);
  async function goLive(){
    if(!selCourse||!me||liveId||goingLive.current)return;
    goingLive.current=true;
    try{
    if(activeLeagueMatch&&!(await claimMatch()))return;
    const code=genLiveCode();
    const playersArr=[me,...roundPlayers.filter(p=>p!==me)];
    const scoresObj={};const hioObj={};
    playersArr.forEach(p=>{scoresObj[p]=allScores[p]||Array(18).fill(null);hioObj[p]=0;});
    const ref=await addDoc(collection(db,"liveRounds"),{code,host:me,courseData:{name:selCourse.name,level:selCourse.level,holes:selCourse.holes,tournament:selCourse.tournament||"",par3:!!selCourse.par3},holeCount,nineType,players:playersArr,status:"playing",scores:scoresObj,holeInOnes:hioObj,hideScores,useHdcp,hdcps,activeTourney:activeTourney||null,activeLeagueMatch:activeLeagueMatch||null,scoreMode:liveScoreMode,createdAt:Date.now(),lastActivity:Date.now()});
    setRoundPlayers(playersArr);setLiveId(ref.id);
    }catch(e){alert("Couldn't go live: "+e.message);}finally{goingLive.current=false;}
  }
  async function joinLive(fromLink){
    const code=(typeof fromLink==="string"?fromLink:joinInput).trim().toUpperCase();if(!code)return;
    if(liveData?.code===code){setTab("play");return;}
    try{
      const q2=query(collection(db,"liveRounds"),where("code","==",code));const snap=await getDocs(q2);
      if(snap.empty){alert("No round found with code: "+code);return;}
      // Codes get reused over time: take the newest room that's still open.
      const d=snap.docs.filter(x=>x.data().status!=="finished").sort((a,b)=>(b.data().createdAt||0)-(a.data().createdAt||0))[0];
      if(!d){alert("That round is already finished!");return;}
      if((d.data().saved||[]).includes(me)){alert("You already saved your card for that round.");return;}
      if(!confirmLeaveRound())return;
      const data=d.data();
      const pls=[...data.players];if(!pls.includes(me))pls.push(me);
      const scores={...data.scores};if(!scores[me])scores[me]=Array(18).fill(null);
      const hio={...data.holeInOnes};if(hio[me]===undefined)hio[me]=0;
      // Dot-notation writes only — never overwrite the whole scores/holeInOnes
      // map (race-condition risk if another joiner is mid-write).
      const updates={};
      if(!data.players.includes(me))updates.players=arrayUnion(me);
      if(!data.scores?.[me])updates[`scores.${me}`]=Array(18).fill(null);
      if(data.holeInOnes?.[me]===undefined)updates[`holeInOnes.${me}`]=0;
      if(Object.keys(updates).length)await updateDoc(doc(db,"liveRounds",d.id),updates);
      initRound({course:data.courseData,holes:data.holeCount||18,nt:data.nineType||"front",tourney:data.activeTourney||null,match:data.activeLeagueMatch||null});
      setLiveId(d.id);
      setLiveScoreMode(data.scoreMode||"self");setRoundPlayers(pls);setAllScores(scores);
      setAllShotLogs({[me]:Array.from({length:18},()=>[])});
      setHideScores(data.hideScores||false);setUseHdcp(data.useHdcp||false);setHdcps(data.hdcps||{});
      setShowJoin(false);setJoinInput("");
    }catch(e){alert("Error joining: "+e.message);}
  }
  async function leaveLive(saved){
    if(liveId&&liveData&&!(saved===true&&liveScoreMode==="self")){// self-scoring: others may still be out there
      try{
        if(liveData.host===me){
          // Host: mark finished so other clients can clean up listeners.
          await updateDoc(doc(db,"liveRounds",liveId),{status:"finished"});
        }else{
          // Joiner: remove self from players list. If we're the last one,
          // mark the room finished so it doesn't linger.
          const remaining=(liveData.players||[]).filter(p=>p!==me);
          const updates={players:arrayRemove(me)};
          if(remaining.length===0)updates.status="finished";
          await updateDoc(doc(db,"liveRounds",liveId),updates);
        }
      }catch(e){}
    }
    setLiveId(null);setLiveData(null);
    // Leaving mid-round: other people's cards aren't this phone's to save.
    if(saved!==true&&isLive){
      if(isSpectator)initRound({go:false});
      else if(liveScoreMode==="self"){setRoundPlayers([me]);setAllScores(s=>({[me]:s[me]||Array(18).fill(null)}));}
    }
  }
  async function syncMyScores(){
    if(!liveId||!me)return;
    try{
      const ref=doc(db,"liveRounds",liveId);const snap=await getDoc(ref);if(!snap.exists())return;
      // lastActivity is updated on every sync so the stale-room cleanup
      // sweeper knows to leave this room alone.
      if(liveScoreMode==="keeper"&&liveData?.host===me){
        // Iterate liveData.players, not local roundPlayers — local can lag
        // a snapshot behind, and writing a null score for a player who just
        // joined would clobber their first save.
        const players=liveData?.players||roundPlayers;
        const updates={lastActivity:Date.now()};
        players.forEach(p=>{
          // Only write players we actually have scores for; skip joiners we
          // haven't seen locally yet.
          if(allScores[p]){
            updates[`scores.${p}`]=allScores[p];
            updates[`holeInOnes.${p}`]=countHIO(allScores[p]);
          }
        });
        await updateDoc(ref,updates);
      }else if(liveScoreMode==="self"){
        const sc=allScores[me]||Array(18).fill(null);
        await updateDoc(ref,{[`scores.${me}`]:sc,[`holeInOnes.${me}`]:countHIO(sc),lastActivity:Date.now()});
      }
    }catch(e){}
  }

  // ─── PGA TOURNAMENT FUNCTIONS ──────────────────────────
  async function enterTourney(tId){if(tEntries.some(e=>e.tournamentId===tId&&e.player===me&&e.round===0))return;const hd=parseInt(myTHdcp)||null;await setDoc(doc(db,"pgaTourneys",`${tId}_${encodeURIComponent(me)}_join`),{tournamentId:tId,player:me,round:0,hdcp:hd,createdAt:Date.now()});}
  const joinTourney=enterTourney;
  async function updateMyTourneyHdcp(tId){const entry=tEntries.find(e=>e.tournamentId===tId&&e.player===me&&e.round===0);const hd=parseInt(myTHdcp)||null;if(entry)await updateDoc(doc(db,"pgaTourneys",entry.id),{hdcp:hd});else await enterTourney(tId);}
  // Next unplayed tournament round (1-4, 5 = done). Highest + 1, not count + 1,
  // so a gap can't make two rounds share a number.
  const nextTourneyRound=(tid,p,skipId)=>Math.max(0,...tEntries.filter(e=>e.tournamentId===tid&&e.player===p&&e.round>0&&e.id!==skipId).map(e=>e.round))+1;
  const pgaCourse=pga=>({name:pga.name,level:pga.level,holes:pga.holes,pga:true,tournament:pga.tournament});
  function playTourneyRound(pga){
    const nextRd=nextTourneyRound(pga.start,me);
    if(nextRd>4||!confirmLeaveRound())return;
    enterTourney(pga.start).catch(()=>{});
    initRound({course:pgaCourse(pga),players:[me],tourney:{key:pga.start,round:nextRd,tournament:pga.tournament}});
  }
  function playCasualPGA(pga){if(confirmLeaveRound())initRound({course:pgaCourse(pga)});}

  // ─── LEAGUE FUNCTIONS ─────────────────────────────────
  async function createLeague(name, opts = {}) {
    const code = genLiveCode() + genLiveCode().slice(0,2);
    const ref = await addDoc(collection(db,"leagues"), {
      name, code: code.toUpperCase(), creator: me, status: "lobby",
      players: [me],
      // Schedule + match options. Defaults match the prior behavior so any
      // legacy lobby continues to work unchanged.
      holeCount: opts.holeCount === 9 ? 9 : 18,
      scheduleType: opts.scheduleType === "double" ? "double" : "single",
      courseRotation: opts.courseRotation || "free",
      coursePool: opts.coursePool || null,
      coursesByRound: null,
      // Playoff + championship options.
      playoffSizeOverride: opts.playoffSizeOverride != null ? opts.playoffSizeOverride : null,
      championshipCourse: opts.championshipCourse || null,
      // Handicap options. useHandicapScoring drives adjusted-totals winner
      // determination in saveRound. handicapSource picks where the handicap
      // value comes from: "manual" reads league.handicaps[player], "auto"
      // computes from the player's saved rounds (calcHandicap). handicapCap
      // clamps |handicap| so extreme values don't skew results.
      useHandicapScoring: !!opts.useHandicapScoring,
      handicapSource: opts.handicapSource === "auto" ? "auto" : "manual",
      handicapCap: opts.handicapCap != null ? Number(opts.handicapCap) : null,
      // Per-league display config.
      nicknames: {},
      handicaps: {},
      // Forfeit deadline. weeklyDeadlineDays = N means each week's matches
      // must be played within N days of the league's startedAt + (week-1)*7.
      // Null = no deadline. Browser-side checker runs on app load and
      // forfeits matches past their deadline.
      weeklyDeadlineDays: opts.weeklyDeadlineDays != null ? Number(opts.weeklyDeadlineDays) : null,
      createdAt: Date.now()
    });
    setSelectedLeague(ref.id);
  }
  async function updateLeagueConfig(leagueId, patch) {
    if (patch.weeklyDeadlineDays) {
      const lg = leagues.find(l => l.id === leagueId);
      const late = leagueMatches.filter(m => m.leagueId === leagueId && m.status !== "complete" && matchDeadline({ ...lg, ...patch }, m) < Date.now() && matchDeadline({ ...lg, ...patch }, m) != null).length;
      if (lg?.status === "active" && late && !confirm(`${late} unplayed match${late === 1 ? " is" : "es are"} already past that deadline and will be forfeited right away. Set it anyway?`)) return;
    }
    const batch = writeBatch(db);
    batch.update(doc(db, "leagues", leagueId), patch);
    if ("championshipCourse" in patch) {
      const final = leagueMatches.find(m => m.leagueId === leagueId && m.roundType === "F");
      if (final && !matchStarted(final)) batch.update(doc(db, "leagueMatches", final.id), { course: patch.championshipCourse, nineType: null });
    }
    await batch.commit();
  }
  // Lobby only: once a season starts, use Manage instead.
  async function leaveLeague(lg) {
    if (lg.status !== "lobby") return;
    if (lg.creator === me) {
      if (!confirm(`Delete "${lg.name}"? This removes it for everyone who joined.`)) return;
      await deleteDoc(doc(db, "leagues", lg.id));
    } else {
      if (!confirm(`Leave "${lg.name}"?`)) return;
      await updateDoc(doc(db, "leagues", lg.id), { players: arrayRemove(me) });
    }
    setSelectedLeague("s1");
  }

  // ─── CREATOR IN-SEASON EDITS ────────────────────────────
  // All require: caller is the league creator. UI gates on this too but we
  // double-check here since these mutate other players' state.
  function _assertCreator(leagueId) {
    const lg = leagues.find(l => l.id === leagueId);
    if (!lg) throw new Error("League not found");
    if (lg.creator !== me) throw new Error("Only the creator can edit this league");
    return lg;
  }
  async function renameLeague(leagueId, newName) {
    _assertCreator(leagueId);
    const trimmed = (newName || "").trim();
    if (!trimmed) return;
    await updateDoc(doc(db, "leagues", leagueId), { name: trimmed });
  }
  // Swap a single week's course. Updates every pending match in that week
  // and the league's coursesByRound entry. Played matches keep their course.
  async function swapWeekCourse(leagueId, weekIdx, courseName) {
    const lg = _assertCreator(leagueId);
    const next = [...(lg.coursesByRound || [])];
    next[weekIdx] = courseName || null;
    await updateDoc(doc(db, "leagues", leagueId), { coursesByRound: next });
    const round = weekIdx + 1;
    const pending = leagueMatches.filter(m => m.leagueId === leagueId && m.round === round && m.roundType === "regular" && !matchStarted(m));
    await Promise.all(pending.map(m => updateDoc(doc(db, "leagueMatches", m.id), { course: courseName || null, nineType: null })));
  }
  async function setMatchCourse(matchId, courseName) {
    const match = leagueMatches.find(m => m.id === matchId);
    if (!match) return;
    _assertCreator(match.leagueId);
    if (matchStarted(match)) { alert("Someone has already played this match, so its course is locked. Reset the match first to change it."); return; }
    await updateDoc(doc(db, "leagueMatches", matchId), { course: courseName || null, nineType: null });
  }
  // Changing a finished match can undo what came after it. Adds that to `batch`:
  // an unplayed bracket is dropped (it's rebuilt from the new standings) and a
  // finished league reopens. Returns false if the next round is already under way.
  function rollbackInto(batch, match) {
    const lg = leagues.find(l => l.id === match.leagueId);
    if (!lg) return true;
    const ms = leagueMatches.filter(m => m.leagueId === lg.id);
    const reopen = status => { if (lg.status !== status) batch.update(doc(db, "leagues", lg.id), { status, champion: null }); };
    if (match.roundType === "regular") {
      const po = ms.filter(m => m.roundType !== "regular");
      if (po.some(matchStarted)) return false;
      po.forEach(m => batch.delete(doc(db, "leagueMatches", m.id)));
      reopen("active");
    } else {
      const slot = nextPlayoffSlot(match, effectivePlayoffSize(lg));
      const next = slot && ms.find(m => m.roundType === slot.roundType && m.matchNum === slot.matchNum);
      if (next && matchStarted(next)) return false;
      reopen("playoffs");
    }
    return true;
  }
  // Put a match back to unplayed so it can be re-recorded. The rounds already
  // saved for it stay in the players' history as regular rounds.
  async function resetMatch(matchId) {
    const match = leagueMatches.find(m => m.id === matchId);
    if (!match) return;
    const lg = _assertCreator(match.leagueId);
    const batch = writeBatch(db);
    if (match.status === "complete" && !rollbackInto(batch, match)) { alert("The next playoff round has already started, so this match can't be reset."); return; }
    batch.update(doc(db, "leagueMatches", matchId), {
      p1Total: null, p2Total: null, p1Par: null, p2Par: null, p1Scores: null, p2Scores: null,
      p1Adj: null, p2Adj: null, handicapApplied: false, p1Key: null, p2Key: null,
      forfeit: false, doubleForfeit: false, suddenDeath: false, nineType: null,
      winner: null, margin: null, status: "pending", resultsSeenBy: [],
      // Fresh window, or an overdue match would forfeit again on the next load.
      ...(lg.weeklyDeadlineDays ? { deadlineOverride: Date.now() + lg.weeklyDeadlineDays * DAY_MS } : {})
    });
    rounds.filter(r => r.sealedMatchId === matchId).forEach(r => batch.update(doc(db, "rounds", r.id), { sealedMatchId: null, matchType: null, hidden: false, autoHidden: false }));
    await batch.commit();
  }
  // Forfeit / declare winner without play. Sets margin to 0 since no scores.
  async function forfeitMatch(matchId, winnerName) {
    const match = leagueMatches.find(m => m.id === matchId);
    if (!match) return;
    const lg = _assertCreator(match.leagueId);
    if (winnerName !== match.player1 && winnerName !== match.player2 && !(winnerName === "Tie" && match.roundType === "regular")) return;
    await updateDoc(doc(db, "leagueMatches", matchId), {
      winner: winnerName, margin: 0, status: "complete", resultsSeenBy: [], forfeit: true
    });
    await Promise.all([match.player1, match.player2].filter(Boolean).map(p =>
      writeNotification(p, "match_forfeited", { matchId, leagueId: match.leagueId, leagueName: lg.name || "League", winner: winnerName, manual: true })
    ));
  }
  // Playoff matches need a winner. After a tie the two play off on the board
  // (sudden death) and either of them, or the creator, records who won.
  async function settleTie(matchId, winner) {
    const match = leagueMatches.find(m => m.id === matchId);
    if (!match || (winner !== match.player1 && winner !== match.player2)) return;
    if (!confirm(`${winner} won the sudden-death playoff?`)) return;
    await runTransaction(db, async tx => {
      const ref = doc(db, "leagueMatches", matchId); const cur = (await tx.get(ref)).data();
      if (cur?.status !== "complete" || cur.winner !== "Tie") return;
      tx.update(ref, { winner, margin: 0, suddenDeath: true, resultsSeenBy: [me] });
    });
  }
  // Extend a specific match's deadline. Pass additionalDays to push the
  // existing deadline forward (or set it from now if none exists). Pass null
  // to clear any override and revert to the league's weekly schedule.
  async function extendMatchDeadline(matchId, additionalDays) {
    const match = leagueMatches.find(m => m.id === matchId);
    if (!match) return;
    const lg = _assertCreator(match.leagueId);
    if (additionalDays == null) {
      await updateDoc(doc(db, "leagueMatches", matchId), { deadlineOverride: null });
      return;
    }
    const next = Math.max(Date.now(), matchDeadline(lg, match) || 0) + Number(additionalDays) * DAY_MS;
    await updateDoc(doc(db, "leagueMatches", matchId), { deadlineOverride: next });
    // Notify both finalists they got extra time.
    await Promise.all([match.player1, match.player2].filter(Boolean).map(p =>
      writeNotification(p, "deadline_extended", { matchId, leagueId: match.leagueId, leagueName: lg.name, newDeadline: next, days: Number(additionalDays) })
    ));
  }
  // Per-league handicap override map. Set value to null to clear an override.
  async function setLeagueHandicap(leagueId, playerName, value) {
    const lg = _assertCreator(leagueId);
    const next = { ...(lg.handicaps || {}) };
    if (value == null || value === "" || Number.isNaN(value)) delete next[playerName];
    else next[playerName] = Number(value);
    await updateDoc(doc(db, "leagues", leagueId), { handicaps: next });
  }

  // ─── PLAYER MANAGEMENT (regular season only) ────────────
  // Replace one player with another. Pending matches are re-pointed to the
  // new player; completed matches stay attributed to the original. Handicap
  // and nickname overrides transfer.
  async function replacePlayer(leagueId, oldName, newName) {
    const lg = _assertCreator(leagueId);
    if (!players.some(p => p.name === newName)) { alert(`There's no player called "${newName}" yet.`); return; }
    if (lg.status !== "active") { alert("Replace only allowed during regular season."); return; }
    if (!oldName || !newName || oldName === newName) return;
    if (lg.players?.includes(newName)) { alert(`${newName} is already in this league.`); return; }
    const swapped = (lg.players || []).map(p => p === oldName ? newName : p);
    const handicaps = { ...(lg.handicaps || {}) };
    if (handicaps[oldName] != null) { handicaps[newName] = handicaps[oldName]; delete handicaps[oldName]; }
    const nicknames = { ...(lg.nicknames || {}) };
    if (nicknames[oldName]) { nicknames[newName] = nicknames[oldName]; delete nicknames[oldName]; }
    const batch = writeBatch(db);
    batch.update(doc(db, "leagues", leagueId), { players: swapped, handicaps, nicknames, ...(lg.creator === oldName ? { creator: newName } : {}) });
    leagueMatches.filter(m => m.leagueId === leagueId && m.status !== "complete" && (m.player1 === oldName || m.player2 === oldName)).forEach(m => {
      // The sub plays the match themselves, so a card the old player had
      // already turned in for it is dropped.
      const k = m.player1 === oldName ? "p1" : "p2", other = k === "p1" ? m.p2Total : m.p1Total;
      batch.update(doc(db, "leagueMatches", m.id), {
        [k === "p1" ? "player1" : "player2"]: newName,
        [k + "Total"]: null, [k + "Par"]: null, [k + "Scores"]: null, [k + "Key"]: null, status: other != null ? "in-progress" : "pending"
      });
      rounds.filter(r => r.sealedMatchId === m.id && r.player === oldName).forEach(r => batch.update(doc(db, "rounds", r.id), { sealedMatchId: null, matchType: null, hidden: false, autoHidden: false }));
    });
    await batch.commit();
    await writeNotification(newName, "league_invite", { leagueId, leagueName: lg.name, replaces: oldName });
  }

  // Add a new player mid-season. Their catch-up matches against existing
  // players are appended as new regular rounds at the end of the schedule.
  async function addPlayerMidSeason(leagueId, newName) {
    const lg = _assertCreator(leagueId);
    if (lg.status !== "active") { alert("Add only allowed during regular season."); return; }
    if (!newName || lg.players?.includes(newName)) { alert(`${newName} is already in this league.`); return; }
    if (!players.some(p => p.name === newName)) { alert(`There's no player called "${newName}" yet.`); return; }
    if ((lg.players?.length || 0) >= MAX_LEAGUE_PLAYERS) { alert(`League already at max ${MAX_LEAGUE_PLAYERS} players.`); return; }
    const existing = lg.players || [];
    const roster = [...existing, newName];
    // One catch-up match per existing player. Append each as a new round so
    // the schedule view groups them together.
    const startRound = (lg.totalRounds || 0) + 1;
    const batch = writeBatch(db);
    existing.forEach((opp, i) => batch.set(doc(collection(db, "leagueMatches")), {
      leagueId, round: startRound + i, matchNum: 1, roundType: "regular",
      player1: newName, player2: opp,
      course: null, p1Total: null, p2Total: null, p1Par: null, p2Par: null,
      p1Scores: null, p2Scores: null,
      winner: null, margin: null, status: "pending", catchUp: true,
      createdAt: Date.now()
    }));
    batch.update(doc(db, "leagues", leagueId), {
      players: roster, totalRounds: startRound + existing.length - 1
    });
    await batch.commit();
    await writeNotification(newName, "league_invite", { leagueId, leagueName: lg.name });
    await Promise.all(existing.map(p =>
      writeNotification(p, "player_added", { leagueId, leagueName: lg.name, newPlayer: newName })
    ));
  }

  // Remove a player. Policy: "forfeit" = pending matches go to the opponent,
  // "void" = pending matches are deleted entirely.
  async function removePlayerMidSeason(leagueId, name, policy = "forfeit") {
    const lg = _assertCreator(leagueId);
    if (lg.status !== "active") { alert("Remove only allowed during regular season."); return; }
    if (!lg.players?.includes(name)) return;
    const roster = (lg.players || []).filter(p => p !== name);
    if (roster.length < 2) { alert("A league needs at least two players."); return; }
    const handicaps = { ...(lg.handicaps || {}) }; delete handicaps[name];
    const nicknames = { ...(lg.nicknames || {}) }; delete nicknames[name];
    const withdrawn = [...(lg.withdrawn || []), name];
    const batch = writeBatch(db);
    batch.update(doc(db, "leagues", leagueId), { players: roster, handicaps, nicknames, withdrawn });
    leagueMatches.filter(m => m.leagueId === leagueId && m.status !== "complete" && (m.player1 === name || m.player2 === name)).forEach(m => {
      const ref = doc(db, "leagueMatches", m.id);
      if (policy === "void") batch.delete(ref);
      else batch.update(ref, { winner: m.player1 === name ? m.player2 : m.player1, margin: 0, status: "complete", forfeit: true, resultsSeenBy: [] });
    });
    await batch.commit();
    await Promise.all(roster.map(p =>
      writeNotification(p, "player_removed", { leagueId, leagueName: lg.name, removedPlayer: name, policy })
    ));
  }

  async function joinLeagueByCode(code) {
    const q2 = query(collection(db,"leagues"), where("code","==",code.toUpperCase()));
    const snap = await getDocs(q2);
    if (snap.empty) { alert("No league found with code: " + code); return; }
    const id = snap.docs[0].id;
    // Checked and joined in one step, so nobody slips in after the season starts.
    const problem = await runTransaction(db, async tx => {
      const ref = doc(db, "leagues", id); const data = (await tx.get(ref)).data();
      if (!data) return "That league is gone.";
      if (data.players?.includes(me)) return null;
      if (data.status !== "lobby") return "This league has already started!";
      if ((data.players?.length || 0) >= MAX_LEAGUE_PLAYERS) return `This league is full (${MAX_LEAGUE_PLAYERS} players max).`;
      tx.update(ref, { players: [...(data.players || []), me] });
      return null;
    });
    if (problem) { alert(problem); return; }
    setSelectedLeague(id);
  }

  async function startLeagueSeason(leagueId) {
    const mine = leagues.find(l => l.id === leagueId);
    if (!mine || mine.creator !== me) return;
    // One transaction: the whole schedule and the status flip land together, so
    // a double tap or a late joiner can't leave a half-built season.
    const problem = await runTransaction(db, async tx => {
      const ref = doc(db, "leagues", leagueId); const lg = (await tx.get(ref)).data();
      if (!lg || lg.status !== "lobby") return null;
      const fmt = LEAGUE_FORMATS[lg.players.length];
      if (!fmt) return `Need ${MIN_LEAGUE_PLAYERS}-${MAX_LEAGUE_PLAYERS} players to start`;
      const schedule = generateRRSchedule(lg.players, lg.scheduleType || "single");
      // Course-of-the-week leagues pre-fill each match's course.
      const coursesByRound = lg.courseRotation === "scheduled" ? (lg.coursesByRound || []) : null;
      const missing = coursesByRound ? schedule.findIndex((_, i) => !coursesByRound[i]) : -1;
      if (missing !== -1) return `Pick a course for week ${missing + 1} before starting.`;
      let matchNum = 0;
      schedule.forEach((week, rIdx) => week.forEach(([p1, p2]) => {
        matchNum++;
        tx.set(doc(db, "leagueMatches", `${leagueId}_m${matchNum}`), {
          leagueId, round: rIdx + 1, matchNum, roundType: "regular",
          player1: p1, player2: p2,
          course: coursesByRound ? coursesByRound[rIdx] : null, p1Total: null, p2Total: null, p1Par: null, p2Par: null,
          p1Scores: null, p2Scores: null,
          winner: null, margin: null, status: "pending",
          createdAt: Date.now()
        });
      }));
      tx.update(ref, {
        status: "active", totalRounds: schedule.length, currentRound: 1,
        formatName: fmt.name, startedAt: Date.now()
      });
      return null;
    });
    if (problem) alert(problem);
  }

  function playLeagueMatch(matchId) {
    if (activeLeagueMatch?.matchId === matchId && selCourse) { setTab("play"); return; }
    const match = leagueMatches.find(m => m.id === matchId);
    if (!match || match.status === "complete") return;
    if ((match.player1 === me && match.p1Total != null) || (match.player2 === me && match.p2Total != null)) { alert("Your card is already in for this match."); return; }
    let course = null;
    if (match.course) {
      course = findCourse(match.course);
      if (!course) { alert("Course not found: " + match.course); return; }
    }
    if (!confirmLeaveRound()) return;
    // Honor league-level config (hole count, course-of-the-week).
    const lg = leagues.find(l => l.id === match.leagueId);
    initRound({
      course, players: [me], holes: lg?.holeCount === 9 ? 9 : 18, nt: match.nineType || "front", hide: true,
      match: { matchId: match.id, leagueId: match.leagueId, isChampionship: match.roundType === "F", roundType: match.roundType, lockCourse: !!match.course, lockNine: !!match.nineType }
    });
  }
  const findCourse = name => allCourses.find(c => c.name === name);
  // Both players have to play the same holes, so whoever tees off first fixes
  // the course (and which nine) for the match. Returns false if play can't start.
  async function claimMatch() {
    let r;
    try {
      r = await Promise.race([runTransaction(db, async tx => {
        const ref = doc(db, "leagueMatches", activeLeagueMatch.matchId); const m = (await tx.get(ref)).data();
        if (!m) return { stop: "This match is no longer in the league." };
        const mine = [["player1", "p1Total"], ["player2", "p2Total"]].filter(([k]) => roundPlayers.includes(m[k]));
        if (!mine.length) return {};
        if (m.status === "complete") return { stop: "This match has already been decided." };
        if (mine.some(([, t]) => m[t] != null)) return { stop: "A card is already in for this match." };
        if (m.course && m.course !== selCourse.name) return { course: m.course };
        if (holeCount === 9 && m.nineType && m.nineType !== nineType) return { nine: m.nineType };
        if (!m.course || (holeCount === 9 && !m.nineType)) tx.update(ref, { course: selCourse.name, ...(holeCount === 9 ? { nineType } : {}) });
        return {};
      }), new Promise(res => setTimeout(() => res({}), 6000))]);
    } catch (e) { r = {}; } // offline: play on, saving checks again
    if (r.stop) { alert(r.stop); return false; }
    if (r.course) {
      const c = findCourse(r.course);
      alert(`Your opponent already teed off at ${r.course}, so that's the course for this match.`);
      if (c) { setSelCourse(c); setActiveLeagueMatch(a => ({ ...a, lockCourse: true })); }
      return false;
    }
    if (r.nine) {
      alert(`Your opponent played the ${r.nine} 9, so this match is the ${r.nine} 9.`);
      setNineType(r.nine); setActiveLeagueMatch(a => ({ ...a, lockNine: true }));
      return false;
    }
    setActiveLeagueMatch(a => a && ({ ...a, lockCourse: true, lockNine: true }));
    return true;
  }

  async function revealMatchResults(matchId) {
    const match = leagueMatches.find(m => m.id === matchId);
    if (!match || match.status !== "complete") return;
    const seen = match.resultsSeenBy || [];
    if (seen.includes(me)) return;
    // arrayUnion so two finalists tapping reveal at the same moment don't
    // race-overwrite each other's flag.
    await updateDoc(doc(db, "leagueMatches", matchId), { resultsSeenBy: arrayUnion(me) });
  }

  // ─── COURSE CREATOR ────────────────────────────────────
  function resetCreator(){setCcName("");setCcLevel("Medium");setCcTournament("");setCcHoles(Array.from({length:18},(_,i)=>({num:i+1,par:4,rangeMin:10,rangeMax:12})));setCcNine(0);}
  const CC_RANGE={3:[5,6],4:[10,12],5:[16,18]};
  // Changing par swaps in that par's usual range, unless you've typed your own.
  function setCcHolePar(idx,par){setCcHoles(prev=>{const n=[...prev];const h=n[idx],d=CC_RANGE[h.par];const untouched=+h.rangeMin===d[0]&&+h.rangeMax===d[1];n[idx]={...h,par,...(untouched?{rangeMin:CC_RANGE[par][0],rangeMax:CC_RANGE[par][1]}:{})};return n;});}
  // Kept as typed; saveCreatedCourse checks the numbers.
  function setCcHoleRange(idx,field,val){setCcHoles(prev=>{const n=[...prev];n[idx]={...n[idx],[field]:val.replace(/[^0-9]/g,"").slice(0,2)};return n;});}
  const courseNameTaken=name=>[...allCourses,...PGA_EVENTS].some(c=>c.name.toLowerCase()===name.trim().toLowerCase());
  async function saveCreatedCourse(){
    if(!ccName.trim()||savingRef.current)return;
    if(courseNameTaken(ccName)){alert(`There's already a course called "${ccName.trim()}". Records are kept by name, so pick a different one.`);return;}
    for(const h of ccHoles){
      const lo=parseInt(h.rangeMin,10),hi=parseInt(h.rangeMax,10),cap=(h.par-2)*9;
      const bad=!lo||!hi?"needs both range numbers":lo>hi?`has its range backwards (${lo}-${hi})`:hi>cap?`can't go past ${cap}: a par ${h.par} leaves ${h.par-2} slide${h.par===3?"":"s"} of up to 9 before the putts`:null;
      if(bad){setCcNine(h.num>9?1:0);alert(`Hole ${h.num} ${bad}.`);return;}
    }
    const holes=ccHoles.map(h=>({num:h.num,par:h.par,range:[parseInt(h.rangeMin,10),parseInt(h.rangeMax,10)]}));
    savingRef.current=true;
    try{await saveCoursetoDB({name:ccName.trim(),level:ccLevel,holes,tournament:ccTournament.trim()});setCreating(false);resetCreator();}
    catch(e){alert("Couldn't save the course: "+e.message);}finally{savingRef.current=false;}
  }
  // Course-generator preview state: generated course held here so the user
  // can rename it (or regenerate) before it's written to Firestore.
  const[pendingGenCourse,setPendingGenCourse]=useState(null);
  const[pendingGenName,setPendingGenName]=useState("");
  function handleGenerate(diff){
    const en=[...allCourses.map(c=>c.name),...PGA_EVENTS.map(c=>c.name)];
    const course=generateCourse(diff,en);
    setPendingGenCourse(course);
    setPendingGenName(course.name);
  }
  async function confirmGeneratedCourse(){
    if(!pendingGenCourse||savingRef.current)return;
    const finalName=(pendingGenName||"").trim()||pendingGenCourse.name;
    if(courseNameTaken(finalName)){alert(`There's already a course called "${finalName}". Pick a different name.`);return;}
    if(!confirmLeaveRound())return;
    const finalCourse={...pendingGenCourse,name:finalName};
    savingRef.current=true;
    try{
      const id=await saveCoursetoDB(finalCourse);
      setPendingGenCourse(null);setPendingGenName("");
      initRound({course:{...finalCourse,id,generated:true}});
    }catch(e){alert("Couldn't save the course: "+e.message);}finally{savingRef.current=false;}
  }
  function regeneratePendingCourse(){
    if(!pendingGenCourse)return;
    const en=[...allCourses.map(c=>c.name),...PGA_EVENTS.map(c=>c.name)];
    const next=generateCourse(pendingGenCourse.level,en);
    setPendingGenCourse(next);setPendingGenName(next.name);
  }
  // Add a hand-curated famous course to the user's library. Idempotent —
  // if the course is already there (by name), bail.
  async function addFamousCourse(course) {
    if (allCourses.some(c => c.name === course.name)) return;
    await saveCoursetoDB({ name: course.name, level: course.level, holes: course.holes, tournament: course.location || "" });
  }

  // ─── PLAY FUNCTIONS ────────────────────────────────────
  // Every way into the Play tab goes through here, so nothing (nine, handicaps,
  // league match, live room…) leaks from the previous round.
  function initRound({course=null,players:ps=[],holes=18,nt="front",hide=false,tourney=null,match=null,go=true,keepDraft=false}={}){
    if(!keepDraft)clearDraft();
    setRoundKey(newRoundKey());setSelCourse(course);setRoundPlayers(ps);
    setAllScores(Object.fromEntries(ps.map(p=>[p,Array(18).fill(null)])));
    setAllShotLogs(Object.fromEntries(ps.map(p=>[p,Array.from({length:18},()=>[])])));
    setQuickPutts({});setHoleState({});setSavedHoleStates({});setPlayMode("setup");setCurHole(0);setCurPlayerIdx(0);setNine(0);setShowScorecard(false);
    setHoleCount(holes);setNineType(nt);setHideScores(hide);setUseHdcp(false);setHdcps({});
    setActiveTourney(tourney);setActiveLeagueMatch(match);setLiveId(null);setLiveData(null);
    if(go)setTab("play");
  }
  function confirmLeaveRound(){
    if(!hasProgress)return true;
    if(!confirm(`You have a round going at ${selCourse.name}. Leave it? Any scores you haven't saved will be lost.`))return false;
    if(liveId)leaveLive();
    return true;
  }
  function quitRound(){if(!confirmLeaveRound())return;const lg=!!activeLeagueMatch;initRound({go:false});if(lg)setTab("league");}
  // Someone stopped part way: leave their card out so everyone else can save.
  function dropPlayer(p){
    if(!confirm(`Leave ${p} out of this round? Their scores will be cleared.`))return;
    setAllScores(s=>({...s,[p]:Array(18).fill(null)}));setAllShotLogs(l=>({...l,[p]:Array.from({length:18},()=>[])}));
    setSavedHoleStates(hs=>Object.fromEntries(Object.entries(hs).map(([h,st])=>[h,{...st,[p]:emptyHole()}])));setHoleState(st=>({...st,[p]:emptyHole()}));
  }
  function startRound(course){if(confirmLeaveRound())initRound({course});}
  // Picking from the Play tab's list. In a league match only the course changes.
  function pickCourse(course){if(activeLeagueMatch)setSelCourse(course);else initRound({course});}
  function switchPlayer(){
    if(hasProgress&&!confirm("Switch player? Your round stays on this phone, and you can pick it up when you switch back."))return;
    initRound({go:false,keepDraft:true});setDraftPrompt(null);setNotifications([]);setMe("");setTab("home");
  }
  function addToRound(name){if(!name||roundPlayers.includes(name))return;setRoundPlayers(p=>[...p,name]);setAllScores(s=>({...s,[name]:Array(18).fill(null)}));setAllShotLogs(s=>({...s,[name]:Array.from({length:18},()=>[])}));}
  async function startPlay(mode){
    if(!roundPlayers.length||!selCourse||isSpectator)return;
    if(activeLeagueMatch&&!(await claimMatch()))return;
    if(mode==="quick"){setNine(0);setPlayMode("quick");return;}
    setPlayMode("holes");navigateToHole(firstHole);
  }

  function recordShot(player,value){
    if(isSpectator)return;
    if(isLive&&liveScoreMode==="self"&&player!==me)return;
    setHoleState(prev=>{
      const was=prev[player]||emptyHole();const ps={...was,shots:[...was.shots]};const hole=selCourse.holes[curHole];if(ps.done)return prev;
      if(value==="HOLEOUT"){ps.holeOut=true;ps.done=true;ps.score=ps.shots.filter(s=>s.type==="slide"||s.type==="OB").length+1;ps.shots.push({type:"holeout",val:"Hole Out!"});return{...prev,[player]:ps};}
      if(ps.onGreen){if(value==="MADE"){ps.putts+=1;ps.shots.push({type:"putt",val:"Made"});ps.done=true;ps.score=ps.shots.filter(s=>s.type==="slide"||s.type==="OB").length+ps.putts;}else{ps.putts+=1;ps.shots.push({type:"putt",val:"Miss"});}}
      else{if(value==="OB"){ps.shots.push({type:"OB",val:0});}else{const num=parseInt(value);const isOver=ps.total>hole.range[1];if(isOver){ps.total-=num;ps.shots.push({type:"slide",val:num,dir:"sub"});}else{ps.total+=num;ps.shots.push({type:"slide",val:num,dir:"add"});}
        // Mandatory-number rule: "onGreen" requires both in-range AND the
        // mustHit zone to have been used during this hole.
        const inRange=ps.total>=hole.range[0]&&ps.total<=hole.range[1];
        const mustOk=!hole.mustHit||ps.shots.some(s=>s.type==="slide"&&s.val===hole.mustHit);
        if(inRange&&mustOk)ps.onGreen=true;}}
      return{...prev,[player]:ps};
    });
  }
  function undoShot(player){
    if(isSpectator)return;if(isLive&&liveScoreMode==="self"&&player!==me)return;
    setHoleState(prev=>{
      const was=prev[player]||emptyHole();const ps={...was,shots:[...was.shots]};if(!ps.shots.length)return prev;
      if(ps.done){ps.done=false;ps.score=null;}
      const last=ps.shots.pop();
      if(last.type==="holeout"){ps.holeOut=false;}
      else if(last.type==="putt")ps.putts-=1;
      else if(last.type==="slide"){if(last.dir==="sub")ps.total+=last.val;else ps.total-=last.val;const hole=selCourse.holes[curHole];const inRange=ps.total>=hole.range[0]&&ps.total<=hole.range[1];const mustOk=!hole.mustHit||ps.shots.some(s=>s.type==="slide"&&s.val===hole.mustHit);ps.onGreen=inRange&&mustOk;}
      return{...prev,[player]:ps};
    });
  }
  // Returns the new savedHoleStates map so callers that immediately navigate
  // can read the just-saved state without waiting for setState to flush.
  // Without this, goToPrevHole/finishHole read stale savedHoleStates and
  // re-init the destination hole, wiping any data that was there.
  function saveCurrentHole(){
    const nextSaved={...savedHoleStates,[curHole]:{...holeState}};
    setSavedHoleStates(nextSaved);
    // Only a finished hole gets a score. A hole with no shots recorded keeps
    // what's there (it may have come from Quick Score) unless its shots were undone.
    setAllScores(prev=>{const ns={...prev};scorers.forEach(p=>{const hs=holeState[p]||emptyHole();const sc=[...(ns[p]||Array(18).fill(null))];if(hs.shots.length)sc[curHole]=hs.done?hs.score:null;else if(allShotLogs[p]?.[curHole]?.length)sc[curHole]=null;ns[p]=sc;});return ns;});
    setAllShotLogs(prev=>{const ns={...prev};scorers.forEach(p=>{ns[p]=[...(ns[p]||Array.from({length:18},()=>[]))];ns[p][curHole]=[...(holeState[p]?.shots||[])];});return ns;});
    return nextSaved;
  }
  function navigateToHole(targetHole, savedOverride){
    setCurHole(targetHole);
    if(isLive&&liveScoreMode==="self"){const myIdx=roundPlayers.indexOf(me);setCurPlayerIdx(myIdx>=0?myIdx:0);}
    const saved=(savedOverride||savedHoleStates)[targetHole]||{};
    setHoleState(Object.fromEntries(roundPlayers.map(p=>[p,saved[p]||emptyHole()])));
  }
  function finishHole(){
    // Players with nothing recorded all round are just watching.
    const open=scorers.filter(p=>{const hs=holeState[p];if(hs?.done)return false;if(!hs?.shots.length&&allScores[p]?.[curHole]!=null&&!allShotLogs[p]?.[curHole]?.length)return false;return curHole===firstHole||hs?.shots.length||anyScore(p);});
    if(open.length&&!confirm(`Hole ${curHole+1} isn't finished for ${open.join(", ")}. Move on without a score? You can come back to it before saving.`))return;
    const next=saveCurrentHole();if(curHole<lastHole)navigateToHole(curHole+1,next);else setPlayMode("review");
  }
  function goToPrevHole(){if(curHole<=firstHole)return;const next=saveCurrentHole();navigateToHole(curHole-1,next);}
  // From the review screen back to scoring, at a given hole.
  function editHole(h){
    if(Object.keys(savedHoleStates).length){navigateToHole(h);setPlayMode("holes");}
    else{setNine(h>8?1:0);setPlayMode("quick");}
  }

  // Record cards on a league match. `cards` = {player:{scores,total,par}}. The
  // match is read fresh inside the transaction, so when both players save at
  // once the second one always sees the first and the result is worked out.
  // Throws with .closed when the round can't count for the match any more.
  async function saveMatchCards(matchId,cards){
    const lg=leagues.find(l=>l.id===activeLeagueMatch.leagueId);
    return runTransaction(db,async tx=>{
      const closed=msg=>{const e=new Error(msg);e.closed=true;return e;};
      const ref=doc(db,"leagueMatches",matchId);const snap=await tx.get(ref);
      if(!snap.exists())throw closed("This match is no longer in the league.");
      const m={id:snap.id,...snap.data()};
      const mine=[["p1",m.player1],["p2",m.player2]].filter(([,p])=>cards[p]);
      const res={match:m,players:mine.map(([,p])=>p),first:[],updates:{}};
      if(!mine.length)return res;// not in this match: just a regular round
      if(mine.every(([k])=>m[k+"Key"]===roundKey))return res;// retry of a save that went through
      if(m.status==="complete")throw closed("This match has already been decided.");
      const dup=mine.find(([k])=>m[k+"Total"]!=null&&m[k+"Key"]!==roundKey);
      if(dup)throw closed(`${dup[1]} already has a card in for this match.`);
      if(m.course&&m.course!==selCourse.name)throw closed(`This match is being played at ${m.course}.`);
      if(holeCount===9&&m.nineType&&m.nineType!==nineType)throw closed(`This match is being played on the ${m.nineType} 9.`);
      const u=res.updates;u.course=selCourse.name;if(holeCount===9)u.nineType=nineType;
      mine.forEach(([k,p])=>{u[k+"Total"]=cards[p].total;u[k+"Par"]=cards[p].par;u[k+"Scores"]=cards[p].scores;u[k+"Key"]=roundKey;res.first.push(p);});
      const now={...m,...u};
      if(now.p1Total!=null&&now.p2Total!=null){
        const hcp=p=>lg?.useHandicapScoring?leagueHandicap(lg,p,rounds,m.id):null;
        Object.assign(u,{status:"complete",resultsSeenBy:[]},matchResult(now,!!lg?.useHandicapScoring,hcp(m.player1),hcp(m.player2)));
      }else u.status="in-progress";
      tx.update(ref,u);
      return res;
    });
  }

  async function saveRound(){
    if(savingRef.current)return;
    const savers=scorers.filter(anyScore);
    if(!savers.length){alert(isSpectator?"The scorekeeper saves this round for everyone.":"There are no scores to save yet.");return;}
    const open=savers.filter(p=>missingHoles(p).length);
    if(open.length){alert("Every hole needs a score before you can save.\n\n"+open.map(p=>`${p}: hole ${missingHoles(p).map(h=>h+1).join(", ")}`).join("\n"));return;}
    savingRef.current=true;setSaving(true);
    // Without a signal the save waits and goes through by itself once it's back.
    const slow=setTimeout(()=>setSaving("slow"),6000);
    try{
      const playedHoles=selCourse.holes.slice(firstHole,lastHole+1);
      const totalPar=playedHoles.reduce((s,h)=>s+h.par,0);
      const cards=Object.fromEntries(savers.map(p=>[p,{scores:cardOf(p),total:sum(cardOf(p)),par:totalPar}]));

      // ─── LEAGUE MATCH ── first, because it decides how the rounds are tagged.
      let match=null;
      if(activeLeagueMatch){
        try{match=await saveMatchCards(activeLeagueMatch.matchId,cards);}
        catch(e){if(!e.closed)throw e;if(!confirm(e.message+"\n\nSave this as a regular round instead?"))return;}
      }
      const inMatch=p=>!!match?.players.includes(p);

      // ─── ROUNDS ──
      for(const p of savers){
        const{scores,total}=cards[p];const hd=useHdcp?(hdcps[p]||null):null;
        const playedLogs=(allShotLogs[p]||[]).slice(firstHole,lastHole+1);
        // Putts come from the shot log when there is one, else from the total
        // typed in on the review screen.
        const hasShots=playedLogs.some(h=>h&&h.length>0);
        const typed=quickPutts[p];
        const putts=hasShots?playedLogs.reduce((n,h)=>n+(h||[]).filter(x=>x.type==="putt").length,0):typed!=null&&typed!==""?Number(typed):null;
        // Firestore doesn't support nested arrays — convert to map {0: [...shots], 1: [...shots]}
        const shotLogs=hasShots?Object.fromEntries(playedLogs.map((h,i)=>[String(i),h||[]])):null;
        const hidden=activeLeagueMatch?inMatch(p)&&hideScores:hideScores;
        const id=roundDocId(roundKey,p);
        await setDoc(doc(db,"rounds",id),{
          player:p,course:selCourse.name,courseLevel:selCourse.level||null,date:todayStr(),
          scores,total,par:totalPar,diff:total-totalPar,holeInOnes:countHIO(scores),
          holesPlayed:holeCount,holeCount,nineType:holeCount===9?nineType:null,
          hidden,autoHidden:hidden&&inMatch(p),hdcp:hd,adjTotal:hd?total-hd:null,
          sealedMatchId:inMatch(p)?match.match.id:null,
          matchType:inMatch(p)?(match.match.roundType==="F"?"championship":match.match.roundType==="regular"?"league":"playoff"):activeTourney?"pga":null,
          // Par-3 rounds are excluded from handicap/aggregate stats but kept
          // visible in Recent Rounds and per-course leaderboards.
          par3:!!selCourse.par3,shotLogs,totalPutts:putts,courseHoles:playedHoles,createdAt:Date.now()
        });
        if(activeTourney){
          // hdcp/adjusted totals aren't stored per round: tBoard works them out
          // from the player's current entry, so an update applies to all rounds.
          const rd=nextTourneyRound(activeTourney.key,p,id);
          if(rd<=4)await setDoc(doc(db,"pgaTourneys",id),{tournamentId:activeTourney.key,player:p,round:rd,scores,total,par:totalPar,holeInOnes:countHIO(scores),date:todayStr(),createdAt:Date.now()});
        }
      }

      // Everything is stored. From here on, problems mustn't look like a failed save.
      if(match?.first.length){
        const m=match.match;const info={matchId:m.id,leagueId:m.leagueId,leagueName:leagues.find(l=>l.id===m.leagueId)?.name||"League",roundType:m.roundType};
        const pair=[m.player1,m.player2].filter(Boolean);
        if(match.updates.status==="complete")pair.forEach(p=>writeNotification(p,"results_unlocked",info));
        else pair.filter(p=>!match.first.includes(p)).forEach(p=>writeNotification(p,"your_turn",{...info,opponent:match.first[0]}));
      }
      if(isLive){
        // Self-scoring rooms close once everyone's card is saved.
        if(liveScoreMode==="self")syncMyScores().then(()=>updateDoc(doc(db,"liveRounds",liveId),{saved:arrayUnion(me),...(liveData.players.every(p=>p===me||(liveData.saved||[]).includes(p))?{status:"finished"}:{})})).catch(()=>{});
        else syncMyScores();
        leaveLive(true);
      }

      // ─── COURSE RECORD (18 holes) ── not for league or hidden rounds, whose
      // scores would leak; those surface once the match is revealed.
      const dest=activeTourney?"home":activeLeagueMatch?"league":"leaderboard";
      const old=courseRecords[selCourse.name];
      const best=holeCount===18&&!activeLeagueMatch&&!hideScores?savers.map(p=>({player:p,total:cards[p].total})).sort((a,b)=>a.total-b.total)[0]:null;
      const record=best&&(!old||best.total<old.total)?best:null;
      if(record)[...new Set(rounds.filter(r=>r.course===selCourse.name&&r.player!==record.player).map(r=>r.player))].forEach(p=>
        writeNotification(p,"course_record",{course:selCourse.name,player:record.player,score:record.total,par:totalPar,oldScore:old?.total||null}));

      initRound({go:false});
      setLbHoleFilter(holeCount);
      if(activeTourney)setShowTourney(true);
      if(record)setNewRecordInfo({player:record.player,course:selCourse.name,newScore:record.total,newPar:totalPar,oldRecord:old||null,navigateTo:dest});
      setTab(dest);
    }catch(e){alert("Your round wasn't saved: "+e.message+"\n\nIt's still here. Check your connection and tap Save again.");console.error(e);}
    finally{clearTimeout(slow);savingRef.current=false;setSaving(false);}
  }

  function dismissRecord() { setNewRecordInfo(null); }

  function parseScoreInput(val){
    if(val==="" || val==null) return null;
    const n=parseInt(val,10);
    if(Number.isNaN(n)) return null;
    return Math.max(1, Math.min(15, n));
  }
  function setQuickScore(player,hole,val){setAllScores(s=>{const ns={...s};ns[player]=[...(ns[player]||Array(18).fill(null))];ns[player][hole]=parseScoreInput(val);return ns;});
    // A typed score replaces anything recorded shot by shot on that hole.
    if(allShotLogs[player]?.[hole]?.length){setAllShotLogs(l=>({...l,[player]:l[player].map((h,i)=>i===hole?[]:h)}));setSavedHoleStates(h=>h[hole]?{...h,[hole]:{...h[hole],[player]:emptyHole()}}:h);}}
  function getRunningScore(player){
    const sc=allScores[player]||Array(18).fill(null);const thru=curHole;
    const completed=sc.slice(0,thru).reduce((s,v)=>s+(v||0),0);
    const parThru=selCourse.holes.slice(0,thru).reduce((s,h)=>s+h.par,0);
    return{total:completed,par:parThru,thru};
  }

  // ─── FEATURE FUNCTIONS ─────────────────────────────────
  function openRoundDetail(round) {
    // Normalize shotLogs: convert map format {"0":[...],"1":[...]} to array format [[...],[...]]
    const normalized = {...round};
    if(round.shotLogs && !Array.isArray(round.shotLogs)){
      const hc = round.holeCount || round.holesPlayed || 18;
      normalized.shotLogs = Array.from({length:hc},(_,i)=>round.shotLogs[String(i)]||[]);
    }
    setDetailRound(normalized); setEditingRound(false); setEditScores(null); setShareOverlay(false);
  }
  function closeRoundDetail() { setDetailRound(null); setEditingRound(false); setEditScores(null); setShareOverlay(false); }
  function openPlayerProfile(name) { setProfilePlayer(name); }
  function closePlayerProfile() { setProfilePlayer(null); }
  // Merge two player profiles into one. All rounds, league matches,
  // notifications, and league memberships attributed to `fromName` are
  // re-attributed to `toName`. The fromName player doc is deleted.
  // Surfaced in the profile overlay when viewing your own profile, so
  // anyone who accidentally signed in twice can fold their duplicate
  // back into themselves. Big multi-doc write but well within free tier.
  async function mergePlayer(fromName, toName) {
    if (!fromName || !toName || fromName === toName) return;
    if (leagues.some(l => l.status !== "complete" && l.players?.includes(fromName) && l.players.includes(toName))) { alert(`${fromName} and ${toName} are both in the same league, so they can't be merged while it's running.`); return; }
    const typed = prompt(`This moves ALL of ${fromName}'s rounds, league matches and notifications to ${toName} and deletes ${fromName}. It can't be undone.\n\nOnly do this if they're both you. Type ${fromName} to confirm:`);
    if (typed == null) return;
    if (typed.trim().toLowerCase() !== fromName.trim().toLowerCase()) { alert("The name didn't match, so nothing was changed."); return; }
    try {
      // Rounds
      const ridUpdates = rounds.filter(r => r.player === fromName).map(r =>
        updateDoc(doc(db, "rounds", r.id), { player: toName }));
      await Promise.all(ridUpdates);
      // League matches — player1/player2/winner string fields
      const matchUpdates = leagueMatches.filter(m =>
        m.player1 === fromName || m.player2 === fromName || m.winner === fromName
      ).map(m => {
        const u = {};
        if (m.player1 === fromName) u.player1 = toName;
        if (m.player2 === fromName) u.player2 = toName;
        if (m.winner === fromName) u.winner = toName;
        if (m.resultsSeenBy?.includes(fromName)) u.resultsSeenBy = [...new Set(m.resultsSeenBy.map(p => p === fromName ? toName : p))];
        return updateDoc(doc(db, "leagueMatches", m.id), u);
      });
      await Promise.all(matchUpdates);
      // Notifications (recipient field)
      const notifSnap = await getDocs(query(collection(db, "notifications"), where("recipient", "==", fromName)));
      await Promise.all(notifSnap.docs.map(d => updateDoc(d.ref, { recipient: toName })));
      // Leagues — players array, handicaps map, nicknames map
      const lgUpdates = leagues.filter(lg => lg.players?.includes(fromName) || lg.handicaps?.[fromName] != null || lg.nicknames?.[fromName] != null);
      for (const lg of lgUpdates) {
        const u = {};
        if (lg.creator === fromName) u.creator = toName;
        if (lg.champion === fromName) u.champion = toName;
        if (lg.players?.includes(fromName)) {
          const newPlayers = lg.players.map(p => p === fromName ? toName : p);
          // Dedup if toName was already in the league.
          u.players = [...new Set(newPlayers)];
        }
        if (lg.handicaps && lg.handicaps[fromName] != null) {
          const h = { ...lg.handicaps };
          if (h[toName] == null) h[toName] = h[fromName];
          delete h[fromName];
          u.handicaps = h;
        }
        if (lg.nicknames && lg.nicknames[fromName]) {
          const n = { ...lg.nicknames };
          if (!n[toName]) n[toName] = n[fromName];
          delete n[fromName];
          u.nicknames = n;
        }
        await updateDoc(doc(db, "leagues", lg.id), u);
      }
      // PGA tourney entries
      const pgaSnap = await getDocs(query(collection(db, "pgaTourneys"), where("player", "==", fromName)));
      await Promise.all(pgaSnap.docs.map(d => updateDoc(d.ref, { player: toName })));
      // Delete the source player doc
      const oldDocs = await getDocs(query(collection(db, "players"), where("name", "==", fromName)));
      await Promise.all(oldDocs.docs.map(d => deleteDoc(d.ref)));
      alert(`Merged. ${fromName}'s data is now under ${toName}.`);
      // Drop back to root so any stale state from the merged player clears.
      closePlayerProfile();
    } catch (e) {
      alert("Merge failed: " + e.message);
    }
  }

  // ─── EDIT ROUND (Feature 10) ───────────────────────────
  async function saveEditedRound() {
    if (!detailRound || !editScores || savingRef.current) return;
    if (editScores.some(v => v == null)) { alert("Every hole needs a score."); return; }
    const newTotal = sum(editScores);
    const newDiff = newTotal - detailRound.par;
    const newHolesPlayed = editScores.length;
    const newHIO = countHIO(editScores);

    let newShotLogs = detailRound.shotLogs ? [...detailRound.shotLogs] : null;
    let newTotalPutts = detailRound.totalPutts;
    if (newShotLogs) {
      (detailRound.scores||[]).forEach((orig, i) => {
        if (orig !== editScores[i]) newShotLogs[i] = [];
      });
      newTotalPutts = newShotLogs.reduce((sum, holeLogs) =>
        sum + (holeLogs || []).filter(s => s.type === "putt").length, 0) || null;
    }
    const newAdjTotal = detailRound.hdcp ? newTotal - detailRound.hdcp : null;

    const match = detailRound.sealedMatchId ? leagueMatches.find(m => m.id === detailRound.sealedMatchId) : null;
    const slot = match?.player1 === detailRound.player ? "p1" : match?.player2 === detailRound.player ? "p2" : null;
    if (slot && !confirm("This round is part of a league match. Editing will update the match result. Continue?")) return;

    // Convert shotLogs back to map format for Firestore
    let shotLogsForSave = null;
    if (newShotLogs) {
      const hasAny = newShotLogs.some(h => h && h.length > 0);
      if (hasAny) {
        shotLogsForSave = {};
        newShotLogs.forEach((shots, i) => { shotLogsForSave[String(i)] = shots || []; });
      }
    }

    const batch = writeBatch(db);
    batch.update(doc(db, "rounds", detailRound.id), {
      scores: editScores, total: newTotal, diff: newDiff,
      holesPlayed: newHolesPlayed, holeInOnes: newHIO,
      shotLogs: shotLogsForSave, totalPutts: newTotalPutts,
      adjTotal: newAdjTotal
    });
    if (slot) {
      const u = { [slot + "Total"]: newTotal, [slot + "Scores"]: editScores };
      if (match.status === "complete" && !match.forfeit && match.p1Total != null && match.p2Total != null) {
        // Same handicaps as when it was decided, so only the edit moves the result.
        const h = k => match.handicapApplied && match[k + "Adj"] != null ? match[k + "Total"] - match[k + "Adj"] : null;
        const res = matchResult({ ...match, ...u }, !!match.handicapApplied, h("p1"), h("p2"));
        if (match.suddenDeath) { if (res.winner === "Tie") res.winner = match.winner; else res.suddenDeath = false; }
        const flipped = res.winner !== match.winner;
        if ((flipped || match.roundType === "regular") && !rollbackInto(batch, match) && flipped) { alert("This would change who won, and the next playoff round has already started. Nothing was changed."); return; }
        // New winner → both players get to reveal it again.
        Object.assign(u, res, flipped ? { resultsSeenBy: [] } : {});
      }
      batch.update(doc(db, "leagueMatches", match.id), u);
    }
    savingRef.current = true;
    try { await batch.commit(); } catch (e) { alert("Couldn't save the changes: " + e.message); return; } finally { savingRef.current = false; }

    setEditingRound(false); setEditScores(null); setDetailRound(null);
  }

  // ─── SHARE CARD (Feature 17) ──────────────────────────
  async function generateShareCard() {
    const el = shareRef.current;
    if (!el) return;
    try {
      const html2canvas = (await import("html2canvas")).default;
      const canvas = await html2canvas(el, { backgroundColor: "#1a2a1a", scale: 2 });
      canvas.toBlob(async (blob) => {
        if (!blob) return;
        const file = new File([blob], 'slideGolf-scorecard.png', { type: 'image/png' });
        if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
          try { await navigator.share({ files: [file], title: 'Slide Golf Scorecard' }); } catch(e) {}
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url; a.download = 'slideGolf-scorecard.png';
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          URL.revokeObjectURL(url);
        }
      }, 'image/png');
    } catch(e) { alert("Error generating card: " + e.message); }
  }

  // ─── LOADING / LOGIN ──────────────────────────────────
  if(!loaded)return<div style={{background:C.bg,minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center"}}><div style={{color:C.greenLt,fontSize:18}}>Loading Slide Golf...</div></div>;
  // While Auth resolves on first load show a quick splash so we don't
  // flash the auth screen at someone who's already signed in.
  if (!authReady) {
    return (
      <div style={{background:C.bg,minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",color:C.muted,fontSize:13}}>
        ⛳ Loading…
      </div>
    );
  }
  // No player picked yet — inline picker (auth is temporarily disabled).
  if (!me) {
    return (
      <div style={{background:C.bg,minHeight:"100vh",fontFamily:"'Segoe UI',system-ui,sans-serif",color:C.text}}>
        <div style={{background:C.headerBg,padding:"14px 20px",borderBottom:`2px solid ${C.green}`,display:"flex",alignItems:"center",gap:12}}>
          <div style={{width:34,height:34,borderRadius:"50%",background:C.accent,border:`2px solid ${C.greenLt}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15}}>⛳</div>
          <div>
            <div style={{fontWeight:700,fontSize:17,letterSpacing:2,textTransform:"uppercase"}}>Slide Golf</div>
            <div style={{fontSize:10,color:C.muted,letterSpacing:1}}>LEAGUE TRACKER</div>
          </div>
        </div>
        <div style={{maxWidth:420,margin:"0 auto",padding:24,display:"flex",flexDirection:"column",gap:14}}>
          <div style={{textAlign:"center",padding:"16px 0 4px"}}>
            <div style={{fontSize:22,fontWeight:700}}>Who's playing?</div>
            <div style={{color:C.muted,fontSize:12,marginTop:6}}>Pick yourself from the list, or add a new player.</div>
          </div>
          <div style={{background:C.card,borderRadius:12,padding:14,border:`1px solid ${C.border}`,display:"flex",flexDirection:"column",gap:8}}>
            {(players||[]).slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>(
              <button key={p.id} onClick={()=>setMe(p.name)} style={{...btnS(false),padding:"10px 12px",textAlign:"left",fontSize:14}}>{p.name}</button>
            ))}
            {!players.length&&<div style={{color:C.muted,fontSize:12,textAlign:"center",padding:8}}>No players yet — add one below.</div>}
          </div>
          <div style={{background:C.card,borderRadius:12,padding:14,border:`1px solid ${C.border}`,display:"flex",flexDirection:"column",gap:8}}>
            <div style={{fontSize:11,color:C.muted}}>Add new player</div>
            <div style={{display:"flex",gap:8}}>
              <input id="sg-new-player" value={newPlayer} onChange={e=>setNewPlayer(e.target.value)} maxLength={30} placeholder="Your name" style={{...inputS,flex:1}} onKeyDown={e=>{if(e.key==="Enter")pickNewPlayer();}}/>
              <button onClick={pickNewPlayer} disabled={!cleanName(newPlayer)} style={{...btnS(true),opacity:cleanName(newPlayer)?1:0.5}}>Add</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ─── COMPUTED VALUES ───────────────────────────────────
  const playerNames=players.map(p=>p.name);
  const champFps=championshipFingerprints(leagueMatches);
  const modeMatch=r=>statsMode==="league"?isLeagueRound(r,champFps):statsMode==="regular"?!isLeagueRound(r,champFps):true;
  const lvlMatch=r=>lvlFilter==="all"||r.courseLevel===lvlFilter;
  const computeStatsFor=(holeCount)=>playerNames.map(name=>{
    // Par-3 rounds are excluded from aggregate stats per design — they're
    // tracked separately and shouldn't drag down a player's handicap.
    const pr=rounds.filter(r=>r.player===name&&roundHoleCount(r)===holeCount&&!r.par3&&isCompleteRound(r)&&modeMatch(r)&&lvlMatch(r));
    const unsealed=pr.filter(r=>!isRoundSealed(r,leagueMatches,me));
    const hcp=calcHandicap(unsealed);
    const best=unsealed.length?Math.min(...unsealed.map(r=>r.total)):null;
    const avg=unsealed.length?Math.round(unsealed.reduce((s,r)=>s+r.total,0)/unsealed.length*10)/10:null;
    const hio=unsealed.reduce((s,r)=>s+(r.holeInOnes||countHIO(r.scores)||0),0);
    return{name,rounds:unsealed.length,handicap:hcp,best,avg,holeInOnes:hio};
  }).sort((a,b)=>(a.handicap??999)-(b.handicap??999));
  const playerStats=computeStatsFor(18);
  const playerStats9=computeStatsFor(9);
  const courseRecords = computeCourseRecords(rounds, leagueMatches, me);
  const pgaThisWeek=getPGACourse();const nextPGA=pgaThisWeek?null:getNextPGA();
  const tId=pgaThisWeek?.start;const curTE=tId?tEntries.filter(e=>e.tournamentId===tId):[];
  const tJoined=[...new Set(curTE.map(e=>e.player))];const iMeJoined=tJoined.includes(me);
  const myTRnds=curTE.filter(e=>e.player===me&&e.round>0).sort((a,b)=>a.round-b.round);const myNextRd=tId?nextTourneyRound(tId,me):1;
  const tBoard=tJoined.map(p=>{const rnds=curTE.filter(e=>e.player===p&&e.round>0).sort((a,b)=>a.round-b.round);const tot=rnds.reduce((s,r)=>s+r.total,0);const par=rnds.reduce((s,r)=>s+r.par,0);const joinE=curTE.find(e=>e.player===p&&e.round===0);const hd=joinE?.hdcp||null;
    // HDCP here is the player's own par for the course (e.g. 75), so adjusted =
    // strokes over/under that par, for every round played.
    const adjTot=hd?tot-hd*rnds.length:null;
    const rScores={};rnds.forEach(r=>{rScores[r.round]={total:r.total,par:r.par};});return{player:p,rnds,tot,par,played:rnds.length,hd,adjTot,rScores};}).filter(p=>p.played>0).sort((a,b)=>tShowAdj&&a.adjTot!=null&&b.adjTot!=null?(a.adjTot-b.adjTot):((a.tot-a.par)-(b.tot-b.par)));
  const tPar=pgaThisWeek?pgaThisWeek.holes.reduce((s,h)=>s+h.par,0):72;

  const LiveBadge=()=>isLive?<div style={{background:"rgba(239,68,68,0.15)",border:"1px solid rgba(239,68,68,0.4)",borderRadius:8,padding:"6px 10px",display:"flex",justifyContent:"space-between",alignItems:"center"}}><div style={{display:"flex",alignItems:"center",gap:6}}><div style={{width:8,height:8,borderRadius:4,background:C.red,animation:"pulse 1.5s infinite"}}/><span style={{fontSize:12,fontWeight:700,color:C.red}}>LIVE</span><span style={{fontSize:12,color:C.text,fontWeight:700,letterSpacing:2}}>{liveData.code}</span></div><div style={{fontSize:10,color:C.muted}}>{liveData.players.length} player{liveData.players.length!==1?"s":""} · {liveScoreMode==="keeper"?"1 Scorekeeper":"Self-Score"}</div></div>:null;

  const LeagueMatchBadge=()=>activeLeagueMatch?<div style={{background:activeLeagueMatch.isChampionship?"rgba(212,184,74,0.15)":"rgba(74,170,74,0.15)",border:`1px solid ${activeLeagueMatch.isChampionship?"rgba(212,184,74,0.4)":"rgba(74,170,74,0.4)"}`,borderRadius:8,padding:"6px 10px",textAlign:"center"}}><span style={{fontSize:12,fontWeight:700,color:activeLeagueMatch.isChampionship?C.gold:C.greenLt}}>{activeLeagueMatch.isChampionship?"🏆 CHAMPIONSHIP ROUND":"⚡ League Match"}</span></div>:null;

  const scNines=holeCount===9?(nineType==="back"?[9]:[0]):[0,9];
  const ScorecardView=()=>(<div style={{background:C.card,borderRadius:12,border:`1px solid ${C.greenLt}`,overflow:"hidden"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"8px 12px",background:C.accent}}><span style={{fontWeight:700,fontSize:13}}>📋 Scorecard</span><button onClick={()=>setShowScorecard(false)} style={{background:"transparent",border:"none",color:C.text,cursor:"pointer",fontSize:14}}>✕</button></div><div style={{overflowX:"auto",padding:6}}>{scNines.map(start=>(<table key={start} style={{width:"100%",borderCollapse:"collapse",fontSize:9,marginBottom:scNines.length>1&&start===0?4:0,minWidth:420}}><thead><tr style={{background:C.accent}}><th style={{padding:"3px 4px",textAlign:"left",minWidth:40}}>HOLE</th>{selCourse.holes.slice(start,start+9).map(h=><th key={h.num} style={{padding:"3px 1px",textAlign:"center",minWidth:24,background:h.num-1===curHole?"rgba(74,170,74,0.3)":"transparent"}}>{h.num}</th>)}<th style={{padding:"3px 3px",textAlign:"center",minWidth:30}}>{start===0?"OUT":"IN"}</th>{start===9&&holeCount===18&&<th style={{padding:"3px 3px",textAlign:"center",minWidth:30}}>TOT</th>}</tr></thead><tbody><tr style={{background:C.card2}}><td style={{padding:"2px 4px",fontWeight:600,color:C.greenLt,fontSize:8}}>RNG</td>{selCourse.holes.slice(start,start+9).map(h=><td key={h.num} style={{textAlign:"center",fontSize:7,color:C.muted}}>{fmtR(h.range)}</td>)}<td style={{textAlign:"center",fontSize:7,color:C.muted}}>{fmtRange(selCourse.holes,start,start+9)}</td>{start===9&&holeCount===18&&<td style={{textAlign:"center",fontSize:7,color:C.muted}}>{fmtRange(selCourse.holes,0,18)}</td>}</tr>{selCourse.holes.some(h=>h.mustHit)&&<tr style={{background:"rgba(138,90,204,0.12)"}}><td style={{padding:"2px 4px",fontWeight:700,color:"#c79aff",fontSize:8}}>MUST</td>{selCourse.holes.slice(start,start+9).map(h=><td key={h.num} style={{textAlign:"center",fontSize:8,color:"#c79aff",fontWeight:700}}>{h.mustHit||"—"}</td>)}<td/>{start===9&&holeCount===18&&<td/>}</tr>}<tr><td style={{padding:"2px 4px",fontWeight:600,fontSize:9}}>PAR</td>{selCourse.holes.slice(start,start+9).map(h=><td key={h.num} style={{textAlign:"center",padding:"2px 1px"}}>{h.par}</td>)}<td style={{textAlign:"center",fontWeight:700}}>{calcPar(selCourse.holes,start,start+9)}</td>{start===9&&holeCount===18&&<td style={{textAlign:"center",fontWeight:700,color:C.greenLt}}>{selCourse.holes.reduce((s,h)=>s+h.par,0)}</td>}</tr>{roundPlayers.filter(p=>!hideScores||p===me).map(p=>{const sc=allScores[p]||Array(18).fill(null);return(<tr key={p} style={{borderTop:`1px solid ${C.border}`}}><td style={{padding:"2px 4px",fontWeight:600,fontSize:8}}>{p}{isLive&&p!==me?<span style={{color:C.blue,fontSize:7}}> 📡</span>:""}</td>{selCourse.holes.slice(start,start+9).map((h,i)=>{const idx=start+i;const v=sc[idx];return<td key={h.num} style={{textAlign:"center",fontSize:9,fontWeight:700,color:v===1?"#ff6b00":v!==null&&v<h.par?C.red:v!==null&&v>h.par?C.greenLt:v!==null?C.text:C.muted,background:h.num-1===curHole?"rgba(74,170,74,0.1)":"transparent"}}>{v??"-"}</td>;})}<td style={{textAlign:"center",fontWeight:700,fontSize:9}}>{sc.slice(start,start+9).reduce((s,v)=>s+(v||0),0)||"-"}</td>{start===9&&holeCount===18&&<td style={{textAlign:"center",fontWeight:700,fontSize:9,color:C.greenLt}}>{sc.reduce((s,v)=>s+(v||0),0)||"-"}</td>}</tr>);})}</tbody></table>))}</div></div>);

  // ─── SCORE CELL HELPER (for detail overlay & share card) ───
  function ScoreCell({score, par, size=24, fontSize=12}) {
    if (score == null) return <td style={{textAlign:"center",padding:2}}><span style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:size,height:size,color:C.muted,fontSize}}>—</span></td>;
    const diff = score - par;
    const isHIO = score === 1;
    let border = "none", borderRadius = 0, borderWidth = 1, bgColor = "transparent", color = "#222";
    if (isHIO) { bgColor = "#ff6b00"; borderRadius = 50; color = "#fff"; }
    else if (diff <= -2) { border = "solid"; borderRadius = 50; borderWidth = 3; }
    else if (diff === -1) { border = "solid"; borderRadius = 50; borderWidth = 1; }
    else if (diff === 1) { border = "solid"; borderRadius = 0; borderWidth = 1; }
    else if (diff >= 2) { border = "solid"; borderRadius = 0; borderWidth = 3; }
    return (
      <td style={{textAlign:"center",padding:2}}>
        <span style={{
          display:"inline-flex",alignItems:"center",justifyContent:"center",
          width:size,height:size,borderRadius,
          border: border !== "none" ? `${borderWidth}px solid #333` : "none",
          background:bgColor, color, fontWeight:700, fontSize
        }}>{score}</span>
      </td>
    );
  }

  // ─── GROUP ROUNDS for share card ───
  function getGroupRounds(round) {
    return rounds.filter(r => r.course === round.course && r.date === round.date && r.id !== round.id && r.player !== round.player &&
      roundHoleCount(r) === roundHoleCount(round) && (r.nineType || null) === (round.nineType || null) &&
      !isRoundSealed(r, leagueMatches, me) && !isRoundHiddenForDisplay(r, leagueMatches, rounds, me, champFps));
  }

  // ─── RENDER ────────────────────────────────────────────
  return(
    <div style={{background:C.bg,minHeight:"100vh",fontFamily:"'Segoe UI',system-ui,sans-serif",color:C.text}}>
      <style>{`@keyframes pulse{0%,100%{opacity:1}50%{opacity:0.3}} @keyframes hioGlow{0%{text-shadow:0 0 10px #ff6b00}50%{text-shadow:0 0 30px #ff6b00,0 0 60px #ff4400}100%{text-shadow:0 0 10px #ff6b00}} @keyframes champGlow{0%{box-shadow:0 0 20px rgba(212,184,74,0.3)}50%{box-shadow:0 0 40px rgba(212,184,74,0.6)}100%{box-shadow:0 0 20px rgba(212,184,74,0.3)}} @keyframes fadeIn{0%{opacity:0;transform:scale(0.95)}100%{opacity:1;transform:scale(1)}}`}</style>
      {/* HEADER */}
      {(()=>{const champLg=activeLeagueMatch?.leagueId?(activeLeagueMatch.leagueId==="s1"?{name:"Season 1"}:leagues.find(l=>l.id===activeLeagueMatch.leagueId)):null;const subtitle=activeLeagueMatch?.isChampionship?(champLg?.name?`${champLg.name.toUpperCase()} FINALS`:"CHAMPIONSHIP"):"LEAGUE TRACKER";return (
      <div style={{background:activeLeagueMatch?.isChampionship?"linear-gradient(135deg,#2a1a00,#3a2a00)":C.headerBg,padding:"14px 20px",borderBottom:`2px solid ${activeLeagueMatch?.isChampionship?"#d4b84a":C.green}`,display:"flex",alignItems:"center",justifyContent:"space-between"}}><div style={{display:"flex",alignItems:"center",gap:12}}><div style={{width:34,height:34,borderRadius:"50%",background:activeLeagueMatch?.isChampionship?"rgba(212,184,74,0.3)":C.accent,border:`2px solid ${activeLeagueMatch?.isChampionship?"#d4b84a":C.greenLt}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:15}}>{activeLeagueMatch?.isChampionship?"🏆":"⛳"}</div><div><div style={{fontWeight:700,fontSize:17,letterSpacing:2,textTransform:"uppercase",color:activeLeagueMatch?.isChampionship?"#d4b84a":C.text}}>{activeLeagueMatch?.isChampionship?"Championship":"Slide Golf"}</div><div style={{fontSize:10,color:C.muted,letterSpacing:1}}>{subtitle}</div></div></div><div style={{display:"flex",alignItems:"center",gap:8}}>{isLive&&<span style={{fontSize:10,color:C.red,fontWeight:700}}>🔴 LIVE</span>}{me&&(()=>{const unread=notifications.filter(n=>!n.read).length;return <button onClick={()=>setShowNotifications(true)} style={{background:"transparent",border:"none",cursor:"pointer",fontSize:18,position:"relative",padding:"2px 4px",lineHeight:1}}>🔔{unread>0&&<span style={{position:"absolute",top:-2,right:-4,background:C.red,color:"#fff",fontSize:9,fontWeight:700,minWidth:14,height:14,borderRadius:7,padding:"0 3px",display:"flex",alignItems:"center",justifyContent:"center"}}>{unread>9?"9+":unread}</span>}</button>;})()}<span style={{fontSize:12,color:activeLeagueMatch?.isChampionship?"#d4b84a":C.greenLt}}>{me}</span><button onClick={switchPlayer} style={{background:"transparent",border:`1px solid ${C.border}`,color:C.muted,borderRadius:6,padding:"4px 8px",cursor:"pointer",fontSize:10}}>Switch</button></div></div>
      );})()}
      {/* TABS */}
      <div style={{display:"flex",background:C.card,borderBottom:`1px solid ${C.border}`}}>{[["home","Home"],["courses","Courses"],["play","Play"],["league","League"],["leaderboard","Board"],["stats","Stats"]].map(([k,l])=>(<button key={k} onClick={()=>{setTab(k);if(k==="courses")setCreating(false);if(k!=="home")setShowTourney(false);}} style={{flex:1,padding:"11px 4px",background:tab===k?C.accent:"transparent",color:tab===k?C.white:C.muted,border:"none",cursor:"pointer",fontSize:11,fontWeight:tab===k?700:400,borderBottom:tab===k?`2px solid ${C.greenLt}`:"2px solid transparent"}}>{l}</button>))}</div>

      <div style={{maxWidth:600,margin:"0 auto",padding:16}}>
        {tab==="home"&&<HomeTab me={me} rounds={rounds} allCourses={allCourses} playerNames={playerNames} pgaThisWeek={pgaThisWeek} nextPGA={nextPGA} showTourney={showTourney} setShowTourney={setShowTourney} showJoin={showJoin} setShowJoin={setShowJoin} joinInput={joinInput} setJoinInput={setJoinInput} joinLive={joinLive} setTab={setTab} setCreating={setCreating} handleGenerate={handleGenerate} iMeJoined={iMeJoined} tJoined={tJoined} curTE={curTE} tEntries={tEntries} tPar={tPar} myTRnds={myTRnds} myNextRd={myNextRd} tBoard={tBoard} tShowAdj={tShowAdj} setTShowAdj={setTShowAdj} myTHdcp={myTHdcp} setMyTHdcp={setMyTHdcp} joinTourney={joinTourney} updateMyTourneyHdcp={updateMyTourneyHdcp} playTourneyRound={playTourneyRound} playCasualPGA={playCasualPGA} leagueMatches={leagueMatches} revealMatchResults={revealMatchResults} openRoundDetail={openRoundDetail}/>}
        {tab==="league"&&<LeagueTab me={me} leagueView={leagueView} setLeagueView={setLeagueView} leagueRdFilter={leagueRdFilter} setLeagueRdFilter={setLeagueRdFilter} leagues={leagues} leagueMatches={leagueMatches} rounds={rounds} allCourses={allCourses} createLeague={createLeague} updateLeagueConfig={updateLeagueConfig} joinLeagueByCode={joinLeagueByCode} startLeagueSeason={startLeagueSeason} playLeagueMatch={playLeagueMatch} selectedLeague={selectedLeague} setSelectedLeague={setSelectedLeague} openPlayerProfile={openPlayerProfile} renameLeague={renameLeague} swapWeekCourse={swapWeekCourse} setMatchCourse={setMatchCourse} resetMatch={resetMatch} forfeitMatch={forfeitMatch} setLeagueHandicap={setLeagueHandicap} extendMatchDeadline={extendMatchDeadline} replacePlayer={replacePlayer} addPlayerMidSeason={addPlayerMidSeason} removePlayerMidSeason={removePlayerMidSeason} playerNames={playerNames} settleTie={settleTie} leaveLeague={leaveLeague}/>}
        {tab==="courses"&&<CoursesTab allCourses={allCourses} creating={creating} setCreating={setCreating} startRound={startRound} deleteCourseFromDB={deleteCourseFromDB} handleGenerate={handleGenerate} addFamousCourse={addFamousCourse} ccName={ccName} setCcName={setCcName} ccLevel={ccLevel} setCcLevel={setCcLevel} ccTournament={ccTournament} setCcTournament={setCcTournament} ccHoles={ccHoles} setCcHolePar={setCcHolePar} setCcHoleRange={setCcHoleRange} ccNine={ccNine} setCcNine={setCcNine} saveCreatedCourse={saveCreatedCourse} resetCreator={resetCreator} courseRecords={courseRecords} rounds={rounds} leagueMatches={leagueMatches} me={me} openRoundDetail={openRoundDetail}/>}
        {tab==="play"&&<>{LeagueMatchBadge()}<PlayTab me={me} selCourse={selCourse} setSelCourse={setSelCourse} pickCourse={pickCourse} quitRound={quitRound} hasProgress={hasProgress} roundKey={roundKey} saving={saving} scorers={scorers} firstHole={firstHole} lastHole={lastHole} missingHoles={missingHoles} anyScore={anyScore} editHole={editHole} dropPlayer={dropPlayer} allCourses={allCourses} playMode={playMode} setPlayMode={setPlayMode} pgaThisWeek={pgaThisWeek} roundPlayers={roundPlayers} setRoundPlayers={setRoundPlayers} playerNames={playerNames} addToRound={addToRound} startPlay={startPlay} activeTourney={activeTourney} setActiveTourney={setActiveTourney} setShowTourney={setShowTourney} setTab={setTab} hideScores={hideScores} setHideScores={setHideScores} useHdcp={useHdcp} setUseHdcp={setUseHdcp} hdcps={hdcps} setHdcps={setHdcps} allScores={allScores} setAllScores={setAllScores} allShotLogs={allShotLogs} setAllShotLogs={setAllShotLogs} quickPutts={quickPutts} setQuickPutts={setQuickPutts} curHole={curHole} curPlayerIdx={curPlayerIdx} setCurPlayerIdx={setCurPlayerIdx} holeState={holeState} showScorecard={showScorecard} setShowScorecard={setShowScorecard} nine={nine} setNine={setNine} setQuickScore={setQuickScore} isLive={isLive} liveData={liveData} liveScoreMode={liveScoreMode} setLiveScoreMode={setLiveScoreMode} isSpectator={isSpectator} isKeeperHost={isKeeperHost} goLive={goLive} leaveLive={leaveLive} recordShot={recordShot} undoShot={undoShot} finishHole={finishHole} goToPrevHole={goToPrevHole} saveRound={saveRound} getRunningScore={getRunningScore} LiveBadge={LiveBadge} ScorecardView={ScorecardView} shareRef={shareRef} generateShareCard={generateShareCard} ScoreCell={ScoreCell} holeCount={holeCount} setHoleCount={setHoleCount} nineType={nineType} setNineType={setNineType} activeLeagueMatch={activeLeagueMatch}/></>}
        {tab==="leaderboard"&&<LeaderboardTab me={me} playerStats={lbHoleFilter===9?playerStats9:playerStats} rounds={rounds} deleteRoundFromDB={deleteRoundFromDB} leagueMatches={leagueMatches} openRoundDetail={openRoundDetail} openPlayerProfile={openPlayerProfile} allCourses={allCourses} lbHoleFilter={lbHoleFilter} setLbHoleFilter={setLbHoleFilter} statsMode={statsMode} setStatsMode={setStatsMode} lvlFilter={lvlFilter} setLvlFilter={setLvlFilter}/>}
        {tab==="stats"&&<StatsTab playerStats={lbHoleFilter===9?playerStats9:playerStats} rounds={rounds} leagueMatches={leagueMatches} me={me} openPlayerProfile={openPlayerProfile} allCourses={allCourses} lbHoleFilter={lbHoleFilter} setLbHoleFilter={setLbHoleFilter} statsMode={statsMode} setStatsMode={setStatsMode} lvlFilter={lvlFilter} setLvlFilter={setLvlFilter}/>}
      </div>

      {pendingGenCourse && (
        <div onClick={(e)=>{if(e.target===e.currentTarget){setPendingGenCourse(null);setPendingGenName("");}}} style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.85)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
          <div onClick={(e)=>e.stopPropagation()} style={{background:C.bg,borderRadius:14,border:`1px solid ${C.greenLt}`,maxWidth:460,width:"100%",padding:20,maxHeight:"90vh",overflowY:"auto"}}>
            <div style={{textAlign:"center",marginBottom:14}}>
              <div style={{fontSize:30,marginBottom:4}}>🎲</div>
              <div style={{fontWeight:700,fontSize:18}}>New {pendingGenCourse.level} Course</div>
              <div style={{fontSize:11,color:C.muted,marginTop:4}}>Par {pendingGenCourse.holes.reduce((s,h)=>s+h.par,0)} · 18 holes</div>
            </div>
            <div style={{marginBottom:14}}>
              <div style={{fontSize:11,color:C.muted,marginBottom:4}}>Course name</div>
              <input value={pendingGenName} onChange={e=>setPendingGenName(e.target.value)} style={{...inputS,width:"100%",fontSize:15,fontWeight:600}}/>
            </div>
            <div style={{background:C.card,borderRadius:8,padding:10,marginBottom:14,maxHeight:240,overflowY:"auto",fontSize:11}}>
              {[0,9].map(start=>(
                <div key={start} style={{marginBottom:start===0?8:0}}>
                  <div style={{fontSize:10,color:C.muted,fontWeight:700,marginBottom:4}}>{start===0?"FRONT 9":"BACK 9"}</div>
                  {pendingGenCourse.holes.slice(start,start+9).map(h=>(
                    <div key={h.num} style={{display:"flex",justifyContent:"space-between",padding:"2px 0",borderBottom:`1px solid ${C.border}`}}>
                      <span>#{h.num} · Par {h.par}</span>
                      <span style={{color:C.greenLt}}>{fmtR(h.range)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>{setPendingGenCourse(null);setPendingGenName("");}} style={{...btnS(false),padding:12,fontSize:12}}>Cancel</button>
              <button onClick={regeneratePendingCourse} style={{...btnS(false),flex:1,padding:12,fontSize:13}}>🎲 Regenerate</button>
              <button onClick={confirmGeneratedCourse} style={{...btnS(true),flex:1.5,padding:12,fontSize:14}}>Save & Play →</button>
            </div>
          </div>
        </div>
      )}

      {draftPrompt && (
        <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.85)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",padding:16}}>
          <div onClick={(e)=>e.stopPropagation()} style={{background:C.bg,borderRadius:14,border:`1px solid ${C.gold}`,maxWidth:420,width:"100%",padding:20,textAlign:"center"}}>
            <div style={{fontSize:36,marginBottom:8}}>⏸️</div>
            <div style={{fontWeight:700,fontSize:18,marginBottom:6}}>Pick up where you left off?</div>
            <div style={{fontSize:12,color:C.muted,marginBottom:16}}>
              You have an unfinished round at <strong style={{color:C.text}}>{draftPrompt.selCourse?.name}</strong>
              {draftPrompt.playMode === "holes" && <> on hole {draftPrompt.curHole + 1}</>}
              <br/>
              <span style={{fontSize:10}}>Saved {Math.round((Date.now()-draftPrompt.savedAt)/60000)} min ago</span>
            </div>
            <div style={{display:"flex",gap:8}}>
              <button onClick={discardDraft} style={{...btnS(false),flex:1,padding:12,fontSize:13}}>Discard</button>
              <button onClick={resumeDraft} style={{...btnS(true),flex:1,padding:12,fontSize:13}}>▶ Resume</button>
            </div>
          </div>
        </div>
      )}

      {showNotifications && <NotificationsPanel
        notifications={notifications}
        onClose={()=>setShowNotifications(false)}
        markRead={markNotificationRead}
        markAllRead={markAllNotificationsRead}
        deleteNotification={deleteNotification}
        setTab={setTab}
        setSelectedLeague={setSelectedLeague}
      />}

      <RoundDetailOverlay
        detailRound={detailRound} editingRound={editingRound} editScores={editScores}
        setEditingRound={setEditingRound} setEditScores={setEditScores}
        me={me} rounds={rounds} leagueMatches={leagueMatches} allCourses={allCourses} champFps={champFps}
        closeRoundDetail={closeRoundDetail} saveEditedRound={saveEditedRound}
        setShareOverlay={setShareOverlay} deleteRoundFromDB={deleteRoundFromDB}
        parseScoreInput={parseScoreInput} ScoreCell={ScoreCell}
      />

      {/* ═══ SHARE OVERLAY (Feature 17) ═══ */}
      {shareOverlay && detailRound && (
        <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.9)",display:"flex",alignItems:"center",justifyContent:"center",zIndex:9999,padding:16}} onClick={()=>setShareOverlay(false)}>
          <div style={{background:C.card,borderRadius:16,padding:20,maxWidth:400,width:"100%",animation:"fadeIn 0.3s ease"}} onClick={e=>e.stopPropagation()}>
            <div style={{fontWeight:700,fontSize:16,marginBottom:12}}>📤 Share Scorecard</div>
            <div style={{display:"flex",gap:8,marginBottom:16}}>
              <button onClick={()=>setShareMode("single")} style={{flex:1,...btnS(shareMode==="single"),padding:10,fontSize:12}}>My Card</button>
              {getGroupRounds(detailRound).length > 0 && <button onClick={()=>setShareMode("group")} style={{flex:1,...btnS(shareMode==="group"),padding:10,fontSize:12}}>Group Card</button>}
            </div>
            <button onClick={generateShareCard} disabled={!shareMode} style={{...btnS(true),width:"100%",padding:12,fontSize:14,opacity:shareMode?1:0.5}}>📸 Generate & Share</button>
            <button onClick={()=>setShareOverlay(false)} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:12,marginTop:8,width:"100%",textAlign:"center"}}>Cancel</button>
          </div>
        </div>
      )}

      {/* Hidden share card render target */}
      {shareOverlay && detailRound && shareMode && (()=>{
        const holes = detailRound.courseHoles || allCourses.find(c=>c.name===detailRound.course)?.holes;
        const groupRounds = shareMode === "group" ? getGroupRounds(detailRound) : [];
        const allRoundsToShow = [detailRound, ...groupRounds];
        const totalPar = holes ? holes.reduce((s,h)=>s+h.par,0) : detailRound.par;
        const is9 = roundHoleCount(detailRound) === 9, off = is9 && detailRound.nineType === "back" ? 9 : 0;
        return <div ref={shareRef} style={{position:"fixed",left:-9999,top:0,width:800,background:"#f5f0e0",color:"#222",fontFamily:"Georgia,serif",padding:0}}>
          {/* Tan header */}
          <div style={{background:"linear-gradient(135deg,#c4a960,#d4b84a)",padding:"16px 24px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              <div style={{fontSize:28,fontWeight:900,textTransform:"uppercase",letterSpacing:3,color:"#1a2a00"}}>{detailRound.course}</div>
              <div style={{fontSize:12,color:"#3a4a1a",marginTop:2}}>{detailRound.date}{detailRound.sealedMatchId?" · League Match":""}</div>
            </div>
            <div style={{background:"#1a2a00",color:"#d4b84a",padding:"4px 12px",borderRadius:4,fontSize:11,fontWeight:700}}>
              {(detailRound.courseLevel||"").toUpperCase()}
            </div>
          </div>
          {/* Scorecard tables */}
          {(is9?[0]:[0,9]).map(start => (
            <table key={start} style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
              <thead>
                <tr style={{background:"#2d6a2d",color:"#fff"}}>
                  <th style={{padding:"6px 8px",textAlign:"left",width:80}}>HOLE</th>
                  {(holes||[]).slice(start,start+9).map((h,i)=><th key={i} style={{padding:"6px 4px",textAlign:"center",width:60}}>{start+off+i+1}</th>)}
                  <th style={{padding:"6px 4px",textAlign:"center",width:60,fontWeight:900}}>{start+off===0?"OUT":"IN"}</th>
                  {start===9&&<th style={{padding:"6px 4px",textAlign:"center",width:60,fontWeight:900}}>TOT</th>}
                </tr>
              </thead>
              <tbody>
                {holes && <tr style={{background:"#e8f0d8"}}>
                  <td style={{padding:"4px 8px",fontWeight:700,color:"#2d6a2d",fontSize:11}}>RANGE</td>
                  {holes.slice(start,start+9).map((h,i)=><td key={i} style={{textAlign:"center",fontSize:10,color:"#5a7a3a"}}>{fmtR(h.range)}</td>)}
                  <td style={{textAlign:"center",fontSize:10,color:"#5a7a3a"}}>{fmtRange(holes,start,start+9)}</td>
                  {start===9&&<td style={{textAlign:"center",fontSize:10,color:"#5a7a3a"}}>{fmtRange(holes,0,18)}</td>}
                </tr>}
                {holes && <tr style={{background:"#fff"}}>
                  <td style={{padding:"4px 8px",fontWeight:700}}>PAR</td>
                  {holes.slice(start,start+9).map((h,i)=><td key={i} style={{textAlign:"center",fontWeight:600}}>{h.par}</td>)}
                  <td style={{textAlign:"center",fontWeight:900}}>{calcPar(holes,start,start+9)}</td>
                  {start===9&&<td style={{textAlign:"center",fontWeight:900,color:"#2d6a2d"}}>{totalPar}</td>}
                </tr>}
                {allRoundsToShow.map(rd=>{
                  const sc = rd.scores||[];
                  return <tr key={rd.id} style={{borderTop:"1px solid #ccc",background:"#fff"}}>
                    <td style={{padding:"4px 8px",fontWeight:700,fontSize:12}}>{rd.player}</td>
                    {sc.slice(start,start+9).map((v,i)=>{
                      const par = holes?.[start+i]?.par;
                      if(v==null)return<td key={i} style={{textAlign:"center",color:"#999"}}>—</td>;
                      const diff=par!=null?v-par:0;const isHIO=v===1;
                      let bStyle="none",bRadius=0,bWidth=1,bgC="transparent",fColor="#222";
                      if(isHIO){bgC="#ff6b00";bRadius=50;fColor="#fff";}
                      else if(diff<=-2){bStyle="solid";bRadius=50;bWidth=3;}
                      else if(diff===-1){bStyle="solid";bRadius=50;bWidth=1;}
                      else if(diff===1){bStyle="solid";bRadius=0;bWidth=1;}
                      else if(diff>=2){bStyle="solid";bRadius=0;bWidth=3;}
                      return <td key={i} style={{textAlign:"center",padding:3}}>
                        <span style={{display:"inline-flex",alignItems:"center",justifyContent:"center",width:26,height:26,borderRadius:bRadius,border:bStyle!=="none"?`${bWidth}px solid #333`:"none",background:bgC,color:fColor,fontWeight:700,fontSize:13}}>{v}</span>
                      </td>;
                    })}
                    <td style={{textAlign:"center",fontWeight:900}}>{sc.slice(start,start+9).reduce((s,v)=>s+(v||0),0)||"-"}</td>
                    {start===9&&<td style={{textAlign:"center",fontWeight:900,color:"#2d6a2d"}}>{sc.reduce((s,v)=>s+(v||0),0)||"-"}</td>}
                  </tr>;
                })}
              </tbody>
            </table>
          ))}
          {/* Footer */}
          <div style={{borderTop:"2px dashed #2d6a2d",margin:"12px 24px 0",padding:"10px 0",textAlign:"center"}}>
            <span style={{letterSpacing:8,fontSize:14,fontWeight:700,color:"#2d6a2d"}}>S L I D E  G O L F</span>
          </div>
        </div>;
      })()}

      {/* ═══ PLAYER PROFILE OVERLAY (Feature 7) ═══ */}
      {profilePlayer && (()=>{
        const ps = playerStats.find(p=>p.name===profilePlayer);
        const ach = computeAchievements(profilePlayer, rounds, leagueMatches, allCourses, me);
        const puttsRounds = rounds.filter(r=>r.player===profilePlayer&&r.totalPutts!=null&&!isRoundSealed(r,leagueMatches,me));
        const avgPutts = puttsRounds.length?Math.round(puttsRounds.reduce((s,r)=>s+r.totalPutts,0)/puttsRounds.length*10)/10:null;
        return <div style={{position:"fixed",top:0,left:0,right:0,bottom:0,background:"rgba(0,0,0,0.85)",display:"flex",alignItems:"flex-start",justifyContent:"center",zIndex:9997,overflowY:"auto",padding:"40px 16px"}} onClick={e=>{if(e.target===e.currentTarget)closePlayerProfile();}}>
          <div style={{background:C.bg,borderRadius:16,border:`1px solid ${C.border}`,maxWidth:480,width:"100%",animation:"fadeIn 0.3s ease"}} onClick={e=>e.stopPropagation()}>
            {/* Header */}
            <div style={{padding:"20px",borderBottom:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontSize:22,fontWeight:900}}>{profilePlayer}</div>
              <button onClick={closePlayerProfile} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:20}}>✕</button>
            </div>
            {/* Stats row */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:4,padding:"12px 16px",borderBottom:`1px solid ${C.border}`}}>
              {[
                [ps?.handicap!=null?fmtHcp(ps.handicap):"-","HDCP",ps?.handicap<0?C.red:C.greenLt],
                [ps?.rounds||0,"Rounds",C.text],
                [ps?.best??"-","Best",C.text],
                [ps?.avg??"-","Avg",C.text],
                [ps?.holeInOnes||0,"HIOs","#ff6b00"],
                [avgPutts??"-","Avg Putts",C.blue]
              ].map(([v,l,c],i)=><div key={i} style={{textAlign:"center",padding:4}}><div style={{fontSize:16,fontWeight:700,color:c}}>{v}</div><div style={{fontSize:8,color:C.muted}}>{l}</div></div>)}
            </div>
            {/* Per-round score type averages */}
            {(()=>{
              const profileRounds=rounds.filter(r=>r.player===profilePlayer&&!r.par3&&!isRoundSealed(r,leagueMatches,me)&&(r.scores||[]).length&&(r.courseHoles||[]).length);
              if(!profileRounds.length)return null;
              const totals={eaglePlus:0,birdie:0,par:0,bogey:0,double:0,triplePlus:0};
              profileRounds.forEach(r=>{
                (r.scores||[]).forEach((s,i)=>{
                  if(s==null)return;const par=r.courseHoles?.[i]?.par;if(par==null)return;
                  const d=s-par;
                  if(d<=-2)totals.eaglePlus++;
                  else if(d===-1)totals.birdie++;
                  else if(d===0)totals.par++;
                  else if(d===1)totals.bogey++;
                  else if(d===2)totals.double++;
                  else if(d>=3)totals.triplePlus++;
                });
              });
              const rn=profileRounds.length;
              const avg=k=>(Math.round(totals[k]/rn*10)/10).toFixed(1);
              const cells=[["🦅","Eagle+",avg("eaglePlus"),C.gold],["🐦","Birdie",avg("birdie"),"#ef4444"],["👍","Par",avg("par"),C.text],["",`Bogey`,avg("bogey"),"#22c55e"],["",`Double`,avg("double"),"#16a34a"],["",`Triple+`,avg("triplePlus"),"#15803d"]];
              return (
                <div style={{padding:"12px 16px",borderBottom:`1px solid ${C.border}`}}>
                  <div style={{fontWeight:700,fontSize:13,marginBottom:6}}>📊 Per-round avg <span style={{fontSize:9,fontWeight:400,color:C.muted}}>(over {rn} round{rn===1?"":"s"})</span></div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:4}}>
                    {cells.map(([emoji,label,v,col],i)=>(
                      <div key={i} style={{textAlign:"center",background:C.card,borderRadius:6,padding:"6px 2px",border:`1px solid ${C.border}`}}>
                        <div style={{fontSize:14,fontWeight:700,color:col}}>{emoji?<span style={{fontSize:11}}>{emoji} </span>:null}{v}</div>
                        <div style={{fontSize:8,color:C.muted}}>{label}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
            {/* Achievements */}
            <div style={{padding:"12px 16px"}}>
              <div style={{fontWeight:700,fontSize:13,marginBottom:10}}>🏅 Achievements</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                {[
                  ["🎯",`${ach.totalHIO} HIOs`,ach.hioMilestone?`${ach.hioMilestone}+ tier`:"","#ff6b00"],
                  ["🏌️",`${ach.roundsPlayed} Rounds`,ach.roundsMilestone?`${ach.roundsMilestone}+ tier`:"",C.greenLt],
                  ["🗺️",`${ach.coursesPlayed} Courses`,ach.coursesMilestone?`${ach.coursesMilestone}+ tier`:"",C.blue],
                  ["🔥",`League Wins`,`${ach.leagueWinStreak.current} cur / ${ach.leagueWinStreak.best} best`,C.gold],
                  ["📉","Under Par",`${ach.underParStreak.current} cur / ${ach.underParStreak.best} best`,C.greenLt],
                  ["🦅",`Birdies (rd)`,`Best: ${ach.mostBirdies}`,C.greenLt],
                  ["💀","Match Win",`Biggest: ${ach.biggestWin}`,C.red],
                  ["⛳","Best to Par",ach.bestToPar!=null?(ach.bestToPar>0?`+${ach.bestToPar}`:ach.bestToPar===0?"E":String(ach.bestToPar)):"-",C.greenLt],
                ].map(([emoji,title,sub,color],i)=><div key={i} style={{background:C.card,borderRadius:8,padding:"8px 10px",border:`1px solid ${C.border}`}}>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontSize:16}}>{emoji}</span>
                    <div><div style={{fontSize:11,fontWeight:700,color}}>{title}</div><div style={{fontSize:9,color:C.muted}}>{sub}</div></div>
                  </div>
                </div>)}
              </div>
            </div>
            {/* Course Bests */}
            {Object.keys(ach.courseBests).length>0 && <div style={{padding:"0 16px 12px"}}>
              <div style={{fontWeight:700,fontSize:13,marginBottom:8}}>🏟️ Course Bests</div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
                {Object.entries(ach.courseBests).map(([course,data])=><div key={course} style={{background:C.card,borderRadius:6,padding:"6px 10px",border:`1px solid ${C.border}`,fontSize:11}}>
                  <div style={{fontWeight:600,fontSize:10}}>{course}</div>
                  <div style={{display:"flex",justifyContent:"space-between",marginTop:2}}>
                    <span style={{fontWeight:700}}>{data.total}</span>
                    <RelPar s={data.total} p={data.par}/>
                  </div>
                </div>)}
              </div>
            </div>}
            {/* Head-to-head (league results you're allowed to see) */}
            {(()=>{const h2h=headToHead(profilePlayer,leagueMatches.filter(m=>!((m.player1===me||m.player2===me)&&!(m.resultsSeenBy||[]).includes(me))));if(!h2h.length)return null;return(
              <div style={{padding:"0 16px 12px"}}>
                <div style={{fontWeight:700,fontSize:13,marginBottom:8}}>⚔️ Head-to-Head <span style={{fontSize:9,fontWeight:400,color:C.muted}}>(league, all seasons)</span></div>
                {h2h.map(o=><div key={o.opp} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${C.border}`,fontSize:12}}><span>{o.opp}</span><span style={{fontWeight:700,color:o.w>o.l?C.greenLt:o.w<o.l?C.red:C.muted}}>{o.w}-{o.l}{o.t?`-${o.t}`:""}</span></div>)}
              </div>);})()}
            {profilePlayer === me && (() => {
              // Only allow merging UNCLAIMED player docs (no uid) — prevents
              // a signed-in user from absorbing someone else's claimed
              // profile. The destination is always `me`.
              const mergeable = players.filter(p => p.name !== me && !p.uid);
              if (!mergeable.length) return null;
              return (
                <details style={{padding:"0 16px 16px"}}>
                  <summary style={{fontSize:11,color:C.muted,marginBottom:8,cursor:"pointer"}}>🔀 I have two profiles — merge one into this one</summary>
                  <div style={{fontSize:10,color:C.muted,marginBottom:8}}>Pick your other profile. Everything under it moves to {me} and it's deleted for good.</div>
                  <div style={{display:"flex",flexDirection:"column",gap:4}}>
                    {mergeable.map(p => {
                      const theirRoundCount = rounds.filter(r => r.player === p.name).length;
                      return (
                        <button key={p.id} onClick={() => mergePlayer(p.name, me)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",background:C.card,border:`1px solid ${C.border}`,borderRadius:8,padding:"8px 12px",cursor:"pointer",color:C.text,fontSize:12}}>
                          <span style={{fontWeight:600}}>{p.name}</span>
                          <span style={{color:C.muted,fontSize:10}}>{theirRoundCount} round{theirRoundCount!==1?"s":""} → merge into me</span>
                        </button>
                      );
                    })}
                  </div>
                </details>
              );
            })()}
            {ach.recentRounds.length>0 && <div style={{padding:"0 16px 16px"}}>
              <div style={{fontWeight:700,fontSize:13,marginBottom:8}}>📋 Recent Rounds</div>
              {ach.recentRounds.map(r=>{const lvl=r.courseLevel;const lvlColor=lvl==="Easy"?"#22c55e":lvl==="Medium"?"#3b82f6":lvl==="Hard"?"#f59e0b":"#ef4444";const mt=r.matchType;const matchTag=mt==="championship"?"🏆":mt==="playoff"?"⚡PO":mt==="league"?"⚡":mt==="pga"?"📺":null;const matchColor=mt==="championship"?C.gold:mt==="pga"?C.blue:C.greenLt;return<div key={r.id} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${C.border}`,fontSize:12,cursor:"pointer"}} onClick={()=>openRoundDetail(r)}>
                <div><span style={{fontWeight:600}}>{r.course}</span>{lvl&&<span style={{fontSize:8,fontWeight:700,color:lvlColor,marginLeft:4}}>{lvl}</span>}{matchTag&&<span style={{fontSize:8,color:matchColor,marginLeft:3}}>{matchTag}</span>}<span style={{color:C.muted,fontSize:10,marginLeft:6}}>{r.date}</span></div>
                <div style={{display:"flex",gap:4,alignItems:"center"}}><span style={{fontWeight:700}}>{r.total}</span><RelPar s={r.total} p={r.par}/></div>
              </div>;})}
            </div>}
          </div>
        </div>;
      })()}

      {/* ═══ NEW COURSE RECORD CELEBRATION (Feature 2) ═══ */}
      {newRecordInfo && (
        <div style={{
          position:"fixed", top:0, left:0, right:0, bottom:0,
          background:"rgba(0,0,0,0.85)", display:"flex", alignItems:"center",
          justifyContent:"center", zIndex:9999, animation:"fadeIn 0.5s ease"
        }} onClick={dismissRecord}>
          <div style={{
            background:"linear-gradient(135deg,#1a2a00,#2a3a00,#1a2a00)",
            borderRadius:20, padding:32, border:"2px solid #d4b84a",
            textAlign:"center", maxWidth:340, width:"90%",
            boxShadow:"0 0 60px rgba(212,184,74,0.3)"
          }}>
            <div style={{fontSize:48}}>🏆</div>
            <div style={{fontSize:11, color:"#d4b84a", textTransform:"uppercase", letterSpacing:4, marginTop:8}}>New Course Record</div>
            <div style={{fontSize:28, fontWeight:900, color:"#fff", marginTop:8}}>{newRecordInfo.player}</div>
            <div style={{fontSize:14, color:"#d4b84a", marginTop:4}}>{newRecordInfo.course}</div>
            <div style={{display:"flex", justifyContent:"center", alignItems:"center", gap:8, marginTop:16}}>
              <span style={{fontSize:40, fontWeight:900, color:"#fff"}}>{newRecordInfo.newScore}</span>
              <RelPar s={newRecordInfo.newScore} p={newRecordInfo.newPar}/>
            </div>
            {newRecordInfo.oldRecord ? (
              <div style={{marginTop:12, fontSize:12, color:C.muted}}>Previous: {newRecordInfo.oldRecord.total} — {newRecordInfo.oldRecord.player}</div>
            ) : (
              <div style={{marginTop:12, fontSize:12, color:"#d4b84a"}}>First record set on this course!</div>
            )}
            <div style={{marginTop:20, fontSize:11, color:C.muted}}>Tap anywhere to continue</div>
          </div>
        </div>
      )}
    </div>
  );
}
