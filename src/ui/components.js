/* @auto-imports */
import {fmtDate,fmtStamp,monLabel,monShort} from '../core/dates.js';
import {fmt,qtyStr,recordFuelQuantityUnit,recordQtyStr} from '../core/money.js';
import {normalizeReminderModes,REMINDER_OPTIONS} from '../core/reminders.js';
import {isIncome} from '../core/rules.js';
import {esc} from '../core/util.js';
import {S,catOf,houseOf} from '../data/state.js';
import {ic} from './icons.js';
import {activeProfile} from '../data/profiles.js';
/* @end-imports */
export const chipOf=c=>'<span class="ci" style="--c:'+esc(c.color)+'">'+ic(c.icon,22)+'</span>';
export const hd=(t,extra)=>'<header class="hd"><button class="ib" data-act="back" aria-label="Back">'+ic('chevL')+'</button><h1>'+t+'</h1>'+(extra||'')+'</header>';
export function tenantPicker(value,profiles,id,act){
  const selected=profiles.find(t=>t.name===value);
  return '<button type="button" class="tenant-picker" id="'+esc(id)+'" data-act="'+act+'" aria-haspopup="dialog"><span>'+esc(selected?selected.name:'Choose a tenant')+'</span>'+ic('chevR',18)+'</button>';
}
export function reminderChecks(id,selected,attributes){
  const modes=normalizeReminderModes(selected);
  const summary=modes.length===1?REMINDER_OPTIONS.find(([mode])=>mode===modes[0])[1]:modes.length?modes.length+' reminders selected':'Select reminders';
  return '<div class="reminder-select"><button type="button" class="reminder-select-trigger" data-act="toggleReminderSelect" aria-haspopup="true" aria-expanded="false" aria-controls="'+esc(id)+'_menu"><span data-reminder-label>'+esc(summary)+'</span>'+ic('chevR',18)+'</button><div class="reminder-select-menu" id="'+esc(id)+'_menu" hidden><div class="reminder-options" role="group" aria-label="Bill reminder options">'+REMINDER_OPTIONS.map(([mode,label])=>{
    const optionId=id+'_'+mode;
    return '<label class="radio reminder-option" for="'+esc(optionId)+'"><input type="checkbox" id="'+esc(optionId)+'" '+attributes+' value="'+mode+'"'+(modes.includes(mode)?' checked':'')+'><span><b>'+esc(label)+'</b></span></label>';
  }).join('')+'</div></div></div>';
}
export function updateReminderSelect(root,selected){
  if(!root)return;
  const modes=normalizeReminderModes(selected),label=root.querySelector('[data-reminder-label]');
  if(label)label.textContent=modes.length===1?REMINDER_OPTIONS.find(([mode])=>mode===modes[0])[1]:modes.length?modes.length+' reminders selected':'Select reminders';
}
export function tenantOptions(profiles,selected,act){
  const options=[{name:'',label:'Choose a tenant'}].concat(profiles.filter(t=>t.name.trim()).map(t=>({name:t.name,label:t.name})));
  return '<div class="tenant-options" role="listbox" aria-label="Tenant">'+options.map(t=>'<button type="button" class="tenant-choice" role="option" aria-selected="'+(selected===t.name)+'" data-act="'+act+'" data-value="'+esc(t.name)+'"><span>'+esc(t.label)+'</span>'+(selected===t.name?ic('check',18):'')+'</button>').join('')+'</div>';
}
export function monNav(){return '<div class="mnav"><button class="ib" data-act="mon" data-d="-1" aria-label="Previous month">'+ic('chevL')+'</button><button class="mlabel" data-act="monNow" aria-label="Selected month '+monLabel(S.mon)+'. Tap to jump to the current month">'+ic('calendar',18)+monLabel(S.mon)+'</button><button class="ib" data-act="mon" data-d="1" aria-label="Next month">'+ic('chevR')+'</button></div>';}
export function empty(icon,t,p,btn){return '<div class="card empty"><span class="ci">'+ic(icon,26)+'</span><h3>'+t+'</h3><p>'+p+'</p>'+(btn||'')+'</div>';}
export function stats(a){return '<div class="stats">'+a.map(x=>'<div class="stat"><span>'+x[0]+'</span><b>'+x[1]+'</b></div>').join('')+'</div>';}
export function recTitle(r){
  switch(r.cat){
    case 'water':return 'Water bottles';
    case 'gas':return 'Gas cylinders';
    case 'groceries':return r.title||'Groceries';
    case 'electricity':{const h=houseOf(r.houseId);return 'Electricity'+(h?' \u00B7 '+h.name:'');}
    case 'waterbill':{const h=houseOf(r.houseId);return 'Water bill'+(h?' · '+h.name:'');}
    case 'travel':return r.sub==='fuel'?'Fuel · '+((r.x&&r.x.fuelType)||'Fuel'):r.sub==='toll'?(r.party||'Toll'):r.sub==='food'?'Food'+(r.party?' · '+r.party:''):r.sub==='stay'?'Stay'+(r.party?' · '+r.party:''):(r.title||'Travel charge');
    case 'cab':return ((r.x&&r.x.mode)||'Ride')+' · '+(r.party||'Route');
    case 'rent':{const h=houseOf(r.houseId);return (r.dir==='received'?'Rent received':'Rent paid')+(h?' · '+h.name:(r.party?' · '+r.party:''));}
    case 'mobilebill':return 'Mobile bill'+(r.party?' · '+r.party:'');
    default:{const c=catOf(r.cat);return r.title||(c?c.name:'Expense');}
  }
}
export function recSub(r){
  const b=[fmtDate(r.date)];
  if(r.cat==='gas'&&r.deliveryDate)b.push('Delivery '+fmtDate(r.deliveryDate));
  if(r.cat==='rent'&&r.dir==='received'&&r.tenant)b.push(r.tenant);
  if(r.cat==='mobilebill'&&r.x&&r.x.provider)b.push(r.x.provider);
  if((r.qtyM||r.qtyExact)&&r.unitP)b.push((r.qtyExact?recordQtyStr(r):qtyStr(r.qtyM))+(r.cat==='travel'&&r.sub==='fuel'?' '+recordFuelQuantityUnit(r):'')+' × '+fmt(r.unitP));
  if(r.period)b.push('For '+monShort(r.period));
  if(r.cat==='groceries'&&r.party)b.push(r.party);
  if(r.cat==='travel'&&r.sub==='toll'&&r.x&&r.x.vehicle)b.push(r.x.vehicle);
  return b.join(' · ');
}
export function recRow(r){
  const c=catOf(r.cat)||{icon:'dots',color:'#6F8079'};const inc=isIncome(r);
  return '<button class="rec" data-act="rec" data-id="'+esc(r.id)+'">'+chipOf(c)+'<span class="rt"><b>'+esc(recTitle(r))+(r.demo?'<i class="demo">DEMO</i>':'')+'</b><small>'+esc(recSub(r))+'</small>'+(r.ts?'<small class="stamp">Added '+(r.by&&activeProfile().shared?'by '+esc(r.by)+' · ':'')+fmtStamp(r.ts)+'</small>':'')+'</span><span class="amt'+(inc?' in':'')+'">'+(inc?'+':'')+fmt(r.amountP)+(r.status==='due'?'<em class="due">Due</em>':'')+'</span></button>';
}
export const recList=a=>'<div class="list">'+a.map(recRow).join('')+'</div>';
