import {demoStore,newSession,summarize} from './model.mjs';
import {drawChart} from './chart.mjs';
const $=id=>document.getElementById(id);
let db=demoStore(),sessionId=db.snapshot().Topics[0]?.session_id??newSession(),filter={from:'',to:''};
const select=$('session-select'),topicForm=$('topic-form'),reviewForm=$('review-form'),reviewSelect=$('review-select');
const el=(tag,value='',cls='')=>{const n=document.createElement(tag);n.textContent=String(value);if(cls)n.className=cls;return n;};
const option=(value,label)=>{const n=el('option',label);n.value=value;return n;};
const put=(target,items,empty='まだ記録がありません。')=>target.replaceChildren(...(items.length?items:[el('p',empty,'hint')]));
const info=(msg)=>{const status=$('status');status.textContent=msg;status.hidden=false;clearTimeout(info.timer);info.timer=setTimeout(()=>status.hidden=true,5000);};
const money=n=>n==null?'—':Math.round(n).toLocaleString('ja-JP')+' 円';
const fmt=n=>n==null?'—':Math.round(n)+' 分';
const stamp=iso=>new Date(iso).toLocaleString('ja-JP',{dateStyle:'short',timeStyle:'short'});
const localValue=iso=>{const d=new Date(iso);d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,16);};
const personName=(rows,id)=>rows.People.find(r=>r.person_id===id)?.display_name??'不明';
const getForm=f=>Object.fromEntries(new FormData(f));
const card=(title,...lines)=>{const n=el('article','','card');n.append(el('h3',title));lines.filter(Boolean).forEach(line=>n.append(el('p',line)));return n;};
const actions=(name,fn)=>{const b=el('button',name,'secondary');b.type='button';b.addEventListener('click',()=>{try{fn();render();}catch(e){info(e.message);}});return b;};
const sessions=rows=>[...new Map(rows.Topics.map(r=>[r.session_id,r])).values()].sort((a,b)=>b.conversation_started_at.localeCompare(a.conversation_started_at));
function selectOptions(node,opts,defaultLabel){
 const prev=node.value;node.replaceChildren(option('',defaultLabel),...opts.map(([v,l])=>option(v,l)));
 if(opts.some(([v])=>v===prev))node.value=prev;
}
function renderMetrics(rows){
 const s=summarize(rows,filter.from,filter.to);
 const values=[['会話数',s.sessions+' 件'],['活動数',s.activities+' 件'],['自己目標の達成率',s.rate==null?'—':Math.round(s.rate)+'%（'+s.success+'/'+(s.success+s.miss)+'）'],['○ / × / 未記録',s.success+' / '+s.miss+' / '+s.unknown],['総費用',money(s.total)],['平均費用',money(s.meanCost)],['平均時間',fmt(s.meanMinutes)]];
 put($('metrics'),values.map(([label,value])=>{const m=el('div','','metric');m.append(el('span',label),el('strong',value));return m;}));
}
function renderReviewEditor(rows){
 const [type,id]=(reviewSelect.value||'').split(':');
 const existing=rows.Reviews.find(r=>type==='session'?r.session_id===id:type==='activity'?r.activity_id===id:false);
 for(const field of ['good','bad','next_action'])reviewForm.elements[field].value=existing?.[field]??'';
}
function render(){
 const rows=db.snapshot(),ss=sessions(rows),prevReview=reviewSelect.value;
 renderMetrics(rows);
 document.querySelectorAll('[data-people]').forEach(node=>selectOptions(node,rows.People.map(r=>[r.person_id,r.display_name]),'架空の人物を選択'));
 put($('people-list'),rows.People.map(r=>card(r.display_name,r.interests?'共通の関心：'+r.interests:'',r.conversation_preferences?'会話の希望：'+r.conversation_preferences:'')));
 const current=ss.find(r=>r.session_id===sessionId);
 select.replaceChildren(option(sessionId,current?stamp(current.conversation_started_at)+' / '+personName(rows,current.person_id):'新規の会話'),...ss.filter(r=>r.session_id!==sessionId).map(r=>option(r.session_id,stamp(r.conversation_started_at)+' / '+personName(rows,r.person_id))));
 select.value=sessionId;
 const f=topicForm.elements;
 f.person_id.disabled=Boolean(current);f.conversation_started_at.readOnly=Boolean(current);
 if(current){f.person_id.value=current.person_id;f.conversation_started_at.value=localValue(current.conversation_started_at);}
 const ordered=rows.Topics.filter(r=>r.session_id===sessionId).sort((a,b)=>a.sequence-b.sequence);
 drawChart($('chart'),ordered);
 put($('timeline'),ordered.map(r=>{
 const n=el('li'), time=el('p',`#${r.sequence}  ·  ${r.elapsed_minutes}〜${r.elapsed_minutes+r.duration_minutes} 分`,'meta');
 n.append(time,el('h3',r.topic),el('p',r.notes),el('p',r.self_rating==null?'自己評価：未記録':`自己評価：${r.self_rating}/100`));
 if(r.self_rating!=null){const bar=el('div','','bar');bar.setAttribute('aria-hidden','true');const fill=el('span');fill.style.width=r.self_rating+'%';bar.append(fill);n.append(bar);}
 if(r.rating_reason)n.append(el('p',r.rating_reason,'meta'));
 n.append(actions('話題を削除',()=>{db.deleteTopic(r.topic_id);info('話題を削除しました。');}));return n;
 }), '話題を追加すると、ここに時系列で表示されます。');
 put($('activity-list'),rows.Activities.slice().reverse().map(r=>card(stamp(r.started_at)+' / '+personName(rows,r.person_id),`${fmt(r.duration_minutes)} · ${money(r.cost_yen)} · 自分の目標：${r.result||'未記録'}`,r.notes)));
 const reviewOpts=[...ss.map(r=>['session:'+r.session_id,'会話 / '+stamp(r.conversation_started_at)+' / '+personName(rows,r.person_id)]),...rows.Activities.map(r=>['activity:'+r.activity_id,'活動 / '+stamp(r.started_at)+' / '+personName(rows,r.person_id)])];
 selectOptions(reviewSelect,reviewOpts,'対象を選択');
 if(reviewSelect.value!==prevReview)renderReviewEditor(rows);
 put($('reviews-list'),rows.Reviews.map(r=>{
 const target=r.session_id?rows.Topics.find(t=>t.session_id===r.session_id):rows.Activities.find(a=>a.activity_id===r.activity_id);
 const n=card(target?(r.session_id?'会話 / '+stamp(target.conversation_started_at):'活動 / '+stamp(target.started_at)):'記録', '良かった点：'+(r.good||'—'),'悪かった点：'+(r.bad||'—'),'次回やること：'+r.next_action);
 n.append(actions('編集',()=>{reviewSelect.value=r.session_id?'session:'+r.session_id:'activity:'+r.activity_id;renderReviewEditor(db.snapshot());reviewForm.scrollIntoView();}),actions('削除',()=>{db.deleteReview(r.review_id);renderReviewEditor(db.snapshot());info('レビューを削除しました。');}));return n;
 }));
 put($('knowledge-list'),rows.Knowledge.map(r=>card(r.category+' / '+r.subject,r.knowledge,r.conversation_hint?'話題例：'+r.conversation_hint:'','参考URL：'+r.source_url,r.verified_at?'確認日：'+r.verified_at:'')));
}
function bind(id,save){
 const f=$(id);
 f.addEventListener('submit',event=>{event.preventDefault();try{save(getForm(f),f);render();info('モックのメモリに保存しました。');}catch(e){info(e.message);}});
}
$('period').addEventListener('submit',event=>{event.preventDefault();try{const v=getForm(event.currentTarget);summarize(db.snapshot(),v.from,v.to);filter=v;render();info('期間を適用しました。');}catch(e){info(e.message);}});
bind('person-form',(v,f)=>{db.addPerson(v);f.reset();});
bind('topic-form',(v,f)=>{
 const current=db.snapshot().Topics.find(r=>r.session_id===sessionId);
 if(current){v.person_id=current.person_id;v.conversation_started_at=current.conversation_started_at;}
 const saved=db.addTopic({...v,session_id:sessionId});f.reset();
 f.elements.elapsed_minutes.value=saved.elapsed_minutes+saved.duration_minutes;
});
bind('activity-form',(v,f)=>{db.addActivity(v);f.reset();});
bind('review-form',(v)=>{const [kind,id]=v.target.split(':');db.saveReview({...v,[kind==='session'?'session_id':'activity_id']:id});});
bind('knowledge-form',(v,f)=>{db.addKnowledge(v);f.reset();});
select.addEventListener('change',()=>{sessionId=select.value;topicForm.reset();render();});
reviewSelect.addEventListener('change',()=>renderReviewEditor(db.snapshot()));
$('new-session').addEventListener('click',()=>{sessionId=newSession();topicForm.reset();render();topicForm.elements.person_id.focus();});
$('reset').addEventListener('click',()=>{if(!confirm('試作の入力をすべて削除して架空サンプルに戻しますか？'))return;db=demoStore();sessionId=db.snapshot().Topics[0].session_id;filter={from:'',to:''};document.querySelectorAll('form').forEach(f=>f.reset());render();renderReviewEditor(db.snapshot());info('架空サンプルに戻しました。');});
// 今見ている区画を切り替えに示す。
const links=new Map([...document.querySelectorAll('nav a')].map(a=>[a.hash.slice(1),a]));
const mark=()=>{
 const line=innerHeight*.4,all=[...links.keys()],end=scrollY+innerHeight>=document.documentElement.scrollHeight-2;
 const now=end?all.at(-1):all.filter(id=>$(id).getBoundingClientRect().top<=line).at(-1)??all[0];
 for(const [id,a] of links)id===now?a.setAttribute('aria-current','true'):a.removeAttribute('aria-current');
};
addEventListener('scroll',mark,{passive:true});addEventListener('resize',mark);
render();mark();
