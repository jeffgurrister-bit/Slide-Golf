import { useEffect, useRef } from "react";
import { C, btnS, smallInput } from "../utils/theme.js";
import { calcPar, fmtR, fmtRange, calcNeed, scoreName, countHIO, RelPar, DIFFICULTY_ORDER, relTime, todayStr } from "../utils/helpers.jsx";

export default function PlayTab({
  me, selCourse, setSelCourse, allCourses, playMode, setPlayMode, pgaThisWeek,
  roundPlayers, setRoundPlayers, playerNames, addToRound, startPlay,
  pickCourse, quitRound, hasProgress, saving, scorers, firstHole, lastHole, missingHoles, anyScore, editHole, dropPlayer,
  activeTourney, setActiveTourney, setShowTourney, setTab,
  hideScores, setHideScores, useHdcp, setUseHdcp, hdcps, setHdcps,
  allScores, setAllScores, allShotLogs, setAllShotLogs,
  curHole, curPlayerIdx, setCurPlayerIdx, holeState,
  showScorecard, setShowScorecard,
  nine, setNine, setQuickScore, quickPutts, setQuickPutts,
  isLive, liveData, liveScoreMode, setLiveScoreMode, isSpectator, isKeeperHost,
  goLive, leaveLive,
  recordShot, undoShot, finishHole, goToPrevHole, saveRound, getRunningScore,
  LiveBadge, ScorecardView,
  // Feature 17
  shareRef, generateShareCard, ScoreCell,
  // 9-hole
  holeCount, setHoleCount, nineType, setNineType, activeLeagueMatch
}) {
  const curHD = selCourse?.holes[curHole];

  // Quick Score: jump to the back 9 at the moment the front fills up. Only then,
  // so you can still go back and fix a front-9 score.
  const front9Full=scorers.length>0&&scorers.every(p=>Array.from({length:9},(_,i)=>allScores[p]?.[i]).every(v=>v!=null));
  const wasFull=useRef(front9Full);
  useEffect(()=>{
    if(front9Full&&!wasFull.current&&playMode==="quick"&&holeCount===18&&nine===0)setNine(1);
    wasFull.current=front9Full;
  },[front9Full]);

  // Ready for review = everyone who's playing has a full card.
  const blank=scorers.filter(p=>!anyScore(p));
  const allHolesFilled=blank.length<scorers.length&&scorers.every(p=>!anyScore(p)||!missingHoles(p).length);
  const shareFor=roundPlayers.includes(me)?me:roundPlayers[0];
  const liveOver=isLive&&liveData?.status==="finished";
  async function shareLive(){
    const url=`${window.location.origin}/?live=${liveData.code}`;
    if(navigator.share){try{await navigator.share({title:"Slide Golf live round",text:`Join my live round at ${selCourse.name}`,url});}catch(e){}return;}
    try{await navigator.clipboard.writeText(url);alert("Link copied!");}catch(e){prompt("Copy this link:",url);}
  }

  // Share card for review screen (pre-save, single player only)
  function renderReviewShareCard(playerName) {
    if (!selCourse || !shareRef) return null;
    const sc = allScores[playerName] || Array(18).fill(null);
    const totalPar = selCourse.holes.reduce((s,h)=>s+h.par,0);
    const nines = holeCount===9 ? [firstHole] : [0,9];
    const tot = holeCount===18; // totals column only makes sense for 18
    return <div ref={shareRef} style={{position:"fixed",left:-9999,top:0,width:800,background:"#f5f0e0",color:"#222",fontFamily:"Georgia,serif",padding:0}}>
      <div style={{background:"linear-gradient(135deg,#c4a960,#d4b84a)",padding:"16px 24px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <div style={{fontSize:28,fontWeight:900,textTransform:"uppercase",letterSpacing:3,color:"#1a2a00"}}>{selCourse.name}</div>
          <div style={{fontSize:12,color:"#3a4a1a",marginTop:2}}>{todayStr()}</div>
        </div>
        <div style={{background:"#1a2a00",color:"#d4b84a",padding:"4px 12px",borderRadius:4,fontSize:11,fontWeight:700}}>{(selCourse.level||"").toUpperCase()}</div>
      </div>
      {nines.map(start => (
        <table key={start} style={{width:"100%",borderCollapse:"collapse",fontSize:13}}>
          <thead><tr style={{background:"#2d6a2d",color:"#fff"}}>
            <th style={{padding:"6px 8px",textAlign:"left",width:80}}>HOLE</th>
            {selCourse.holes.slice(start,start+9).map((h,i)=><th key={i} style={{padding:"6px 4px",textAlign:"center",width:60}}>{start+i+1}</th>)}
            <th style={{padding:"6px 4px",textAlign:"center",width:60,fontWeight:900}}>{start===0?"OUT":"IN"}</th>
            {start===9&&tot&&<th style={{padding:"6px 4px",textAlign:"center",width:60,fontWeight:900}}>TOT</th>}
          </tr></thead>
          <tbody>
            <tr style={{background:"#e8f0d8"}}>
              <td style={{padding:"4px 8px",fontWeight:700,color:"#2d6a2d",fontSize:11}}>RANGE</td>
              {selCourse.holes.slice(start,start+9).map((h,i)=><td key={i} style={{textAlign:"center",fontSize:10,color:"#5a7a3a"}}>{fmtR(h.range)}</td>)}
              <td style={{textAlign:"center",fontSize:10,color:"#5a7a3a"}}>{fmtRange(selCourse.holes,start,start+9)}</td>
              {start===9&&tot&&<td style={{textAlign:"center",fontSize:10,color:"#5a7a3a"}}>{fmtRange(selCourse.holes,0,18)}</td>}
            </tr>
            <tr style={{background:"#fff"}}>
              <td style={{padding:"4px 8px",fontWeight:700}}>PAR</td>
              {selCourse.holes.slice(start,start+9).map((h,i)=><td key={i} style={{textAlign:"center",fontWeight:600}}>{h.par}</td>)}
              <td style={{textAlign:"center",fontWeight:900}}>{calcPar(selCourse.holes,start,start+9)}</td>
              {start===9&&tot&&<td style={{textAlign:"center",fontWeight:900,color:"#2d6a2d"}}>{totalPar}</td>}
            </tr>
            <tr style={{borderTop:"1px solid #ccc",background:"#fff"}}>
              <td style={{padding:"4px 8px",fontWeight:700,fontSize:12}}>{playerName}</td>
              {sc.slice(start,start+9).map((v,i)=>{
                const par = selCourse.holes[start+i]?.par;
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
              {start===9&&tot&&<td style={{textAlign:"center",fontWeight:900,color:"#2d6a2d"}}>{sc.reduce((s,v)=>s+(v||0),0)||"-"}</td>}
            </tr>
          </tbody>
        </table>
      ))}
      <div style={{borderTop:"2px dashed #2d6a2d",margin:"12px 24px 0",padding:"10px 0",textAlign:"center"}}>
        <span style={{letterSpacing:8,fontSize:14,fontWeight:700,color:"#2d6a2d"}}>S L I D E  G O L F</span>
      </div>
    </div>;
  }

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      {/* Course selection */}
      {!selCourse&&<><div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><h2 style={{margin:0,fontSize:18}}>{activeLeagueMatch?"Pick the Match Course":"Select Course"}</h2>{activeLeagueMatch&&<button onClick={quitRound} style={{...btnS(false),padding:"4px 10px",fontSize:11}}>Cancel</button>}</div>{activeLeagueMatch&&<div style={{fontSize:11,color:C.muted}}>You're teeing off first, so your opponent will play the same course.</div>}{pgaThisWeek&&!activeLeagueMatch&&<button onClick={()=>{setShowTourney(true);setTab("home");}} style={{...btnS(false),width:"100%",textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center",background:"linear-gradient(135deg,#1a2a4a,#2a3a5a)",border:"1px solid #3a5a8a"}}><span style={{fontWeight:600,color:C.blue}}>📺 {pgaThisWeek.tournament}</span><span style={{fontSize:11,opacity:0.7,color:C.blue}}>Tournament</span></button>}{allCourses.slice().sort((a,b)=>{const hasMust=c=>c.holes.some(h=>h.mustHit);if(hasMust(a)&&!hasMust(b))return -1;if(!hasMust(a)&&hasMust(b))return 1;const da=DIFFICULTY_ORDER[a.level]??99;const db=DIFFICULTY_ORDER[b.level]??99;if(da!==db)return da-db;return a.name.localeCompare(b.name);}).map(c=>{const isTest=c.holes.some(h=>h.mustHit);const creatorLine=c.generated?[c.createdBy&&`by ${c.createdBy}`,c.createdAt&&relTime(c.createdAt)].filter(Boolean).join(" · "):"";return (<button key={c.id} onClick={()=>pickCourse(c)} style={{...btnS(false),width:"100%",textAlign:"left",display:"flex",justifyContent:"space-between",alignItems:"center",...(isTest?{background:"linear-gradient(135deg,#3a2a4a,#2a1a3a)",border:"1px solid #8a5acc"}:{})}}><span style={{fontWeight:600,display:"flex",flexDirection:"column",gap:2,minWidth:0}}><span style={{display:"flex",alignItems:"center",gap:8}}>{isTest&&<span style={{background:"#8a5acc",color:"#fff",fontSize:9,fontWeight:700,padding:"2px 6px",borderRadius:4,letterSpacing:0.5}}>🧪 NEW</span>}{c.name}</span>{creatorLine&&<span style={{fontSize:9,color:C.muted,fontWeight:400}}>{creatorLine}</span>}</span><span style={{fontSize:11,opacity:0.7}}>Par {c.holes.reduce((s,h)=>s+h.par,0)} · {c.level}</span></button>);})}</>}

      {/* Setup */}
      {selCourse&&playMode==="setup"&&<>
        {activeTourney&&<div style={{background:"linear-gradient(135deg,#1a2a4a,#2a3a5a)",borderRadius:10,padding:10,border:"1px solid #3a5a8a",textAlign:"center"}}><div style={{fontSize:11,color:C.blue}}>🏌️ Tournament Round {activeTourney.round}</div><div style={{fontSize:13,fontWeight:700,color:C.white}}>{activeTourney.tournament}</div></div>}
        {LiveBadge()}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><div style={{fontWeight:700,fontSize:16}}>{selCourse.name}</div><div style={{fontSize:11,color:C.muted}}>Par {selCourse.holes.reduce((s,h)=>s+h.par,0)}</div></div><button onClick={()=>{if(activeLeagueMatch&&!activeLeagueMatch.lockCourse&&!isLive&&!hasProgress)setSelCourse(null);else quitRound();}} style={{...btnS(false),padding:"4px 10px",fontSize:11}}>{isLive||hasProgress||activeLeagueMatch?.lockCourse?"Quit":"Change"}</button></div>
        {/* 9/18 Hole Toggle */}
        {isSpectator&&<><div style={{background:"rgba(138,180,248,0.08)",border:`1px solid ${C.blue}`,borderRadius:8,padding:10,fontSize:12,textAlign:"center",color:C.blue}}>{liveOver?"This round is finished. The scorekeeper saves everyone's card.":`👀 ${liveData?.host||"The host"} is keeping score. This card updates live.`}</div>{ScorecardView()}</>}
        {!activeLeagueMatch&&!isLive&&!hasProgress&&<div style={{display:"flex",gap:8}}>
          <button onClick={()=>setHoleCount(18)} style={{flex:1,padding:10,borderRadius:8,border:holeCount===18?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:holeCount===18?C.accent:C.card,color:holeCount===18?C.white:C.muted,cursor:"pointer",fontSize:13,fontWeight:600}}>18 Holes</button>
          <button onClick={()=>setHoleCount(9)} style={{flex:1,padding:10,borderRadius:8,border:holeCount===9?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:holeCount===9?C.accent:C.card,color:holeCount===9?C.white:C.muted,cursor:"pointer",fontSize:13,fontWeight:600}}>9 Holes</button>
        </div>}
        {holeCount===9&&!isLive&&!hasProgress&&!activeLeagueMatch?.lockNine&&<div style={{display:"flex",gap:8}}>
          <button onClick={()=>setNineType("front")} style={{flex:1,padding:8,borderRadius:8,border:nineType==="front"?`2px solid ${C.blue}`:`1px solid ${C.border}`,background:nineType==="front"?"rgba(138,180,248,0.1)":C.card,color:nineType==="front"?C.blue:C.muted,cursor:"pointer",fontSize:12,fontWeight:600}}>Front 9 (1-9)</button>
          <button onClick={()=>setNineType("back")} style={{flex:1,padding:8,borderRadius:8,border:nineType==="back"?`2px solid ${C.blue}`:`1px solid ${C.border}`,background:nineType==="back"?"rgba(138,180,248,0.1)":C.card,color:nineType==="back"?C.blue:C.muted,cursor:"pointer",fontSize:12,fontWeight:600}}>Back 9 (10-18)</button>
        </div>}
        {!isSpectator&&<div style={{display:"flex",gap:8}}>
          <div style={{flex:1,background:C.card,borderRadius:12,padding:12,border:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><div style={{fontWeight:600,fontSize:13}}>🙈 Hidden</div><div style={{fontSize:10,color:C.muted}}>Tournament</div></div><button onClick={()=>setHideScores(h=>!h)} style={{width:48,height:26,borderRadius:13,border:"none",cursor:"pointer",position:"relative",background:hideScores?C.greenLt:C.card2,transition:"all 0.2s"}}><div style={{width:20,height:20,borderRadius:10,background:C.white,position:"absolute",top:3,left:hideScores?25:3,transition:"left 0.2s"}}/></button></div>
          <div style={{flex:1,background:C.card,borderRadius:12,padding:12,border:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><div style={{fontWeight:600,fontSize:13}}>📊 Handicaps</div><div style={{fontSize:10,color:C.muted}}>Adjusted</div></div><button onClick={()=>setUseHdcp(h=>!h)} style={{width:48,height:26,borderRadius:13,border:"none",cursor:"pointer",position:"relative",background:useHdcp?C.greenLt:C.card2,transition:"all 0.2s"}}><div style={{width:20,height:20,borderRadius:10,background:C.white,position:"absolute",top:3,left:useHdcp?25:3,transition:"left 0.2s"}}/></button></div>
        </div>}
        <div style={{background:C.card,borderRadius:12,padding:14,border:`1px solid ${C.border}`}}>
          <div style={{fontWeight:600,marginBottom:8}}>Players {isLive&&<span style={{fontSize:10,color:C.muted,fontWeight:400}}>(live synced)</span>}</div>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:8}}>{roundPlayers.map(p=>(<span key={p} style={{background:C.accent,padding:"4px 10px",borderRadius:20,fontSize:12}}>{p}{p===me&&isLive?" (you)":""} {!isLive&&<span onClick={()=>{setRoundPlayers(rp=>rp.filter(x=>x!==p));setHdcps(h=>{const n={...h};delete n[p];return n;});}} style={{cursor:"pointer",opacity:0.6,marginLeft:4}}>×</span>}</span>))}</div>
          {!isLive&&<div style={{display:"flex",flexWrap:"wrap",gap:4}}>{playerNames.filter(n=>!roundPlayers.includes(n)).map(n=>(<button key={n} onClick={()=>addToRound(n)} style={{background:C.card2,border:`1px solid ${C.border}`,color:C.text,padding:"6px 12px",borderRadius:8,fontSize:12,cursor:"pointer"}}>{n}</button>))}</div>}
        </div>
        {useHdcp&&!isSpectator&&roundPlayers.length>0&&<div style={{background:C.card,borderRadius:12,padding:14,border:`1px solid ${C.border}`}}><div style={{fontWeight:600,marginBottom:8,fontSize:13}}>Handicap Course Par</div>{roundPlayers.map(p=>(<div key={p} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"4px 0",borderBottom:`1px solid ${C.border}`}}><span style={{fontSize:12,fontWeight:600}}>{p}</span><input value={hdcps[p]||""} onChange={e=>setHdcps(h=>({...h,[p]:parseInt(e.target.value)||0}))} placeholder="72" style={{...smallInput,width:50}}/></div>))}</div>}
        {!isLive&&roundPlayers.length>0&&<>
          <div style={{background:C.card,borderRadius:12,padding:14,border:`1px solid ${C.border}`}}><div style={{fontWeight:600,marginBottom:8,fontSize:13}}>📡 Live Scoring Mode</div><div style={{display:"flex",gap:8}}><button onClick={()=>setLiveScoreMode("keeper")} style={{flex:1,padding:10,borderRadius:8,border:liveScoreMode==="keeper"?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:liveScoreMode==="keeper"?C.accent:C.card2,color:C.text,cursor:"pointer",fontSize:11,textAlign:"center"}}><div style={{fontWeight:700}}>1 Scorekeeper</div><div style={{fontSize:9,color:C.muted,marginTop:2}}>Host keeps all scores</div></button><button onClick={()=>setLiveScoreMode("self")} style={{flex:1,padding:10,borderRadius:8,border:liveScoreMode==="self"?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:liveScoreMode==="self"?C.accent:C.card2,color:C.text,cursor:"pointer",fontSize:11,textAlign:"center"}}><div style={{fontWeight:700}}>Self Score</div><div style={{fontSize:9,color:C.muted,marginTop:2}}>Everyone scores themselves</div></button></div></div>
          <button onClick={goLive} style={{...btnS(false),width:"100%",padding:12,fontSize:14,background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.3)",color:C.red}}>📡 Go Live — Share with Friends</button>
        </>}
        {isLive&&<div style={{background:C.card,borderRadius:12,padding:14,border:"1px solid rgba(239,68,68,0.3)"}}><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}><div style={{display:"flex",alignItems:"center",gap:6}}><div style={{width:8,height:8,borderRadius:4,background:C.red,animation:"pulse 1.5s infinite"}}/><span style={{fontWeight:700,color:C.red,fontSize:13}}>LIVE ROUND</span></div><button onClick={leaveLive} style={{background:"transparent",border:`1px solid ${C.border}`,color:C.muted,borderRadius:6,padding:"3px 8px",cursor:"pointer",fontSize:10}}>{liveData.host===me?"End Live":"Leave"}</button></div><div style={{textAlign:"center",padding:"8px 0"}}><div style={{fontSize:11,color:C.muted}}>Share this code with friends:</div><div style={{fontSize:36,fontWeight:700,letterSpacing:8,color:C.white,marginTop:4}}>{liveData.code}</div><div style={{fontSize:11,color:C.muted,marginTop:4}}>{liveScoreMode==="keeper"?"Mode: 1 Scorekeeper (host keeps all scores)":"Mode: Everyone scores themselves"}</div><button onClick={shareLive} style={{...btnS(false),marginTop:8,padding:"6px 14px",fontSize:12}}>🔗 Share link</button></div><div style={{display:"flex",flexWrap:"wrap",gap:4,marginTop:8}}>{liveData.players.map(p=><span key={p} style={{background:C.accent,padding:"3px 8px",borderRadius:12,fontSize:11,color:p===me?C.greenLt:C.text}}>{p}{p===me?" (you)":""}{p===liveData.host?" 👑":""}</span>)}</div></div>}
        {roundPlayers.length>0&&!isSpectator&&<div style={{display:"flex",gap:8}}><button onClick={()=>startPlay("holes")} style={{...btnS(true),flex:1,padding:14,fontSize:15}}>⛳ Shot-by-Shot</button><button onClick={()=>startPlay("quick")} style={{...btnS(false),padding:14,fontSize:12}}>Quick Score</button></div>}
      </>}

      {/* ═══ SHOT-BY-SHOT ═══ */}
      {selCourse&&playMode==="holes"&&curHD&&<>
        {LiveBadge()}
        {(()=>{
          // Compute per-player running total + ± par for everything they've
          // actually scored so far on this round, so it's visible during play.
          const totals = roundPlayers.map(p => {
            const sc = allScores[p] || [];
            const playedScores = sc.filter(v => v != null);
            if (!playedScores.length || !selCourse) return null;
            const tot = playedScores.reduce((s, v) => s + v, 0);
            // Match par against the same holes the player has actually played
            // — find which indices are non-null.
            let parSoFar = 0;
            sc.forEach((v, i) => { if (v != null && selCourse.holes[i]) parSoFar += selCourse.holes[i].par; });
            return { p, tot, parSoFar, diff: tot - parSoFar };
          }).filter(Boolean);
          if (!totals.length) return null;
          return (
            <div style={{display:"flex",gap:6,flexWrap:"wrap",justifyContent:"center",fontSize:10,padding:"2px 0"}}>
              {totals.map(({p, tot, parSoFar, diff}) => (
                <div key={p} style={{background:C.card2,padding:"3px 8px",borderRadius:6,border:`1px solid ${C.border}`,display:"flex",gap:5,alignItems:"center"}}>
                  <span style={{color:C.muted,fontSize:9}}>{p===me?"You":p}</span>
                  <span style={{fontWeight:700}}>{tot}</span>
                  <span style={{fontWeight:700,color:diff<0?C.red:diff>0?C.greenLt:C.muted}}>{diff===0?"E":diff>0?`+${diff}`:diff}</span>
                </div>
              ))}
            </div>
          );
        })()}
        <div style={{background:"linear-gradient(135deg,rgba(74,170,74,0.12),rgba(74,170,74,0.04))",border:`1px solid ${C.greenLt}`,borderRadius:12,padding:"10px 14px",display:"flex",justifyContent:"space-between",alignItems:"center"}}><div><h2 style={{margin:0,fontSize:22,fontWeight:800,letterSpacing:0.5}}>Hole {curHole+1} <span style={{fontWeight:400,fontSize:13,color:C.muted}}>of {holeCount===9?(nineType==="back"?"18":"9"):"18"}</span></h2><div style={{fontSize:13,color:C.text,marginTop:2}}><strong style={{color:C.greenLt}}>Par {curHD.par}</strong> <span style={{color:C.muted}}>·</span> <strong>{fmtR(curHD.range)}</strong>{holeCount===9&&<span style={{color:C.blue,marginLeft:6,fontSize:11}}>{nineType==="front"?"Front 9":"Back 9"}</span>}{curHD.mustHit&&<span style={{marginLeft:8,background:"#8a5acc",color:"#fff",padding:"2px 8px",borderRadius:4,fontSize:11,fontWeight:700}}>MUST HIT {curHD.mustHit}</span>}</div></div><button onClick={()=>setShowScorecard(s=>!s)} style={{...btnS(false),padding:"4px 10px",fontSize:11}}>📋</button></div>
        {showScorecard&&ScorecardView()}
        {roundPlayers.map((p,pIdx)=>{
          const hs=holeState[p]||{shots:[],total:0,onGreen:false,putts:0,done:false,score:null};
          const need=calcNeed(hs,curHD);
          const mustHitMet=!curHD.mustHit||hs.shots.some(s=>s.type==="slide"&&s.val===curHD.mustHit);
          const isMyTurn=(!isLive||liveScoreMode==="keeper"||p===me);
          const showPlayer=(!isLive||liveScoreMode==="keeper"||(liveScoreMode==="self"&&p===me));
          if(!showPlayer)return null;
          return<div key={p} style={{background:C.card,borderRadius:12,padding:12,border:`1px solid ${hs.done?C.greenLt:C.border}`,opacity:hs.done?0.7:1}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
              <div style={{fontWeight:700,fontSize:14}}>{p}{isLive&&p!==me?<span style={{color:C.blue,fontSize:10}}> 📡</span>:""}</div>
              {!hs.shots.length&&allScores[p]?.[curHole]!=null?<div style={{fontSize:12,color:C.muted}}>Scored <strong style={{color:C.text,fontSize:16}}>{allScores[p][curHole]}</strong></div>:hs.done?<div style={{display:"flex",alignItems:"center",gap:4}}><span style={{fontWeight:700,fontSize:16}}>{hs.score}</span>{curHD&&<span style={{fontSize:11,color:scoreName(hs.score,curHD.par,hs.holeOut).c}}>{scoreName(hs.score,curHD.par,hs.holeOut).l}</span>}</div>
              :need?<div style={{fontSize:17,color:need.dir==="add"?C.greenLt:C.blue,fontWeight:800,letterSpacing:0.3}}>Need <span style={{fontSize:20}}>{need.lo===need.hi?need.lo:`${need.lo}-${need.hi}`}</span> <span style={{fontSize:11,fontWeight:500,color:C.muted}}>({need.dir==="add"?"slide up":"slide back"})</span></div>
              :hs.onGreen?<div style={{fontSize:14,color:C.greenLt,fontWeight:700}}>🏁 On the Green</div>:null}
            </div>
            {curHD.mustHit&&!hs.done&&(
              <div style={{fontSize:11,fontWeight:600,padding:"4px 8px",borderRadius:4,marginBottom:6,background:mustHitMet?"rgba(74,170,74,0.12)":"rgba(138,90,204,0.18)",color:mustHitMet?C.greenLt:"#c79aff",border:`1px solid ${mustHitMet?"rgba(74,170,74,0.4)":"rgba(138,90,204,0.5)"}`}}>
                {mustHitMet?`✓ Hit a ${curHD.mustHit}`:`🎯 Must still hit a ${curHD.mustHit}`}
              </div>
            )}
            <div style={{display:"flex",flexWrap:"wrap",gap:3,marginBottom:6}}>{hs.shots.map((s,i)=>{let c=C.text,bg=C.card2,label="";if(s.type==="slide"){label=s.dir==="sub"?`-${s.val}`:`+${s.val}`;bg=s.dir==="sub"?"rgba(138,180,248,0.15)":"rgba(74,170,74,0.15)";c=s.dir==="sub"?C.blue:C.greenLt;}else if(s.type==="OB"){label="OB";bg="rgba(239,68,68,0.15)";c=C.red;}else if(s.type==="putt"){label=s.val==="Made"?"✓":"Miss";bg=s.val==="Made"?"rgba(74,170,74,0.15)":"rgba(138,180,248,0.15)";c=s.val==="Made"?C.greenLt:C.blue;}else if(s.type==="holeout"){label="🎯 HOLE OUT";bg="rgba(255,107,0,0.15)";c="#ff6b00";}return<span key={i} style={{padding:"2px 6px",borderRadius:4,fontSize:10,fontWeight:600,background:bg,color:c}}>{label}</span>;})}</div>
            {!hs.done&&isMyTurn&&<>
              {!hs.onGreen&&<div style={{marginBottom:4}}>
                <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:6,marginBottom:6}}>
                  {[1,2,3,4,5,6,7,8,9].map(n=>(<button key={n} onClick={()=>recordShot(p,n)} style={{height:48,borderRadius:8,border:`1px solid ${C.border}`,background:C.card2,color:C.text,cursor:"pointer",fontSize:18,fontWeight:700}}>{n}</button>))}
                </div>
                <div style={{display:"flex",gap:6}}>
                  <button onClick={()=>recordShot(p,"OB")} style={{flex:1,height:40,borderRadius:8,border:"1px solid rgba(239,68,68,0.4)",background:"rgba(239,68,68,0.1)",color:C.red,cursor:"pointer",fontSize:13,fontWeight:700}}>OB</button>
                  <button onClick={()=>recordShot(p,"HOLEOUT")} style={{flex:1,height:40,borderRadius:8,border:"1px solid rgba(255,107,0,0.4)",background:"rgba(255,107,0,0.1)",color:"#ff6b00",cursor:"pointer",fontSize:13,fontWeight:700}}>🎯 Hole Out</button>
                </div>
              </div>}
              {hs.onGreen&&<div style={{display:"flex",gap:4,marginBottom:4}}><button onClick={()=>recordShot(p,"MISS")} style={{flex:1,padding:10,borderRadius:8,border:"1px solid rgba(239,68,68,0.4)",background:"rgba(239,68,68,0.1)",color:C.red,cursor:"pointer",fontWeight:700}}>Putt: Miss</button><button onClick={()=>recordShot(p,"MADE")} style={{flex:1,padding:10,borderRadius:8,border:`1px solid ${C.greenLt}`,background:"rgba(74,170,74,0.1)",color:C.greenLt,cursor:"pointer",fontWeight:700}}>Putt: Made ✓</button></div>}
              {hs.shots.length>0&&<button onClick={()=>undoShot(p)} style={{background:"transparent",border:`1px solid ${C.border}`,color:C.muted,padding:"4px 8px",borderRadius:4,cursor:"pointer",fontSize:10}}>↩ Undo</button>}
            </>}
          </div>;
        })}
        <div style={{display:"flex",gap:8}}>
          {curHole>firstHole&&<button onClick={goToPrevHole} style={{...btnS(false),padding:"10px 16px",fontSize:12}}>← Hole {curHole}</button>}
          <button onClick={finishHole} style={{...btnS(true),flex:1,padding:14,fontSize:15}}>{curHole<lastHole?`Hole ${curHole+1} Done →`:"Finish Round"}</button>
        </div>
        <button onClick={quitRound} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:11,padding:8}}>Quit round</button>
      </>}

      {/* ═══ QUICK SCORE ═══ */}
      {selCourse&&playMode==="quick"&&<>
        {LiveBadge()}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><h2 style={{margin:0,fontSize:16}}>Quick Score — {selCourse.name}</h2><button onClick={()=>setPlayMode("setup")} style={{...btnS(false),padding:"4px 10px",fontSize:11}}>← Back</button></div>
        {holeCount===18&&<div style={{display:"flex",gap:4,marginBottom:4}}><button onClick={()=>setNine(0)} style={{flex:1,padding:8,borderRadius:8,border:nine===0?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:nine===0?C.accent:C.card,color:nine===0?C.white:C.muted,cursor:"pointer",fontSize:12,fontWeight:600}}>Front 9</button><button onClick={()=>setNine(1)} style={{flex:1,padding:8,borderRadius:8,border:nine===1?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:nine===1?C.accent:C.card,color:nine===1?C.white:C.muted,cursor:"pointer",fontSize:12,fontWeight:600}}>Back 9</button></div>}
        {(()=>{
          const qStart=holeCount===9?(nineType==="back"?9:0):(nine*9);
          const qEnd=qStart+9;
          const qLabel=holeCount===9?(nineType==="front"?"OUT":"IN"):(nine===0?"OUT":"IN");
          return <div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:10,minWidth:420}}><thead><tr style={{background:C.accent}}><th style={{padding:"4px 6px",textAlign:"left",minWidth:50}}>HOLE</th>{selCourse.holes.slice(qStart,qEnd).map(h=><th key={h.num} style={{padding:"4px 2px",textAlign:"center",minWidth:30}}>{h.num}</th>)}<th style={{padding:"4px 4px",textAlign:"center",minWidth:35}}>{qLabel}</th></tr></thead><tbody>
          <tr style={{background:C.card2}}><td style={{padding:"3px 6px",fontWeight:600,color:C.greenLt,fontSize:9}}>RANGE</td>{selCourse.holes.slice(qStart,qEnd).map(h=><td key={h.num} style={{textAlign:"center",fontSize:8,color:C.muted}}>{fmtR(h.range)}{h.mustHit?<div style={{color:"#c79aff",fontWeight:700,fontSize:8}}>!{h.mustHit}</div>:null}</td>)}<td/></tr>
          <tr><td style={{padding:"3px 6px",fontWeight:600}}>PAR</td>{selCourse.holes.slice(qStart,qEnd).map(h=><td key={h.num} style={{textAlign:"center"}}>{h.par}</td>)}<td style={{textAlign:"center",fontWeight:700}}>{calcPar(selCourse.holes,qStart,qEnd)}</td></tr>
          {roundPlayers.map(p=>{const sc=allScores[p]||Array(18).fill(null);return<tr key={p} style={{borderTop:`1px solid ${C.border}`}}><td style={{padding:"3px 6px",fontWeight:600,fontSize:9}}>{p}</td>{selCourse.holes.slice(qStart,qEnd).map((h,i)=>{const idx=qStart+i;return<td key={h.num} style={{padding:"2px"}}><input value={sc[idx]??""} inputMode="numeric" disabled={!scorers.includes(p)} onChange={e=>setQuickScore(p,idx,e.target.value)} style={{...smallInput,width:"100%",fontSize:11,color:sc[idx]!=null&&sc[idx]<h.par?C.red:sc[idx]!=null&&sc[idx]>h.par?C.greenLt:C.text}}/></td>;})} <td style={{textAlign:"center",fontWeight:700,fontSize:10}}>{sc.slice(qStart,qEnd).reduce((s,v)=>s+(v||0),0)||"-"}</td></tr>;})}
          </tbody></table></div>;
        })()}
        {roundPlayers.map(p=>{const sc=allScores[p]||Array(18).fill(null);const startIdx=holeCount===9?(nineType==="back"?9:0):0;const endIdx=startIdx+holeCount;const tot=sc.slice(startIdx,endIdx).reduce((s,v)=>s+(v||0),0);const par=selCourse.holes.slice(startIdx,endIdx).reduce((s,h)=>s+h.par,0);return tot>0&&<div key={p} style={{display:"flex",justifyContent:"space-between",padding:"4px 0",fontSize:12}}><span style={{fontWeight:600}}>{p}</span><span><strong>{tot}</strong> <RelPar s={tot} p={par}/></span></div>;})}
        {allHolesFilled?<button onClick={()=>setPlayMode("review")} style={{...btnS(true),width:"100%",padding:14,fontSize:15,marginTop:8}}>Review & Save{blank.length>0?` without ${blank.join(", ")}`:""}</button>
        :<div style={{textAlign:"center",padding:"8px 0",fontSize:12,color:C.muted,marginTop:8}}>Fill in all {holeCount} holes to review & save</div>}
        <button onClick={quitRound} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:11,padding:8}}>Quit round</button>
      </>}

      {/* ═══ REVIEW ═══ */}
      {selCourse&&playMode==="review"&&<>
        <h2 style={{margin:0,fontSize:18}}>📋 Round Review {holeCount===9&&<span style={{fontSize:13,fontWeight:400,color:C.muted}}>({nineType==="front"?"Front 9":"Back 9"})</span>}</h2>
        {(()=>{
          const rvNines=holeCount===9?(nineType==="back"?[9]:[0]):[0,9];
          const startIdx=holeCount===9?(nineType==="back"?9:0):0;
          const endIdx=startIdx+holeCount;
          const playedPar=selCourse.holes.slice(startIdx,endIdx).reduce((s,h)=>s+h.par,0);
          return <>
            <div style={{background:C.card,borderRadius:12,padding:12,border:`1px solid ${C.border}`,overflowX:"auto"}}>{rvNines.map(start=>(<table key={start} style={{width:"100%",borderCollapse:"collapse",fontSize:9,marginBottom:rvNines.length>1&&start===0?6:0,minWidth:420}}><thead><tr style={{background:C.accent}}><th style={{padding:"4px 6px",textAlign:"left",minWidth:50}}>HOLE</th>{selCourse.holes.slice(start,start+9).map(h=><th key={h.num} style={{padding:"3px 2px",textAlign:"center",minWidth:24}}>{h.num}</th>)}<th style={{padding:"3px 4px",textAlign:"center",minWidth:30}}>{start===0?"OUT":"IN"}</th>{((start===9&&holeCount===18)||(holeCount===9))&&holeCount===18&&<th style={{padding:"3px 4px",textAlign:"center",minWidth:30}}>TOT</th>}</tr></thead><tbody>{selCourse.holes.some(h=>h.mustHit)&&<tr style={{background:"rgba(138,90,204,0.12)"}}><td style={{padding:"2px 6px",fontWeight:700,color:"#c79aff",fontSize:9}}>MUST</td>{selCourse.holes.slice(start,start+9).map(h=><td key={h.num} style={{textAlign:"center",fontSize:9,color:"#c79aff",fontWeight:700}}>{h.mustHit||"—"}</td>)}<td/>{start===9&&holeCount===18&&<td/>}</tr>}<tr><td style={{padding:"2px 6px",fontWeight:600}}>PAR</td>{selCourse.holes.slice(start,start+9).map(h=><td key={h.num} style={{textAlign:"center"}}>{h.par}</td>)}<td style={{textAlign:"center",fontWeight:700}}>{calcPar(selCourse.holes,start,start+9)}</td>{start===9&&holeCount===18&&<td style={{textAlign:"center",fontWeight:700,color:C.greenLt}}>{playedPar}</td>}</tr>{roundPlayers.map(p=>{const sc=allScores[p]||Array(18).fill(null);return<tr key={p} style={{borderTop:`1px solid ${C.border}`}}><td style={{padding:"2px 6px",fontWeight:600,fontSize:8}}>{p}</td>{selCourse.holes.slice(start,start+9).map((h,i)=>{const idx=start+i;const v=sc[idx];return<td key={h.num} style={{textAlign:"center",fontWeight:700,color:v===1?"#ff6b00":v!=null&&v<h.par?C.red:v!=null&&v>h.par?C.greenLt:v!=null?C.text:C.muted}}>{v??"-"}</td>;})}<td style={{textAlign:"center",fontWeight:700}}>{sc.slice(start,start+9).reduce((s,v)=>s+(v||0),0)||"-"}</td>{start===9&&holeCount===18&&<td style={{textAlign:"center",fontWeight:700,color:C.greenLt}}>{sc.reduce((s,v)=>s+(v||0),0)||"-"}</td>}</tr>;})}</tbody></table>))}</div>
            {roundPlayers.map(p=>{const sc=allScores[p]||Array(18).fill(null);const tot=sc.slice(startIdx,endIdx).reduce((s,v)=>s+(v||0),0);const hio=countHIO(sc.slice(startIdx,endIdx));const hasShots=(allShotLogs[p]||[]).some(h=>h&&h.length>0);return<div key={p} style={{background:C.card,borderRadius:8,padding:10,border:`1px solid ${C.border}`,display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,flexWrap:"wrap"}}><div><div style={{fontWeight:700}}>{p}</div>{useHdcp&&hdcps[p]&&<div style={{fontSize:10,color:C.blue}}>HDCP: {hdcps[p]} · Adj: {tot-hdcps[p]}</div>}</div>{!hasShots&&<div style={{display:"flex",alignItems:"center",gap:6,fontSize:11,color:C.muted}}><span>Putts:</span><input value={quickPutts?.[p]??""} onChange={e=>{const v=e.target.value.replace(/[^0-9]/g,"");setQuickPutts(prev=>({...(prev||{}),[p]:v}));}} placeholder="—" inputMode="numeric" style={{padding:"4px 6px",border:`1px solid ${C.border}`,borderRadius:4,background:C.card2,color:C.text,fontSize:12,width:46,textAlign:"center"}}/></div>}<div style={{textAlign:"right"}}><div style={{fontSize:20,fontWeight:700}}>{tot} <RelPar s={tot} p={playedPar}/></div>{hio>0&&<div style={{fontSize:10,color:"#ff6b00"}}>🎯 {hio} hole-in-one{hio>1?"s":""}</div>}</div></div>;})}
          </>;
        })()}
        {scorers.map(p=>{const miss=missingHoles(p);if(!miss.length)return null;if(!anyScore(p))return <div key={p} style={{fontSize:12,color:C.muted,textAlign:"center"}}>{p} has no scores, so no card will be saved for them.</div>;return <div key={p} style={{background:"rgba(212,184,74,0.08)",border:`1px solid ${C.gold}`,borderRadius:8,padding:10,fontSize:12}}><div><strong>{p}</strong> still needs a score. Tap a hole to fill it in:</div><div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:8}}>{miss.map(h=><button key={h} onClick={()=>editHole(h)} style={{...btnS(true),padding:"6px 12px",fontSize:12}}>{h+1}</button>)}{scorers.length>1&&<button onClick={()=>dropPlayer(p)} style={{...btnS(false),padding:"6px 12px",fontSize:11}}>Leave {p} out</button>}</div></div>;})}
        <div style={{display:"flex",gap:8}}>
          <button onClick={()=>editHole(firstHole)} style={{...btnS(false),padding:12}}>← Edit</button>
          <button onClick={saveRound} disabled={saving||!allHolesFilled} style={{...btnS(true),flex:1,padding:14,fontSize:15,opacity:saving||!allHolesFilled?0.5:1}}>{saving==="slow"?"Waiting for signal…":saving?"Saving…":"💾 Save Round"}</button>
          <button onClick={generateShareCard} style={{...btnS(false),padding:"12px 16px",fontSize:12}}>📤</button>
        </div>
        {/* Hidden share render for review screen */}
        {renderReviewShareCard(shareFor)}
        <button onClick={quitRound} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:11,padding:8}}>Quit without saving</button>
      </>}
    </div>
  );
}
