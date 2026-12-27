// 1回の会話の「自分の手応え」を時間に沿って描く。相手の好感度や意思を示すものではない。
// 横棒の長さが話題の時間、高さが自己評価。未記録の話題は 0 点にせず、点線で空けておく。
const NS='http://www.w3.org/2000/svg';
const node=(tag,attrs={},value)=>{
 const n=document.createElementNS(NS,tag);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
 if(value!==undefined)n.textContent=value;
 return n;
};
const HINT='棒の長さが話題の時間、高さが自分の会話手応え（0〜100）です。相手の気持ちの推定ではありません。';
const describe=r=>`#${r.sequence} ${r.topic}：${r.elapsed_minutes}〜${r.elapsed_minutes+r.duration_minutes} 分、自己評価 ${r.self_rating==null?'未記録':r.self_rating+'/100'}`;

export function scales(topics,width,height){
 const pad={left:34,right:12,top:22,bottom:26};
 const end=Math.max(...topics.map(r=>r.elapsed_minutes+r.duration_minutes));
 return {
  end,pad,
  x:minute=>pad.left+minute/end*(width-pad.left-pad.right),
  y:score=>height-pad.bottom-score/100*(height-pad.top-pad.bottom)
 };
}

export function drawChart(figure,topics){
 const title=document.createElement('h3'),caption=document.createElement('figcaption');
 figure.hidden=!topics.some(r=>r.self_rating!=null);
 if(figure.hidden)return figure.replaceChildren();
 title.textContent='自分の会話手応えの流れ';
 caption.textContent=HINT;
 const height=220,svg=node('svg',{role:'group','aria-label':'自分の会話手応えの流れ。各話題を順に選べます。'});
 figure.replaceChildren(title,svg,caption);
 const paint=()=>{
  const width=svg.clientWidth;if(!width)return;
  const {x,y,end}=scales(topics,width,height),parts=[];
  svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
  for(const score of [0,50,100])parts.push(node('line',{class:'grid',x1:x(0),x2:x(end),y1:y(score),y2:y(score)}),node('text',{x:26,y:y(score)+4,'text-anchor':'end'},score));
  for(const [minute,anchor] of [[0,'start'],[end,'end']])parts.push(node('text',{x:x(minute),y:height-6,'text-anchor':anchor},minute+' 分'));
  topics.forEach((r,i)=>{
   const next=topics[i+1],from=x(r.elapsed_minutes),to=x(r.elapsed_minutes+r.duration_minutes),rated=r.self_rating!=null;
   if(rated&&next?.self_rating!=null)parts.push(node('line',{class:'join',x1:to-4,y1:y(r.self_rating),x2:x(next.elapsed_minutes)+4,y2:y(next.self_rating)}));
   const group=node('g',{class:'topic',tabindex:0,role:'img','aria-label':describe(r)});
   group.append(node('rect',{class:'hit',x:from,y:0,width:Math.max(1,to-from),height:height-24,rx:8}));
   const level=y(rated?r.self_rating:0),inset=Math.min(5,(to-from)/2);
   group.append(node('line',{class:rated?'span':'empty',x1:from+inset,x2:to-inset,y1:level,y2:level}));
   if(rated&&to-from>=26)group.append(node('text',{class:'value',x:(from+to)/2,y:level-9,'text-anchor':'middle'},r.self_rating));
   const show=()=>caption.textContent=describe(r),hide=()=>caption.textContent=HINT;
   group.addEventListener('pointerenter',show);group.addEventListener('focus',show);
   group.addEventListener('pointerleave',hide);group.addEventListener('blur',hide);
   parts.push(group);
  });
  svg.replaceChildren(...parts);
 };
 paint();
 figure.watch?.disconnect();
 let last=svg.clientWidth;
 figure.watch=new ResizeObserver(()=>{if(svg.clientWidth!==last){last=svg.clientWidth;paint();}});
 figure.watch.observe(svg);
}
