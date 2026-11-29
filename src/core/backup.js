/* @auto-imports */
import {validDate,validMonth} from './dates.js';
import {REMINDER_MODES,monthlyReminderError,reminderError} from './reminders.js';
import {MAX_MONEY} from './money.js';
import {S} from '../data/state.js';
import {ICONS} from '../ui/icons.js';
/* @end-imports */
export function b64e(u8){let s='';for(let i=0;i<u8.length;i+=8192)s+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));return btoa(s);}
export function b64d(s){const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;}
export async function deriveKey(pass,salt,iter){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:iter,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
export async function encryptBackup(pass){
  const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),iter=200000;
  const data=JSON.parse(JSON.stringify(S));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},await deriveKey(pass,salt,iter),new TextEncoder().encode(JSON.stringify({app:'expenses',v:1,data:data})));
  return JSON.stringify({fmt:'expenses-backup',v:1,kdf:'PBKDF2-SHA256',iter:iter,salt:b64e(salt),iv:b64e(iv),ct:b64e(new Uint8Array(ct))});
}
export function validateData(d){
  if(!d||typeof d!=='object'||d.app!=='expenses'||d.v!==1||!d.data)return 'This is not an Expenses backup.';
  const x=d.data;if(!Array.isArray(x.records)||!Array.isArray(x.dist)||!Array.isArray(x.cats)||typeof x.prices!=='object')return 'The backup is missing required sections.';
  if(x.records.length>50000||x.dist.length>50000||x.cats.length>200)return 'The backup is larger than expected.';
  const validReminder=(item,dueDate,dueDay)=>{
    if(item.reminder===undefined)return true;
    const selections=item.reminder;
    if(Array.isArray(selections)){
      if(new Set(selections).size!==selections.length||selections.some(mode=>!REMINDER_MODES.includes(mode)))return false;
      if(!selections.length)return true;
    }else if(selections==='none')return true;
    else if(!REMINDER_MODES.includes(selections))return false;
    const error=validDate(dueDate)
      ?reminderError(dueDate,selections,item.reminderDay,item.reminderTime)
      :monthlyReminderError(dueDay,selections,item.reminderDay,item.reminderTime);
    return !error;
  };
  const dueDayFor=item=>item.dueBy==='first'?1:item.dueBy==='seventh'?7:item.dueDay;
  if(x.routes!==undefined){
    if(!Array.isArray(x.routes)||x.routes.length>200)return 'The backup routes are not valid.';
    const routeIds=new Set(),routeNames=new Set();
    for(const r of x.routes){
      if(!r||typeof r.id!=='string'||!r.id||r.id.length>80||typeof r.name!=='string'||!r.name.trim()||r.name.length>40||routeIds.has(r.id)||routeNames.has(r.name.trim().toLowerCase()))return 'A route in the backup is not valid.';
      routeIds.add(r.id);routeNames.add(r.name.trim().toLowerCase());
    }
    const other=x.routes.find(r=>r.id==='others');
    if(!other||!other.fixed)return 'The backup must include the fixed Others route.';
  }
  const ids=new Set(x.cats.map(c=>c&&c.id));
  for(const c of x.cats){if(!c||typeof c.id!=='string'||typeof c.name!=='string'||c.name.length>60||!/^#[0-9a-fA-F]{6}$/.test(c.color||'')||!ICONS[c.icon])return 'A category in the backup is not valid.';}
  if(x.mobileBills!==undefined){
    if(!Array.isArray(x.mobileBills)||x.mobileBills.length>200)return 'The mobile bills in the backup are not valid.';
    const mobileBillIds=new Set(),mobileBillNames=new Set();
    for(const b of x.mobileBills){
      if(!b||typeof b.id!=='string'||!b.id||b.id.length>80||mobileBillIds.has(b.id)||typeof b.name!=='string'||!b.name.trim()||b.name.length>80||mobileBillNames.has(b.name.trim().toLowerCase())||
        !['Airtel','Jio','Vi','BSNL','MTNL','Other'].includes(b.provider)||!['prepaid','postpaid'].includes(b.plan)||!validReminder(b,'',b.dueDay)||
        !Number.isInteger(b.dueDay)||b.dueDay<1||b.dueDay>31||!Number.isInteger(b.amountP)||b.amountP<=0||b.amountP>MAX_MONEY)return 'A mobile bill in the backup is not valid.';
      mobileBillIds.add(b.id);mobileBillNames.add(b.name.trim().toLowerCase());
    }
  }
  if(x.houses!==undefined&&(!Array.isArray(x.houses)||x.houses.length>200||x.houses.some(h=>!h||typeof h.id!=='string'||typeof h.name!=='string'||h.name.length>80||(h.tenants!==undefined&&(!Array.isArray(h.tenants)||h.tenants.length>100||h.tenants.some(t=>typeof t==='string'?(!t.trim()||t.length>80):(!t||typeof t.name!=='string'||!t.name.trim()||t.name.length>80||(t.agStart&&!validDate(t.agStart))||(t.agEnd&&!validDate(t.agEnd))||(t.agStart&&t.agEnd&&t.agEnd<=t.agStart)||(t.rentAmountP!==undefined&&t.rentAmountP!==null&&(!Number.isInteger(t.rentAmountP)||t.rentAmountP<=0||t.rentAmountP>MAX_MONEY)))))))))return 'A house in the backup is not valid.';
  const validDue=x=>(x.dueBy===undefined||['first','seventh','custom'].includes(x.dueBy))&&
    (x.dueDay===undefined||x.dueDay===null||(Number.isInteger(x.dueDay)&&x.dueDay>=1&&x.dueDay<=31))&&
    (x.dueBy!=='custom'||(Number.isInteger(x.dueDay)&&x.dueDay>=1&&x.dueDay<=31));
  const validOptionalAmount=value=>value===undefined||value===null||(Number.isInteger(value)&&value>0&&value<=MAX_MONEY);
  if(Array.isArray(x.houses)&&x.houses.some(h=>!validOptionalAmount(h.advancePaidP)||Array.isArray(h.tenants)&&h.tenants.some(t=>typeof t!=='string'&&!validOptionalAmount(t.advancePaidP))))return 'A house advance paid amount in the backup is not valid.';
  const validOptionalDate=value=>value===undefined||value===null||value===''||validDate(value);
  if(Array.isArray(x.houses)&&x.houses.some(h=>!validOptionalDate(h.advancePaidOn)||Array.isArray(h.tenants)&&h.tenants.some(t=>typeof t!=='string'&&!validOptionalDate(t.advancePaidOn))))return 'A house advance paid date in the backup is not valid.';
  if(Array.isArray(x.houses)&&x.houses.some(h=>
    (h.rentAmountP!==undefined&&h.rentAmountP!==null&&(!Number.isInteger(h.rentAmountP)||h.rentAmountP<=0||h.rentAmountP>MAX_MONEY))||
    !validDue(h)||!validReminder(h,'',dueDayFor(h))||(Array.isArray(h.tenants)&&h.tenants.some(t=>typeof t!=='string'&&(!validDue(t)||!validReminder(t,'',dueDayFor(t)))))))return 'A house rent amount or payment due day in the backup is not valid.';
  for(const r of x.records){
    if(!r||typeof r.id!=='string'||!validDate(r.date)||!Number.isInteger(r.amountP)||r.amountP<0||r.amountP>MAX_MONEY*10||!ids.has(r.cat)||(r.period&&!validMonth(r.period))||(r.tenant!==undefined&&(typeof r.tenant!=='string'||r.tenant.length>80)))return 'A record in the backup is not valid.';
    const extra=r.x&&typeof r.x==='object'?r.x:{},dueDate=r.cat==='mobilebill'?extra.dueDate:extra.due;
    if(r.cat==='rent'&&!validReminder(extra,'',dueDayFor(extra)))return 'A rent reminder in the backup is not valid.';
    if((r.cat==='electricity'||r.cat==='waterbill'||r.cat==='mobilebill')&&!validReminder(extra,dueDate,undefined))return 'A bill reminder in the backup is not valid.';
  }
  for(const r of x.dist){if(!r||typeof r.id!=='string'||!validDate(r.date)||!Number.isInteger(r.kmM)||r.kmM<0)return 'A journey in the backup is not valid.';}
  return null;
}

/* Opens a backup file's text with a passphrase. Throws Error(message) with a plain-language reason. */
export async function decryptBackup(text,pass){
  let env;try{env=JSON.parse(String(text||'').trim());}catch(x){throw new Error('That file is not a valid backup.');}
  if(!env||env.fmt!=='expenses-backup'||env.v!==1||typeof env.salt!=='string'||typeof env.iv!=='string'||typeof env.ct!=='string'||!Number.isInteger(env.iter)||env.iter<100000||env.iter>1000000)throw new Error('That file is not a valid backup.');
  let d;try{const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(env.iv)},await deriveKey(pass||'',b64d(env.salt),env.iter),b64d(env.ct));d=JSON.parse(new TextDecoder().decode(pt));}
  catch(x){throw new Error('Wrong passphrase, or the backup is damaged.');}
  const m=validateData(d);if(m)throw new Error(m);
  return d.data;
}
