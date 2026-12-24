// ─── PGA TOUR 2027 ──────────────────────────────────────
// Mon–Sun weeks from the tour's 2027 schedule (announced Aug 2026). Venues that
// were on the 2026 schedule reuse those exact holes; the four new ones and
// St. Andrews come from the scorecards in famousCourses.js. When two events
// share a week, the main one is listed. The FedExCup Fall isn't included.
import { PGA_2026 } from "./pga2026.js";
import { FAMOUS_COURSES } from "./famousCourses.js";

const at=(start,end,tournament,venue)=>{const{name,level,holes}=FAMOUS_COURSES.find(c=>c.name===venue);return{start,end,tournament,name,level,holes};};
export const PGA_2027=[
  at("2027-01-18","2027-01-24","The American Express","PGA West (Stadium Course)"),
  at("2027-01-25","2027-01-31","The Sentry","Torrey Pines (South)"),
  at("2027-02-01","2027-02-07","AT&T Pebble Beach Pro-Am","Pebble Beach Golf Links"),
  at("2027-02-08","2027-02-14","WM Phoenix Open","TPC Scottsdale (Stadium)"),
  at("2027-02-15","2027-02-21","The Genesis Invitational","Riviera Country Club"),
  at("2027-02-22","2027-02-28","Cognizant Classic","PGA National (Champion)"),
  at("2027-03-01","2027-03-07","Cadillac Championship","Trump Doral (Blue Monster)"),
  at("2027-03-08","2027-03-14","THE PLAYERS Championship","TPC Sawgrass (Stadium)"),
  at("2027-03-15","2027-03-21","Arnold Palmer Invitational","Bay Hill Club & Lodge"),
  at("2027-03-22","2027-03-28","Texas Children's Houston Open","Memorial Park GC"),
  at("2027-03-29","2027-04-04","Valero Texas Open","TPC San Antonio (Oaks)"),
  at("2027-04-05","2027-04-11","The Masters","Augusta National Golf Club"),
  at("2027-04-12","2027-04-18","RBC Heritage","Harbour Town Golf Links"),
  at("2027-04-19","2027-04-25","Zurich Classic of New Orleans","TPC Louisiana"),
  at("2027-04-26","2027-05-02","CJ Cup Byron Nelson","TPC Craig Ranch"),
  at("2027-05-03","2027-05-09","Valspar Championship","Innisbrook (Copperhead)"),
  at("2027-05-10","2027-05-16","Truist Championship","Quail Hollow Club"),
  at("2027-05-17","2027-05-23","PGA Championship","Fields Ranch East (PGA Frisco)"),
  at("2027-05-24","2027-05-30","Charles Schwab Challenge","Colonial Country Club"),
  at("2027-05-31","2027-06-06","the Memorial Tournament","Muirfield Village GC"),
  at("2027-06-07","2027-06-13","RBC Canadian Open","TPC Toronto"),
  at("2027-06-14","2027-06-20","U.S. Open","Pebble Beach Golf Links"),
  at("2027-06-21","2027-06-27","Travelers Championship","TPC River Highlands"),
  at("2027-06-28","2027-07-04","John Deere Classic","TPC Deere Run"),
  at("2027-07-05","2027-07-11","Genesis Scottish Open","The Renaissance Club"),
  at("2027-07-12","2027-07-18","The Open Championship","St. Andrews (Old Course)"),
  at("2027-07-19","2027-07-25","3M Open","TPC Twin Cities"),
  at("2027-07-26","2027-08-01","Sompo Championship","Silverado Resort (North)"),
  at("2027-08-02","2027-08-08","GO by Raymond James","Sedgefield CC"),
  at("2027-08-09","2027-08-15","FedEx St. Jude","TPC Southwind"),
  at("2027-08-16","2027-08-22","BMW Championship","Liberty National Golf Club"),
  at("2027-08-23","2027-08-29","Tour Championship","East Lake Golf Club"),
];
export const PGA_EVENTS=[...PGA_2026,...PGA_2027];

// This week's event. Shows up one day early (Sunday) unless another is still on.
export function getPGACourse(now=new Date()){return PGA_EVENTS.find(e=>{const s=new Date(e.start+"T00:00:00");const en=new Date(e.end+"T23:59:59");s.setDate(s.getDate()-1);return now>=s&&now<=en;});}
export function getNextPGA(now=new Date()){return PGA_EVENTS.find(e=>new Date(e.start+"T00:00:00")>now);}
