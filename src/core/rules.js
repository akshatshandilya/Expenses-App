/* @auto-imports */
import {today} from './dates.js';
import {S,persist} from '../data/state.js';
/* @end-imports */
export const recMonth=r=>r.period||r.date.slice(0,7);
export const isIncome=r=>r.cat==='rent'&&r.dir==='received';
export const counted=r=>r.status!=='due'&&!isIncome(r);
export const recsIn=(mk,f)=>S.records.filter(r=>recMonth(r)===mk&&(!f||f(r)));
export const sum=rs_=>rs_.reduce((a,r)=>a+r.amountP,0);
export const spent=mk=>sum(recsIn(mk,counted));
export const catSpent=(mk,id)=>sum(recsIn(mk,r=>r.cat===id&&counted(r)));
export const tripGroupId=trip=>trip.journeyGroupId||trip.id;
export const tripLabel=trip=>[trip&&trip.from,trip&&trip.to].filter(Boolean).join(' → ')||(trip&&trip.purpose)||'Trip';
export function tripsInJourney(groupId){return S.dist.filter(trip=>tripGroupId(trip)===groupId);}
export function journeyTitle(trips){
  const named=trips.find(trip=>typeof trip.journeyName==='string'&&trip.journeyName.trim());
  return named?named.journeyName.trim():tripLabel(trips[0]);
}
export function journeyExpenseTotals(trips){
  const tripIds=new Set(trips.map(trip=>trip.id));
  const expenses=S.records.filter(record=>record.cat==='travel'&&['fuel','toll','food','stay'].includes(record.sub)&&counted(record)&&tripIds.has(record.journeyId));
  const fuel=sum(expenses.filter(record=>record.sub==='fuel')),toll=sum(expenses.filter(record=>record.sub==='toll'));
  const food=sum(expenses.filter(record=>record.sub==='food')),stay=sum(expenses.filter(record=>record.sub==='stay'));
  return{fuel,toll,food,stay,total:fuel+toll+food+stay};
}
export function travelCostPerKm(mk){
  const journeys=S.dist.filter(d=>d.date.slice(0,7)===mk);
  const journeysById=new Map(journeys.map(d=>[d.id,d]));
  const costs=S.records.filter(r=>r.cat==='travel'&&['fuel','toll'].includes(r.sub)&&counted(r)&&journeysById.has(r.journeyId));
  const journeyIds=new Set(costs.map(r=>r.journeyId));
  const km=journeys.filter(d=>journeyIds.has(d.id)).reduce((a,d)=>a+d.kmM,0);
  return km?Math.round(sum(costs)*1000/km):null;
}
export function priceOn(key,d){const pr=S.prices[key];if(!pr)return null;let v=pr.hist[0].price;pr.hist.forEach(h=>{if(h.from<=d)v=h.price;});return v;}
export function setPrice(key,p,mode){const t=today();let pr=S.prices[key];const old=pr?pr.cur:null;
  if(!pr){pr=S.prices[key]={cur:p,hist:[{from:'0000-00-00',price:p}],log:[]};}
  else if(mode==='all'){pr.hist=[{from:'0000-00-00',price:p}];pr.cur=p;}
  else{pr.hist=pr.hist.filter(h=>h.from!==t);pr.hist.push({from:t,price:p});pr.hist.sort((a,b)=>a.from<b.from?-1:1);pr.cur=p;}
  pr.log.push({at:t,from:old,to:p,mode:mode});persist();}
