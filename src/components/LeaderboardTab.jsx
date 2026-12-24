import { C } from "../utils/theme.js";
import { RelPar, countHIO, isRoundSealed, computeAchievements, effectiveMatchType, isLeagueRound, isRoundHiddenForDisplay, championshipFingerprints, roundHoleCount, fmtHcp } from "../utils/helpers.jsx";

const PUTTS_MIN_ROUNDS = 3;

export default function LeaderboardTab({ me, playerStats, rounds, deleteRoundFromDB, leagueMatches, openRoundDetail, openPlayerProfile, allCourses, lbHoleFilter, setLbHoleFilter, statsMode, setStatsMode, lvlFilter, setLvlFilter }) {
  const champFps = championshipFingerprints(leagueMatches);
  const modeMatch = r => statsMode==="league" ? isLeagueRound(r, champFps) : statsMode==="regular" ? !isLeagueRound(r, champFps) : true;
  const lvlMatch = r => lvlFilter==="all" || r.courseLevel===lvlFilter;
  const getAvgPutts = (name) => {
    const pr = rounds.filter(r => r.player === name && r.totalPutts != null && roundHoleCount(r)===lbHoleFilter && !isRoundSealed(r, leagueMatches, me) && modeMatch(r) && lvlMatch(r));
    if (pr.length < PUTTS_MIN_ROUNDS) return null;
    return Math.round(pr.reduce((s, r) => s + r.totalPutts, 0) / pr.length * 10) / 10;
  };
  // Hide the Avg Putts column entirely if no player has enough data — Quick
  // Score rounds don't track putts so a half-empty column looks broken.
  const showPuttsColumn = playerStats.some(p => getAvgPutts(p.name) != null);

  const filteredRounds = rounds.filter(r => roundHoleCount(r)===lbHoleFilter && modeMatch(r) && lvlMatch(r));

  // Achievement leaders
  const achievementLeaders = (() => {
    const names = playerStats.map(p => p.name);
    const allAch = {};
    names.forEach(n => { allAch[n] = computeAchievements(n, rounds, leagueMatches, allCourses, me); });

    const categories = [
      { emoji: "🔥", label: "League Win Streak", key: "leagueWinStreak", extract: a => a.leagueWinStreak.best },
      { emoji: "📉", label: "Under Par Streak", key: "underParStreak", extract: a => a.underParStreak.best },
      { emoji: "🎯", label: "Most Hole-in-Ones", key: "totalHIO", extract: a => a.totalHIO },
      { emoji: "🦅", label: "Most Birdies (round)", key: "mostBirdies", extract: a => a.mostBirdies },
      { emoji: "💀", label: "Biggest Match Win", key: "biggestWin", extract: a => a.biggestWin },
      { emoji: "⛳", label: "Best Score to Par", key: "bestToPar", extract: a => a.bestToPar, lower: true },
    ];

    return categories.map(cat => {
      let bestPlayer = null, bestVal = cat.lower ? Infinity : -Infinity;
      names.forEach(n => {
        const val = cat.extract(allAch[n]);
        if (val == null) return;
        if (cat.lower ? val < bestVal : val > bestVal) { bestVal = val; bestPlayer = n; }
      });
      const display = cat.lower ? (bestVal === Infinity ? "-" : bestVal > 0 ? `+${bestVal}` : bestVal === 0 ? "E" : bestVal) : (bestVal === -Infinity ? "-" : bestVal);
      return { ...cat, leader: bestPlayer || "-", record: display };
    });
  })();

  return (
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",flexWrap:"wrap",gap:6}}>
        <h2 style={{margin:0,fontSize:18}}>📊 Leaderboard</h2>
        <div style={{display:"flex",gap:4}}>
          <button onClick={()=>setLbHoleFilter(18)} style={{padding:"4px 12px",borderRadius:6,border:lbHoleFilter===18?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:lbHoleFilter===18?C.accent:"transparent",color:lbHoleFilter===18?C.white:C.muted,cursor:"pointer",fontSize:11,fontWeight:600}}>18H</button>
          <button onClick={()=>setLbHoleFilter(9)} style={{padding:"4px 12px",borderRadius:6,border:lbHoleFilter===9?`2px solid ${C.greenLt}`:`1px solid ${C.border}`,background:lbHoleFilter===9?C.accent:"transparent",color:lbHoleFilter===9?C.white:C.muted,cursor:"pointer",fontSize:11,fontWeight:600}}>9H</button>
        </div>
      </div>
      <div style={{display:"flex",gap:4,justifyContent:"flex-end",flexWrap:"wrap"}}>
        {[["all","All"],["regular","Regular"],["league","League"]].map(([v,l])=>(
          <button key={v} onClick={()=>setStatsMode(v)} style={{padding:"3px 10px",borderRadius:6,border:statsMode===v?`2px solid ${C.gold}`:`1px solid ${C.border}`,background:statsMode===v?"rgba(212,184,74,0.15)":"transparent",color:statsMode===v?C.gold:C.muted,cursor:"pointer",fontSize:10,fontWeight:600}}>{l}</button>
        ))}
      </div>
      <div style={{display:"flex",gap:4,justifyContent:"flex-end",flexWrap:"wrap"}}>
        {[["all","All"],["Easy","Easy"],["Medium","Medium"],["Hard","Hard"],["Expert","Expert"]].map(([v,l])=>{const col=v==="Easy"?"#22c55e":v==="Medium"?"#3b82f6":v==="Hard"?"#f59e0b":v==="Expert"?"#ef4444":C.greenLt;return (
          <button key={v} onClick={()=>setLvlFilter(v)} style={{padding:"3px 10px",borderRadius:6,border:lvlFilter===v?`2px solid ${col}`:`1px solid ${C.border}`,background:lvlFilter===v?"rgba(74,170,74,0.08)":"transparent",color:lvlFilter===v?col:C.muted,cursor:"pointer",fontSize:10,fontWeight:600}}>{l}</button>
        );})}
      </div>

      {/* Player Rankings */}
      <div style={{background:C.card,borderRadius:12,border:`1px solid ${C.border}`,overflow:"hidden"}}><div style={{overflowX:"auto"}}><table style={{width:"100%",borderCollapse:"collapse",fontSize:11,minWidth:440}}><thead><tr style={{background:C.accent}}><th style={{padding:"8px 6px",textAlign:"left"}}>#</th><th style={{padding:"8px 4px",textAlign:"left"}}>Player</th><th style={{padding:"8px 4px",textAlign:"center"}}>HDCP</th><th style={{padding:"8px 4px",textAlign:"center"}}>Rnds</th><th style={{padding:"8px 4px",textAlign:"center"}}>Best</th><th style={{padding:"8px 4px",textAlign:"center"}}>Avg</th><th style={{padding:"8px 4px",textAlign:"center"}}>🎯</th>{showPuttsColumn&&<th style={{padding:"8px 4px",textAlign:"center",color:C.blue}}>Putts</th>}</tr></thead><tbody>{playerStats.map((p,i)=>{
        const avgPutts = getAvgPutts(p.name);
        return (<tr key={p.name} style={{borderTop:`1px solid ${C.border}`,background:p.name===me?"rgba(74,170,74,0.06)":"transparent"}}><td style={{padding:"8px 6px",fontWeight:700,color:i===0?C.gold:i<3?C.greenLt:C.muted}}>{i+1}</td><td style={{padding:"8px 4px",fontWeight:600,cursor:"pointer",color:p.name===me?C.greenLt:C.text}} onClick={()=>openPlayerProfile(p.name)}>{p.name}</td><td style={{padding:"8px 4px",textAlign:"center",fontWeight:700,color:p.handicap!=null&&p.handicap<0?C.red:p.handicap!=null&&p.handicap>0?C.greenLt:C.text}}>{fmtHcp(p.handicap)}</td><td style={{padding:"8px 4px",textAlign:"center",color:C.muted}}>{p.rounds}</td><td style={{padding:"8px 4px",textAlign:"center"}}>{p.best??"-"}</td><td style={{padding:"8px 4px",textAlign:"center"}}>{p.avg??"-"}</td><td style={{padding:"8px 4px",textAlign:"center",color:"#ff6b00"}}>{p.holeInOnes||0}</td>{showPuttsColumn&&<td style={{padding:"8px 4px",textAlign:"center",color:C.blue}}>{avgPutts??"-"}</td>}</tr>);
      })}</tbody></table></div></div>

      {/* All Rounds */}
      <div style={{background:C.card,borderRadius:12,padding:14,border:`1px solid ${C.border}`}}><div style={{fontWeight:600,marginBottom:8}}>All Rounds ({lbHoleFilter}H)</div>{filteredRounds.map(r=>{const hio=r.holeInOnes||countHIO(r.scores)||0;const sealed=isRoundSealed(r,leagueMatches,me);const hidden=isRoundHiddenForDisplay(r,leagueMatches,rounds,me,champFps);const hc=roundHoleCount(r);const lvl=r.courseLevel;const lvlColor=lvl==="Easy"?"#22c55e":lvl==="Medium"?"#3b82f6":lvl==="Hard"?"#f59e0b":"#ef4444";const mt=effectiveMatchType(r,champFps);const matchTag=mt==="championship"?"🏆":mt==="playoff"?"⚡PO":mt==="league"?"⚡":mt==="pga"?"📺":null;const matchColor=mt==="championship"?C.gold:mt==="pga"?C.blue:C.greenLt;return<div key={r.id} onClick={()=>openRoundDetail(r)} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"6px 0",borderBottom:`1px solid ${C.border}`,fontSize:12,cursor:"pointer"}}><div><span style={{fontWeight:600}}>{r.player}</span><span style={{color:C.muted,fontSize:10,marginLeft:6}}>{r.course}</span>{lvl&&<span style={{fontSize:8,fontWeight:700,color:lvlColor,marginLeft:4}}>{lvl}</span>}{matchTag&&<span style={{fontSize:8,color:matchColor,marginLeft:3}}>{matchTag}</span>}{r.par3&&<span style={{fontSize:8,color:"#b48af8",marginLeft:3,fontWeight:700}}>P3</span>}{hc===9&&<span style={{color:C.blue,fontSize:9,marginLeft:4}}>9H</span>}<span style={{color:C.muted,fontSize:10,marginLeft:6}}>{r.date}</span></div><div style={{display:"flex",gap:6,alignItems:"center"}}>{sealed?<span style={{color:C.muted,fontSize:11}}>🔒 Sealed</span>:hidden?<span style={{color:C.muted,fontSize:11}}>🙈</span>:<><span style={{fontWeight:700}}>{r.total}</span><RelPar s={r.total} p={r.par}/></>}{!sealed&&hio>0&&<span style={{fontSize:10,color:"#ff6b00"}}>🎯{hio}</span>}{r.player===me&&<button onClick={e=>{e.stopPropagation();if(confirm(`Delete your round at ${r.course}?${r.sealedMatchId?" The league match result stays as it is.":""}`))deleteRoundFromDB(r.id);}} style={{background:"transparent",border:"none",color:C.muted,cursor:"pointer",fontSize:10,opacity:0.5}}>🗑</button>}</div></div>;})}</div>

      {/* Achievement Leaderboard (18H only) */}
      {lbHoleFilter===18 && <div style={{background:C.card,borderRadius:12,border:`1px solid ${C.border}`,overflow:"hidden"}}>
        <div style={{padding:"10px 14px",background:C.accent,fontWeight:700,fontSize:13}}>🏆 Achievement Leaders</div>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:11}}>
          <thead><tr style={{background:C.card2}}>
            <th style={{padding:"6px 10px",textAlign:"left"}}>Achievement</th>
            <th style={{padding:"6px 8px",textAlign:"left"}}>Leader</th>
            <th style={{padding:"6px 8px",textAlign:"center"}}>Record</th>
          </tr></thead>
          <tbody>
            {achievementLeaders.map((cat,i) => (
              <tr key={i} style={{borderTop:`1px solid ${C.border}`}}>
                <td style={{padding:"6px 10px"}}><span>{cat.emoji} {cat.label}</span></td>
                <td style={{padding:"6px 8px",fontWeight:600,color:C.greenLt,cursor:cat.leader!=="-"?"pointer":"default"}} onClick={()=>{if(cat.leader!=="-")openPlayerProfile(cat.leader);}}>{cat.leader}</td>
                <td style={{padding:"6px 8px",textAlign:"center",fontWeight:700,color:C.gold}}>{cat.record}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>}
    </div>
  );
}
