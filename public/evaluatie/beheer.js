import {createClient} from "https://esm.sh/@supabase/supabase-js@2.108.1";
const ROOT="https://lnlaqrljtwrxtfsyotnn.supabase.co",API=ROOT+"/functions/v1/ranking-evaluation";
const client=createClient(ROOT,"sb_publishable_wXilWOoEC4fEBswRNtnWAw_MRQ0AooI",{auth:{detectSessionInUrl:false}});
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e};
let phase="draft", mode="results", report=null, schema, serial=0, firstLoad=true;
function message(t,err=false){$("status").textContent=t;$("status").classList.toggle("error",err)}
async function call(action,options={},group){const {data:{session}}=await client.auth.getSession();if(!session)throw Error("Log eerst in.");const url=API+"?action="+encodeURIComponent(action)+(group?"&group="+encodeURIComponent(group):"");const r=await fetch(url,{...options,credentials:"omit",referrerPolicy:"no-referrer",headers:{Authorization:"Bearer "+session.access_token,...(options.headers||{})}});const d=await r.json();if(!r.ok)throw Error(d.error||"Verwerking mislukt.");return d}
function resetReport(){report=null;$("csv").disabled=true;$("report").replaceChildren();$("reportInfo").textContent="";const host=$("overview");host.replaceChildren();if(schema)renderOverview({questions:[],test:mode==="test-results"});else host.hidden=true;}
async function status(){const d=await call("admin-status");phase=d.phase;$("phase").textContent={draft:"Concept",open:"Geopend",closed:"Gesloten"}[phase]||phase;$("count").textContent=d.count;$("tests").textContent=d.test_count;$("open").hidden=phase!=="draft";$("close").hidden=phase!=="open";$("phaseInfo").textContent=phase==="draft"?"De enquête is nog gesloten voor spelers. Test eerst de vragenlijst.":phase==="open"?"Spelers kunnen de enquête invullen. De inhoudelijke resultaten blijven afgeschermd.":"De enquête is definitief gesloten. De resultaten kunnen nu worden bekeken.";$("login").hidden=true;$("dash").hidden=false;}
async function load(){const seq=++serial;resetReport();$("real").classList.toggle("secondary",mode!=="results");$("test").classList.toggle("secondary",mode!=="test-results");$("clear").hidden=mode!=="test-results";if(mode==="results"&&phase!=="closed"){$("reportInfo").textContent="Echte resultaten zijn pas beschikbaar na definitieve sluiting.";return}try{const d=await call(mode,{},$("group").value);if(seq!==serial)return;report=d;if(d.suppressed){$("reportInfo").textContent="Onvoldoende respondenten in deze groep of de vergelijkingsgroep. Resultaten afgeschermd.";return}$("reportInfo").textContent=d.count+" respondenten · "+(d.test?"Proefresultaten":"Echte resultaten")+" · losse antwoorden per vraag";$("csv").disabled=false;render(d)}catch(e){if(seq===serial){$("reportInfo").textContent="Resultaten konden niet worden geladen: "+e.message;message(e.message,true)}}}
function render(d){renderOverview(d);let last=-1;for(const q of d.questions){if(q.section!==last){last=q.section;$("report").append(el("h2","report-heading",schema.sections[last]))}const section=el("section","question");section.append(el("h3","",q.label));if(q.suppressed){section.append(el("p","small","Te weinig antwoorden om dit resultaat te tonen."));$("report").append(section);continue}section.append(el("p","small",q.count+" antwoorden"+(q.average!==null&&q.average!==undefined?" · gemiddeld "+q.average.toLocaleString("nl-NL"):"")));if(q.type==="text"){const details=el("details"),sum=el("summary","","Toelichtingen bekijken");details.append(sum);for(const v of q.comments||[])details.append(el("p","comment",v));section.append(details)}else{for(const c of q.counts||[]){const row=el("div","bar-row");const n=c.count;row.append(el("span","",c.option),el("strong","",String(n)));const bar=el("div","bar"),fill=el("span");fill.style.width=(q.count?Math.min(100,n/q.count*100):0)+"%";bar.append(fill);row.append(bar);section.append(row)}}$("report").append(section)}}
// Each numbered rating question has equal weight; a matrix is averaged first.
const extraScales={
 q16:["Ruim onvoldoende","Onvoldoende","Neutraal","Voldoende","Ruim voldoende"],
 q28:["Ruim onvoldoende","Onvoldoende","Neutraal","Voldoende","Ruim voldoende"],
 q23:["Veel minder leuk","Minder leuk","Geen verschil","Leuker","Veel leuker"],
 q50:["Helemaal niet bijzonder","Enigszins bijzonder","Redelijk bijzonder","Bijzonder","Zeer bijzonder"]
};
const preferenceScales=new Set(["q5","q7","q8","q9","q13","q14","q31","q41","q42","q43","q45","q47"]);
const preferenceWeights=[1,3,5,3,1];
function overviewScores(d,schema){
 const min=d.test?1:5;
 const available=new Map((d.questions||[]).filter(r=>!r.suppressed).map(r=>[r.id,r]));
 const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
 function score(id,options,weights){
  const r=available.get(id);if(!r?.counts)return null;
  let n=0,sum=0;
  options.forEach((v,i)=>{const count=r.counts.find(c=>c.option===v)?.count||0;n+=count;sum+=(weights?weights[i]:i+1)*count});
  return n>=min?{value:sum/n,count:n}:null;
 }
 const scale=q=>preferenceScales.has(q.id)?q.options.slice(0,5):extraScales[q.id]||((q.options||[]).slice(0,5).length===5&&(q.options||[]).slice(0,5).every((o,i)=>o.startsWith(String(i+1)+" – "))?q.options.slice(0,5):null);
 const parts=schema.sections.map((name,i)=>{
  const candidates=schema.questions.filter(q=>q.section===i&&q.id!=="q62"&&["single","matrix"].includes(q.type)&&scale(q));
  const values=[];
  for(const q of candidates){
   const options=scale(q),weights=preferenceScales.has(q.id)?preferenceWeights:undefined,items=q.type==="matrix"?q.rows.map((_,j)=>score(q.id+"."+j,options,weights)):[score(q.id,options,weights)];
   const valid=items.filter(Boolean);
   if(valid.length)values.push(mean(valid.map(x=>x.value)));
  }
  return {name,index:i,value:mean(values),rated:values.length,total:candidates.length};
 });
 return {parts,ranking:score("q61",Array.from({length:10},(_,i)=>String(i+1))),finale:score("q55",Array.from({length:10},(_,i)=>String(i+1))),website:score("q62",schema.questions.find(q=>q.id==="q62").options.slice(0,5)),future:score("q56",["Zeker niet","Waarschijnlijk niet","Ik twijfel nog","Waarschijnlijk wel","Ja, zeker"])};
}
const toReportGrade=score=>1+(score-1)*2.25;
function renderOverview(d){
 const data=overviewScores(d,schema),host=$("overview");host.replaceChildren();host.hidden=false;
 const top=el("div","metrics overview-metrics");
 for(const [name,r,max] of [["Ranking-seizoen",data.ranking,10],["Ranking Finale",data.finale,10],["Houding tegenover website",data.website,5]]){
  const metric=el("div","metric");metric.append(el("span","small",name),el("strong","",r?r.value.toLocaleString("nl-NL",{minimumFractionDigits:1,maximumFractionDigits:1})+" / "+max:"—"),el("span","small",r?r.count+" geldige beoordelingen":"Onvoldoende beoordelingen"));top.append(metric);
 }
 host.append(el("h3","","Algemene beoordeling per onderdeel"),el("p","small",d.test?"Proefresultaten · alleen testinzendingen":"Echte resultaten · alleen zichtbaar na definitieve sluiting"),top);
 const grid=el("div","overview-grid");
 for(const part of data.parts){
  const card=el("div","overview-card");card.append(el("h3","",part.name));
  if(part.index===9){
   const r=data.future;card.append(el("strong","overview-score",r?r.value.toLocaleString("nl-NL",{minimumFractionDigits:1,maximumFractionDigits:1})+" / 5":"—"),el("p","small","Deelname-intentie 2027 · geen tevredenheidsscore"));if(r)card.append(el("p","small",r.count+" geldige antwoorden"));
  }else if(part.value===null){card.append(el("strong","overview-score","—"),el("p","small","Onvoldoende geldige beoordelingen"))}
  else{
   card.append(el("strong","overview-score",toReportGrade(part.value).toLocaleString("nl-NL",{minimumFractionDigits:1,maximumFractionDigits:1})+" / 10"));
   const bar=el("div","overview-bar"),fill=el("span");fill.style.width=toReportGrade(part.value)/10*100+"%";bar.append(fill);card.append(bar,el("p","small",part.rated+" van "+part.total+" beoordelingsvragen beschikbaar"));
  }
  grid.append(card);
 }
 host.append(grid,el("p","small overview-note","De score per onderdeel is het gemiddelde van de vergelijkbare beoordelingsvragen (1–5), lineair omgerekend naar een rapportcijfer van 1–10: 1 + (gemiddelde − 1) × 2,25. Pas bij weergave wordt afgerond op één decimaal. Matrices tellen als één vraag. Bij voorkeursschalen telt precies goed (of de balans is goed) als 5, iets te veel/weinig als 3 en veel te veel/weinig als 1; dit geldt ook voor vergelijkbare schalen zoals te kort/te lang en te snel/te langzaam. Geen mening en open antwoorden tellen niet mee. De oorspronkelijke antwoordverdelingen blijven zichtbaar. De rechtstreeks gegeven rapportcijfers (1–10) blijven ongewijzigd. Websitehouding en deelname-intentie worden afzonderlijk weergegeven op hun oorspronkelijke schaal van 1–5. Alleen resultaten die volgens de bestaande privacygrenzen zichtbaar zijn, worden gebruikt."));
}
async function enter(){schema??=await fetch("./vragen.json",{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("Vragenlijst niet gevonden.");return r.json()});await status();if(firstLoad){firstLoad=false;if(phase==="draft")mode="test-results"}message("");await load()}
$("loginForm").onsubmit=async e=>{e.preventDefault();$("loginButton").disabled=true;try{message("Bezig met inloggen…");const {error}=await client.auth.signInWithPassword({email:$("email").value,password:$("password").value});if(error)throw error;$("password").value="";await enter()}catch(err){message(err.message,true)}finally{$("loginButton").disabled=false}};
$("refresh").onclick=()=>enter().catch(e=>message(e.message,true));
$("real").onclick=()=>{mode="results";load()};$("test").onclick=()=>{mode="test-results";load()};$("group").onchange=()=>load();
async function transition(next){if(!confirm(next==="open"?"De enquête wordt toegankelijk voor alle spelers. Doorgaan?":"De enquête wordt definitief gesloten. Er kunnen geen nieuwe echte antwoorden worden ingestuurd. Doorgaan?"))return;try{await call("transition",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({phase:next})});await enter();message(next==="open"?"Enquête geopend.":"Enquête definitief gesloten.")}catch(e){message(e.message,true)}}
$("open").onclick=()=>transition("open");$("close").onclick=()=>transition("closed");
$("clear").onclick=async()=>{if(!confirm("Alle proefinzendingen wissen? Echte inzendingen blijven behouden."))return;try{await call("clear-tests",{method:"POST"});await enter();message("Proefinzendingen gewist.")}catch(e){message(e.message,true)}};
$("logout").onclick=async()=>{serial++;resetReport();await client.auth.signOut();$("dash").hidden=true;$("login").hidden=false;message("Uitgelogd.")};
const csvCell=v=>'"'+String(v??"").replace(/^[\s]*[=+@\-]/,"'$&").replace(/"/g,'""')+'"';
$("csv").onclick=()=>{if(!report||report.suppressed)return;const rows=[["Onderdeel","Vraag","Antwoord","Aantal","Gemiddelde","Status"]];for(const q of report.questions){const part=schema.sections[q.section];if(q.suppressed){rows.push([part,q.label,"","","","Afgeschermd"]);continue}if(q.type==="text"){for(const t of q.comments||[])rows.push([part,q.label,t,"","","Toelichting"])}else{for(const c of q.counts||[])rows.push([part,q.label,c.option,c.count,q.average??"","Resultaat"])}}const data="\ufeff"+rows.map(r=>r.map(csvCell).join(";")).join("\r\n");const url=URL.createObjectURL(new Blob([data],{type:"text/csv;charset=utf-8"}));const a=el("a");a.href=url;a.download="OPTSCH_Ranking_Evaluatie_2026_"+(report.test?"TEST_":"")+report.group+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
(async()=>{const {data:{session}}=await client.auth.getSession();if(session){try{await enter()}catch(e){message(e.message,true)}}})();
