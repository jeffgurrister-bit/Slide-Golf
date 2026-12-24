// ─── COURSE GENERATION (with dedup) ─────────────────────
export const RAND_NAMES=["Whistling Pines","Shadow Ridge","Eagle Bluff","Iron Horse","Cedar Valley","Falcon Crest","Timber Ridge","Stone Creek","Hawk's Landing","Silver Lakes","Canyon Ridge","Elk Run","Fox Hollow","Bear Creek","Wolf Run","Deer Path","Osprey Point","Heron Bay","Pelican Hill","Cypress Point","Magnolia Springs","Willow Bend","Oak Hollow","Maple Ridge","Pine Valley","Birch Creek","Aspen Hills","Cherry Blossom","Dogwood Trails","Juniper Hills","Sawgrass Bluffs","Dunes West","Seaside Links","Ocean Breeze","Windswept Dunes","Links at Stonebridge","Royal Palms","Grand Oaks","Heritage Pines","Plantation Bay","Marsh Harbor","Tidal Creek","Sunset Cove","Moonlight Bay","Starlight Ranch","Thunder Canyon","Lightning Ridge","Storm Peak","Whispering Oaks","Hidden Falls","Crystal Springs","Emerald Hills","Diamond Creek","Ruby Falls","Sapphire Bay","Golden Eagle","Bronze Bell","Copper Ridge","Ironwood","Steelhead Run","Summit Ridge","Vista Grande","Panorama Hills","Horizon Links","Skyline Bluffs","Prairie Wind","Tallgrass","Buffalo Run","Bison Ridge","Mustang Creek","Stallion Springs","Colt Meadow","Bronco Hills","Pinto Valley","Maverick Ridge","Lakeside Links","River Bend","Mill Creek","Bridge Valley","Covered Bridge","Old Mill Run","Waterford Glen","Canterbury Downs","Wellington Park","Sherwood Forest","Nottingham Links","Windsor Greens","Kingston Heath","Stratford Hills","Oxford Run","Cambridge Links","Princeton Oaks","Yale Ridge","Stanford Hills","Dartmouth Green","Ridgewood CC","Lakeview National","Mountain Shadows","Desert Springs","Coral Ridge","Palm Desert Dunes","Cactus Canyon","Mesa Verde","Red Rock Canyon","Sandstone Ridge","Limestone Creek","Granite Falls","Marble Ridge","Obsidian Links","Flint Hills","Cobblestone Creek","Fieldstone Manor"];

export function generateCourse(difficulty,existingNames=[]){
  const avail=RAND_NAMES.filter(n=>!existingNames.includes(n));
  const name=avail.length?avail[Math.floor(Math.random()*avail.length)]:`Course ${Math.floor(Math.random()*1000)}`;
  const templates=[[4,5,4,4,3,4,4,3,4,4,4,3,5,4,4,3,4,5],[4,4,4,4,3,5,4,3,5,4,4,3,4,5,4,3,4,5],[4,5,3,4,4,4,4,3,4,4,4,3,5,4,4,3,4,4],[4,4,4,3,5,4,3,4,5,4,4,3,4,5,4,4,3,4],[5,4,4,3,4,4,3,4,5,4,3,4,5,4,4,3,4,4]];
  const tmpl=templates[Math.floor(Math.random()*templates.length)];
  const dm={Easy:{bM:0.6,tight:0.1,mx:16},Medium:{bM:0.8,tight:0.25,mx:19},Hard:{bM:1.0,tight:0.45,mx:21},Expert:{bM:1.2,tight:0.65,mx:23}}[difficulty]||{bM:1,tight:0.3,mx:21};
  const hO=Array.from({length:18},(_,i)=>i);for(let i=17;i>0;i--){const j=Math.floor(Math.random()*(i+1));[hO[i],hO[j]]=[hO[j],hO[i]];}
  const holes=tmpl.map((par,i)=>{const hcp=hO.indexOf(i)+1;let base=par===3?Math.round((3+Math.random()*5)*dm.bM):par===4?Math.round((10+Math.random()*5)*dm.bM):Math.round((15+Math.random()*4)*dm.bM);base=Math.max(2,Math.min(dm.mx,base));const isTight=par===3?true:hcp<=6?Math.random()<dm.tight+0.4:hcp<=12?Math.random()<dm.tight:Math.random()<dm.tight*0.3;const spread=isTight?0:hcp<=6?Math.floor(Math.random()*2):hcp<=12?Math.floor(Math.random()*3):1+Math.floor(Math.random()*3);
    // Reachability: one slide per stroke before the two putts, 9 max a slide
    // → par-3 ≤ 9, par-4 ≤ 18, par-5 ≤ 27.
    const reachMax=(par-2)*9;
    const lo=Math.max(2,Math.min(reachMax,base));
    const hi=Math.min(reachMax,Math.max(lo,lo+spread));
    return{num:i+1,par,range:[lo,hi]};});
  // No two holes on a course share a range. Each clash moves to the nearest
  // free range, first without widening the hole, then allowing it. Par 3s pick
  // first: they only have eight single numbers to choose from.
  const key=(a,b)=>`${a}-${b}`;
  const used=new Set();
  [...holes].sort((a,b)=>a.par-b.par).forEach(h=>{
    const[lo,hi]=h.range;if(!used.has(key(lo,hi))){used.add(key(lo,hi));return;}
    const cap=Math.min(dm.mx,(h.par-2)*9);
    for(const maxW of[Math.max(1,hi-lo),4])for(let dist=1;dist<16;dist++)for(let dlo=-dist;dlo<=dist;dlo++)for(const dhi of[dist-Math.abs(dlo),Math.abs(dlo)-dist]){
      const nl=lo+dlo,nh=hi+dhi;
      if(nl<2||nh>cap||nl>nh||nh-nl>maxW||(h.par===3&&nl!==nh)||used.has(key(nl,nh)))continue;
      h.range=[nl,nh];used.add(key(nl,nh));return;
    }
  });
  return{name,level:difficulty,holes,generated:true};
}
