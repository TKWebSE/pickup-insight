// Pickup Insight: pure in-memory sheet emulator (fictional demo only).
const MAX_TEXT = 1200;
export const SCHEMA = Object.freeze({
 People:['person_id','display_name','age_or_range','occupation','interests','values','shared_context','conversation_preferences','profile_notes','impressions','tags','created_at','updated_at'],
 Topics:['topic_id','session_id','person_id','conversation_started_at','sequence','elapsed_minutes','duration_minutes','topic','notes','self_rating','rating_reason'],
 Activities:['activity_id','person_id','started_at','ended_at','duration_minutes','cost_yen','result','notes'],
 Reviews:['review_id','session_id','activity_id','good','bad','next_action'],
 Knowledge:['knowledge_id','category','subject','knowledge','conversation_hint','source_url','verified_at','notes']
});
const text = (value, max=MAX_TEXT) => {
 const normalized = String(value??'').trim();
 if(normalized.length>max) throw Error('入力が長すぎます。');
 return normalized;
};
const required=(v,max)=>{const s=text(v,max); if(!s)throw Error('必須項目を入力してください。'); return s;};
const whole=(v,min,max)=>{if(v==='' || v===null || v===undefined)throw Error('数値を入力してください。'); const n=Number(v); if(!Number.isSafeInteger(n)||n<min||n>max)throw Error(`${min}〜${max}の整数を入力してください。`); return n;};
const date=(v)=>{const d=new Date(v);if(!v||!Number.isFinite(d.valueOf()))throw Error('日時を確認してください。');return d.toISOString();};
const day=(iso)=>{const d=new Date(iso); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
const uuid=()=>{if(globalThis.crypto.randomUUID)return crypto.randomUUID();const bytes=crypto.getRandomValues(new Uint8Array(16));bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;const h=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-');};
const blank=()=>Object.fromEntries(Object.keys(SCHEMA).map(key=>[key,[]]));
const newSession=()=>uuid();
export {newSession};
export class MockSheets {
 #rows;
 constructor(initial=blank()) {this.#rows=structuredClone(initial);}
 snapshot(){return structuredClone(this.#rows);}
 reset(){this.#rows=blank();}
 hasPerson(id){return this.#rows.People.some(row=>row.person_id===id);}
 addPerson(input){
   const now=new Date().toISOString();
   const row={person_id:uuid(),display_name:required(input.display_name,40),age_or_range:'',occupation:'',interests:text(input.interests,120),values:'',shared_context:'',conversation_preferences:text(input.conversation_preferences,240),profile_notes:'',impressions:'',tags:'',created_at:now,updated_at:now};
   this.#rows.People.push(row);return structuredClone(row);
 }
 addTopic(input){
   if(!this.hasPerson(input.person_id))throw Error('架空の人物を選択してください。');
   const session_id=required(input.session_id,100), started=date(input.conversation_started_at);
   const siblings=this.#rows.Topics.filter(row=>row.session_id===session_id).sort((a,b)=>a.sequence-b.sequence);
   if(siblings.some(row=>row.person_id!==input.person_id||row.conversation_started_at!==started))throw Error('同じ会話は開始日時と人物を統一してください。');
   const elapsed=whole(input.elapsed_minutes,0,1440), duration=whole(input.duration_minutes,1,1440);
   if(elapsed+duration>1440)throw Error('24時間以内の話題にしてください。');
   if(siblings.some(row=>elapsed<row.elapsed_minutes+row.duration_minutes && elapsed+duration>row.elapsed_minutes))throw Error('話題の時間が重複しています。');
   const row={topic_id:uuid(),session_id,person_id:input.person_id,conversation_started_at:started,sequence:0,elapsed_minutes:elapsed,duration_minutes:duration,topic:required(input.topic,80),notes:text(input.notes),self_rating:input.self_rating===''||input.self_rating==null?null:whole(input.self_rating,0,100),rating_reason:text(input.rating_reason,300)};
   this.#rows.Topics.push(row);
   this.#resequencing(session_id);
   return structuredClone(row);
 }
 #resequencing(id){this.#rows.Topics.filter(row=>row.session_id===id).sort((a,b)=>a.elapsed_minutes-b.elapsed_minutes).forEach((row,index)=>row.sequence=index+1);}
 deleteTopic(id){
   const row=this.#rows.Topics.find(r=>r.topic_id===id);if(!row)return false;
   if(this.#rows.Topics.filter(r=>r.session_id===row.session_id).length===1 && this.#rows.Reviews.some(r=>r.session_id===row.session_id))throw Error('振り返りを先に削除してください。');
   this.#rows.Topics=this.#rows.Topics.filter(r=>r.topic_id!==id);this.#resequencing(row.session_id);return true;
 }
 addActivity(input){
   if(!this.hasPerson(input.person_id))throw Error('架空の人物を選択してください。');
   const started_at=date(input.started_at),ended_at=date(input.ended_at);
   const duration=(Date.parse(ended_at)-Date.parse(started_at))/60000;
   if(!Number.isSafeInteger(duration)||duration<1||duration>10080)throw Error('終了は開始より後、7日以内（分単位）にしてください。');
   const result=input.result??'';
   if(!['','○','×'].includes(result))throw Error('活動目標の記録を確認してください。');
   const row={activity_id:uuid(),person_id:input.person_id,started_at,ended_at,duration_minutes:duration,cost_yen:whole(input.cost_yen,0,10000000),result,notes:text(input.notes)};
   this.#rows.Activities.push(row);return structuredClone(row);
 }
 saveReview(input){
   const session_id=input.session_id??'', activity_id=input.activity_id??'';
   if(Boolean(session_id)===Boolean(activity_id))throw Error('対象を1件選んでください。');
   if(session_id&&!this.#rows.Topics.some(r=>r.session_id===session_id))throw Error('会話が見つかりません。');
   if(activity_id&&!this.#rows.Activities.some(r=>r.activity_id===activity_id))throw Error('活動が見つかりません。');
   const previous=this.#rows.Reviews.find(row=>row.session_id===session_id&&row.activity_id===activity_id);
   const row={review_id:previous?.review_id??uuid(),session_id,activity_id,good:text(input.good),bad:text(input.bad),next_action:required(input.next_action)};
   this.#rows.Reviews=this.#rows.Reviews.filter(r=>r.review_id!==row.review_id);this.#rows.Reviews.push(row);return structuredClone(row);
 }
 deleteReview(id){this.#rows.Reviews=this.#rows.Reviews.filter(r=>r.review_id!==id);}
 addKnowledge(input){
   const source_url=required(input.source_url,500);let parsed;
   try{parsed=new URL(source_url);}catch{throw Error('参考URLを確認してください。');}
   if(!['https:','http:'].includes(parsed.protocol)||parsed.username||parsed.password)throw Error('HTTP(S)の参考URLのみ使用できます。');
   const row={knowledge_id:uuid(),category:required(input.category,40),subject:required(input.subject,80),knowledge:required(input.knowledge),conversation_hint:text(input.conversation_hint),source_url,verified_at:text(input.verified_at,10),notes:text(input.notes)};
   this.#rows.Knowledge.push(row);return structuredClone(row);
 }
}
export function summarize(rows,from='',to=''){
 if(from&&to&&from>to)throw Error('期間の終了日は開始日以降にしてください。');
 const inPeriod=iso=>(!from||day(iso)>=from)&&(!to||day(iso)<=to);
 const activities=rows.Activities.filter(r=>inPeriod(r.started_at));
 const sessions=new Set(rows.Topics.filter(r=>inPeriod(r.conversation_started_at)).map(r=>r.session_id)).size;
 const total=activities.reduce((sum,r)=>sum+r.cost_yen,0),success=activities.filter(r=>r.result==='○').length,miss=activities.filter(r=>r.result==='×').length;
 const recorded=success+miss;
 return {sessions,activities:activities.length,success,miss,unknown:activities.length-recorded,total,rate:recorded?100*success/recorded:null,meanCost:activities.length?total/activities.length:null,meanMinutes:activities.length?activities.reduce((sum,r)=>sum+r.duration_minutes,0)/activities.length:null};
}
// Returning raw values for a future RAW-input adapter only. No live Sheet/CSV export in demo.
export function mockTable(rows,key){
 if(!Object.hasOwn(SCHEMA,key))throw Error('不明なシート');
 return [SCHEMA[key].slice(),...rows[key].map(r=>SCHEMA[key].map(column=>r[column]??''))];
}
export function demoStore(){
 const db=new MockSheets(),person=db.addPerson({display_name:'練習相手 A（架空）',interests:'散歩・本（架空）',conversation_preferences:'話したくない質問は飛ばす（架空）'});
 const session=newSession(),base={person_id:person.person_id,session_id:session,conversation_started_at:'2026-01-10T19:00:00+09:00'};
 db.addTopic({...base,elapsed_minutes:0,duration_minutes:8,topic:'休日の過ごし方',notes:'自分の話を短くした（架空）',self_rating:45,rating_reason:'聞き返す練習'});
 db.addTopic({...base,elapsed_minutes:8,duration_minutes:12,topic:'最近読んだ本',notes:'相手が話したい範囲で質問した（架空）',self_rating:75,rating_reason:'質問を自然につなげた（自己評価）'});
 db.saveReview({session_id:session,good:'話を最後まで聴いた',bad:'説明が長かった',next_action:'一度話したら質問を返す'});
 db.addActivity({person_id:person.person_id,started_at:'2026-01-11T13:00:00+09:00',ended_at:'2026-01-11T14:00:00+09:00',cost_yen:850,result:'○',notes:'自分の目標「予定を丁寧に確認する」を実践（架空）'});
 return db;
}
