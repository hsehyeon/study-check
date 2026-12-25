{
'use strict';
const $app=document.getElementById('app'),$toast=document.getElementById('toast');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16));

/* ---------- 날짜 (모두 한국 시간, 'YYYY-MM-DD') ---------- */
const WD='일월화수목금토',WEEK=[1,2,3,4,5,6,0];
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date());
const D=s=>new Date(s+'T12:00:00Z');
const add=(s,n)=>{const d=D(s);d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const dow=s=>D(s).getUTCDay();
const monday=s=>add(s,-((dow(s)+6)%7));
const month=s=>s.slice(0,8)+'01';
const addM=(s,n)=>{const d=D(month(s));d.setUTCMonth(d.getUTCMonth()+n);return d.toISOString().slice(0,10)};
const mEnd=s=>add(addM(s,1),-1);
const md=s=>`${+s.slice(5,7)}월 ${+s.slice(8)}일`;
const open_=s=>s===today()||s===add(today(),-1);

/* ---------- 저장소: 실제(Supabase) / 체험 ---------- */
const cfg=window.CONFIG||{},DEMO=!cfg.url||!cfg.key;
let sb=null;
const TABLES={routines:['id'],checks:['id'],helps:['id'],comments:['date'],goals:['id'],settings:['id'],join_requests:['user_id']};
const real={
  async load(){
    const out={};
    for(const [t,keys] of Object.entries(TABLES)){
      out[t]=[];
      for(let i=0;;i+=1000){               // 한 번에 1000줄까지만 오므로 나눠 받는다
        let q=sb.from(t).select('*');for(const k of keys)q=q.order(k);
        const {data,error}=await q.range(i,i+999);if(error)throw error;
        out[t].push(...data);if(data.length<1000)break;
      }
    }
    return out;
  },
  async ins(t,row){const {error}=await sb.from(t).insert(row);if(error&&!(t==='checks'&&error.code==='23505'))throw error},
  async put(t,row){const {error}=await sb.from(t).upsert(row);if(error)throw error},
  // 권한이 없으면 오류 없이 0줄이 바뀌므로, 바뀐 줄이 있는지 확인한다
  async upd(t,m,p){const {data,error}=await sb.from(t).update(p).match(m).select();if(error)throw error;if(!data.length)throw Error('no row')},
  async del(t,m){const {error}=await sb.from(t).delete().match(m);if(error)throw error}
};
const demo={async load(){return S.db.routines?S.db:sample()},async ins(){},async put(){},async upd(){},async del(){}};
const store=DEMO?demo:real;
const rpc=async(f,a)=>{const {error}=await sb.rpc(f,a);if(error)throw error};

function sample(){
  const t=today(),m=monday(t),R=[],checks=[],at=d=>d+'T12:00:00Z';
  const mk=(title,subject,unit,plan_kind,amts,total,base,note,start,skip)=>{const id=uid(),r={id,group_id:id,title,subject,note,plan_kind,amts,unit,total,base,base_at:start+'T00:00:00Z',start_date:start,end_date:null,created_by:'teacher'};R.push(r);
    let p=base,i=0;for(let d=start;d<t;d=add(d,1)){const n=amts[dow(d)-1]||0;if(n&&!skip.includes(i++)&&(!total||p<total)){checks.push({id:uid(),routine_id:id,date:d,n_from:p+1,n_to:p+n,done_at:at(d)});p+=n}}return r};
  const w=add(m,-14),e=n=>[n,n,n,n,n];
  mk('나비효과 수능편','국어','강','day',e(1),40,3,'인강',w,[2,8,12]);const b=mk('비문학 독해 연습','국어','DAY','day',e(1),5,0,'시간 재고 풀기',m,[1,3]);
  mk('션티 프리퀀시 어휘','영어','DAY','day',e(1),60,0,'',w,[6]);mk('션티 100문장','영어','문장','day',e(5),100,0,'',w,[4,13]);mk('임정환 통합사회 개념','통합사회','강','week',[1,0,1,0,1],30,0,'인강',w,[5]);
  const y=add(t,-1),g=(kind,start,text,done)=>({id:uid(),kind,start,text,done,created_by:'teacher',created_at:new Date().toISOString()});
  return{routines:R,checks,helps:[
    {id:uid(),routine_id:b.id,date:y,ref:'비문학 독해 연습 DAY 3',question:'나바호 암호 지문에서 ③이 왜 답인지 모르겠어.',created_at:y+'T12:00:00Z',reply:null},
    {id:uid(),routine_id:b.id,date:add(t,-2),ref:'비문학 독해 연습 DAY 2',question:'지문을 읽다가 앞 내용을 자꾸 까먹어. 어떻게 읽어야 해?',created_at:add(t,-2)+'T11:00:00Z',reply:'문단마다 핵심 단어 하나에만 동그라미를 쳐 봐. 다 외우려고 하지 않아도 돼.',replied_at:add(t,-2)+'T13:00:00Z'}],
    comments:[{date:y,body:'이번 주 통합사회 잘 따라왔네.\n밀린 건 토요일에 하나씩 끝내고 일요일은 푹 쉬자.',updated_at:y+'T13:00:00Z'}],
    goals:[g('week',m,'비문학 틀린 문제 다시 풀기',true),g('week',m,'프리퀀시 누적 테스트 보기',false),g('month',month(t),'나비효과 15강까지 듣기',false),g('month',month(t),'100문장 절반 끝내기',true)],
    settings:[{id:1,exam_name:'수능',exam_date:'2027-11-18'}],join_requests:[]};
}

/* ---------- 상태와 계산 ---------- */
const S={role:null,view:false,uid:null,tab:'home',date:today(),week:monday(today()),mon:month(today()),db:{},edit:null,ask:null,replyId:null,cmt:false,stop:null,drafts:{},seen:today()};
const SUBJ=['국어','수학','영어','한국사','통합사회','통합과학','기타'],UNIT=['강','챕터','DAY','문장','쪽','단원'];
const lab=(u,a,b)=>{const n=a===b?a:`${a}~${b}`;return u==='DAY'?`DAY ${n}`:u==='문장'?`${n}번 문장`:u==='챕터'?`챕터 ${n}`:n+u};
const cnt=(u,n)=>u==='DAY'?`DAY ${n}개`:u==='챕터'?`챕터 ${n}개`:n+u;
// 형이 '동생 화면 보기'를 켜면 view 가 참이 되고, 동생과 같은 화면을 읽기 전용으로 본다
// 엄마(parent)는 형과 같은 화면을 보되 고치는 버튼이 없다. T: 형 쪽 화면, W: 형만 할 수 있는 일, P: 엄마
const T=()=>S.role!=='student'&&!S.view,W=()=>S.role==='teacher'&&!S.view,P=()=>S.role==='parent'&&!S.view;
const me=()=>S.view?S.stu||[...S.db.goals,...S.db.routines].map(x=>x.created_by).find(x=>x&&x!==S.uid):S.uid;
// 교재마다 체크를 모아 둔 표. 계획을 바꾸면 새 줄이 생기지만 group_id 가 같아 진도는 이어진다
let IX=new Map();
const build=()=>{IX=new Map();const g=new Map();
  for(const r of S.db.routines){g.set(r.id,r.group_id);const x=IX.get(r.group_id)||{all:[],vs:[],last:r};x.vs.push(r);if(r.start_date>=x.last.start_date)x.last=r;IX.set(r.group_id,x)}
  for(const c of S.db.checks)IX.get(g.get(c.routine_id))?.all.push(c);
  for(const x of IX.values())x.all.sort((a,b)=>a.n_to-b.n_to)};
const G=r=>IX.get(r.group_id);
const size=c=>c.n_to-c.n_from+1;
const ticks=(r,d)=>G(r).all.filter(c=>c.date===d);
const pos=r=>{const x=G(r),t0=Date.parse(x.last.base_at);return x.all.reduce((p,c)=>Date.parse(c.done_at)>t0?p+size(c):p,x.last.base)};
const fin=r=>{const l=G(r).last;return!!l.total&&pos(r)>=l.total};
const next=(r,n,skip=0)=>{const l=G(r).last,a=pos(r)+skip+1,b=a+n-1;return l.total&&a>l.total?null:{n_from:a,n_to:l.total?Math.min(b,l.total):b}};
const lastDay=r=>G(r).all.reduce((m,c)=>c.date>m?c.date:m,'');
const amt=(r,d)=>r.amts[dow(d)-1]||0;
const step=r=>Math.max(...G(r).last.amts);
const on=(r,d)=>r.start_date<=d&&(!r.end_date||d<=r.end_date)&&amt(r,d)>0&&!(fin(r)&&d>lastDay(r));
const ver=(g,d)=>G(g).vs.find(r=>on(r,d));
const groups=()=>[...IX.values()].map(x=>x.last).sort((a,b)=>SUBJ.indexOf(a.subject)-SUBJ.indexOf(b.subject)||a.title.localeCompare(b.title));
const active=()=>groups().filter(r=>!r.end_date||r.end_date>=today());
const span=(m,n)=>Array.from({length:n},(_,i)=>add(m,i));
const range=(a,b)=>{const L=[];for(let d=a;d<=b;d=add(d,1))L.push(d);return L};
const units=(r,a,b)=>G(r).all.reduce((s,c)=>c.date>=a&&c.date<=b?s+size(c):s,0);
// 토요일: 월~금에 정한 분량에서 이번 주에 끝낸 분량을 뺀 만큼이 밀린 것
const owed=(r,m)=>r.end_date&&r.end_date<today()?0:Math.max(0,span(m,5).reduce((s,d)=>{const v=ver(r,d);return s+(v?amt(v,d):0)},0)-units(r,m,add(m,5)));
const items=d=>{const w=dow(d),L=[];if(!w)return L;
  for(const g of groups()){
    const c=ticks(g,d);for(const x of c)L.push({r:g,c:x});
    if(w===6){const st=step(g);let left=owed(g,monday(d)),skip=0,k=0;while(left>0){const n=Math.min(st,left),x=next(g,n,skip);if(!x)break;L.push({r:g,n:x,k:k++});skip+=n;left-=n}}
    else{const v=!c.length&&ver(g,d);if(v)L.push({r:g,n:next(g,amt(v,d)),k:0})}
  }return L};
const rt=id=>S.db.routines.find(r=>r.id===id);
const rate=(from,to,f=()=>true)=>{let a=0,b=0;const t=today();for(const g of groups())if(f(g)){let p=0,n=0;for(const d of range(from,to<t?to:t)){const v=ver(g,d);if(v&&(d<t||ticks(g,d).length)){p+=amt(v,d);n++}}if(n){b+=n;a+=n*(fin(g)?1:Math.min(1,units(g,from,to)/p))}}return{b,p:b?Math.round(a/b*100):null}};
const mine=r=>W()||(r.created_by===me()&&r.start_date===today()&&r.group_id===r.id);
const planTxt=r=>{const ds=r.amts.map((n,i)=>n?WD[i+1]:'').filter(Boolean);return r.plan_kind==='week'?`일주일에 ${cnt(r.unit,r.amts.reduce((a,b)=>a+b,0))} (${ds.join(' ')})`:`하루에 ${cnt(r.unit,Math.max(...r.amts))}${ds.length<5?` (${ds.join(' ')})`:''}`};
const endDay=(left,amts,from)=>{let d=from;for(let i=0;i<2000&&left>0;i++){left-=amts[dow(d)-1]||0;if(left<=0)return d;d=add(d,1)}return null};
const full=s=>`${s.slice(0,4)}년 ${md(s)}`;

/* ---------- 화면 ---------- */
const I=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const TICK=I('<path d="M5 12.5l5 5L19.5 7" stroke-width="3"/>');
const MENU=[['home','홈','홈',I('<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-6h4v6"/>')],['today','오늘 할 일','오늘',I('<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8.5 12l2.5 2.5L16 9.5"/>')],['week','주간 기록','주간',I('<path d="M5 20v-7M12 20V5M19 20v-10"/>')],['month','월간 기록','월간',I('<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>')],['admin','관리','관리',I('<path d="M4 8h9M17 8h3M4 16h3M11 16h9"/><circle cx="15" cy="8" r="2"/><circle cx="9" cy="16" r="2"/>')]];
const btn=(act,txt,cls='sec',arg='')=>`<button type="button" class="${cls}" data-act="${act}" data-arg="${esc(arg)}">${txt}</button>`;
const draft=(k,v='')=>esc(S.drafts[k]??v);
const meter=p=>`<div class="bar"><i style="width:${Math.max(0,Math.min(100,p||0))}%"></i></div>`;
const card=(title,body,side='')=>`<section class="card"><div class="ch"><h2>${title}</h2>${side}</div>${body}</section>`;
const waiting=()=>S.db.helps.filter(h=>!h.reply).length+S.db.join_requests.length;

function shell(body){
  const w=W()?waiting():0,L=MENU;
  const b=([k,n,s,i])=>`<button type="button" data-act="tab" data-arg="${k}" aria-label="${n}" ${S.tab===k?'aria-current="page"':''}>${i}<span>${innerWidth<=820?s:n}</span>${k==='admin'&&w?`<span class="bdg" aria-label="확인할 것 ${w}개">${w}</span>`:''}</button>`;
  const out=DEMO?'':btn('logout','로그아웃','out');
  const see=T()?btn('view','동생 화면 보기','see'):'';
  return `${S.view?`<div class="demo" role="status"><span class="grow">동생 화면을 보는 중, 읽기 전용</span>${btn('view','내 화면으로')}</div>`:DEMO?`<div class="demo"><span class="grow">예시 데이터 체험판</span><button data-act="role" data-arg="student" aria-pressed="${!T()}">동생 화면</button><button data-act="role" data-arg="teacher" aria-pressed="${T()}">형 화면</button></div>`:''}
  <div class="top"><span class="logo">공부 체크</span><span class="row">${see}${out}</span></div>
  <aside><span class="logo">공부 체크</span><nav aria-label="메뉴"><div class="cap" style="margin:0">메뉴</div>${L.map(b).join('')}</nav>
  ${see}<div class="me"><i>${P()?'엄':T()?'형':'동'}</i><span>${P()?'엄마':T()?'형':'동생'}<small>${P()?'보기 전용':T()?'관리하는 사람':'수험생'}</small></span></div>${out}</aside>
  <main><div class="in">${body}</div></main>`;
}
const title=(sub,h,side='')=>`<div class="ttl"><p class="sub">${sub}</p><div class="row"><h1 class="grow">${h}</h1>${side}</div></div>`;

function helpBox(h,all){
  return `<div class="qa ${h.reply?'':'wait'} ${all?'full':''}"><span class="lab">${all?`${md(h.date)}, ${esc(h.ref||rt(h.routine_id)?.title||'')}`:'도움 요청'}</span><p>${esc(h.question)}</p>
    ${h.reply&&S.replyId!==h.id?`<div class="ans"><span class="lab">형의 답</span><p>${esc(h.reply)}</p></div>`:''}
    ${W()?(S.replyId===h.id?`<div class="ans"><label class="lab" for="rp">답변</label><textarea id="rp" data-draft="r${h.id}">${draft('r'+h.id,h.reply||'')}</textarea><div class="acts">${btn('replySave','답변 보내기','pri',h.id)}${btn('replyOpen','닫기')}</div></div>`:`<div class="acts">${btn('replyOpen',h.reply?'답변 고치기':'답변하기',h.reply?'txt':'pri',h.id)}</div>`)
      :(h.reply?'':`<div class="acts"><span class="sub grow" style="align-self:center">답변을 기다리는 중</span>${P()?'':btn('helpDel','취소하기','txt del',h.id)}</div>`)}</div>`;
}
function taskList(d,lite){
  const L=items(d),w=dow(d),can=!T()&&open_(d)&&w>0,seen=new Set();
  const html=L.map((it,i)=>{
    const {r,c}=it,x=c||(open_(d)?it.n:null),ok=!!c,end=L[i+1]?.r!==r,ids=G(r).vs.map(v=>v.id),k=r.group_id+d;
    const my=end&&!lite?S.db.helps.filter(h=>h.date===d&&ids.includes(h.routine_id)):[];my.forEach(h=>seen.add(h.id));
    const no=x?lab(r.unit,x.n_from,x.n_to):'',v=ver(r,d),more=can&&end&&ok&&d===today()&&next(r,(v&&amt(v,d))||step(r));
    return `<li class="task ${ok?'done':''}"><div class="row"><button type="button" class="ck" data-act="check" data-arg="${ok?c.id:r.id}" data-n="${it.n?size(it.n):''}" aria-pressed="${ok}" aria-label="${esc(r.title)} ${no} 완료" ${can&&(ok||it.k===0)?'':'disabled'}>${TICK}</button>
      <div class="grow"><div class="name">${esc(r.title)} <span class="no">${no}</span></div><div class="sub">${esc(r.subject)}${r.note?', '+esc(r.note):''}</div></div>
      ${can&&end&&!lite&&S.ask!==r.group_id?btn('ask','도움 요청','txt',r.group_id):''}</div>
      ${more&&!lite?`<div class="more"><button type="button" class="txt" style="margin:0" data-act="check" data-arg="${r.id}" data-n="${size(more)}">${lab(r.unit,more.n_from,more.n_to)}도 했어요</button></div>`:''}${my.map(h=>helpBox(h)).join('')}
      ${can&&end&&!lite&&S.ask===r.group_id?`<div class="qa"><label class="lab" for="hq">어디에서 막혔어?</label><textarea id="hq" data-draft="h${k}" placeholder="번호와 이해가 안 되는 부분을 적어 줘">${draft('h'+k)}</textarea><div class="acts">${btn('askSave','보내기','pri',r.id)}${btn('ask','닫기')}</div></div>`:''}</li>`}).join('');
  const none=!S.db.routines.length?"아직 등록한 교재가 없어요. '새 교재'로 추가하면 매일 할 일이 자동으로 떠요.":!w?'일요일은 쉬는 날. 푹 쉬고 월요일에 이어서 하자.':w===6?'이번 주에 밀린 것이 없어요.':'이날은 할 일이 없어요.';
  const extra=lite?[]:S.db.helps.filter(h=>h.date===d&&!seen.has(h.id));
  return (html?`<ul>${html}</ul>`:`<p class="none">${none}</p>`)+extra.map(h=>helpBox(h,1)).join('');
}
function message(d,latest){
  const cm=S.db.comments.find(c=>c.date===d);
  if(W())return cm&&!S.cmt?`<p class="msg pre">${esc(cm.body)}</p><div class="acts">${btn('cmt','고치기','txt')}</div>`
    :`<label class="lab" for="cm">${md(d)}, 동생에게 남길 말</label><textarea id="cm" data-draft="c${d}">${draft('c'+d,cm?.body||'')}</textarea><div class="acts">${btn('cmtSave',cm?'고친 내용 저장':'메시지 남기기','pri',d)}${cm?btn('cmtDel','삭제','txt del',d)+btn('cmt','닫기'):''}</div>`;
  const x=cm||(latest&&S.db.comments.filter(c=>c.date<d).sort((a,b)=>b.date.localeCompare(a.date))[0]);
  return x?`<p class="msg pre">${esc(x.body)}</p><p class="sub" style="margin-top:8px">${md(x.date)}</p>`:'<p class="none">아직 남긴 메시지가 없어요.</p>';
}
function goals(kind,start,R){
  const L=S.db.goals.filter(g=>g.kind===kind&&g.start===start).sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at))),k='g'+kind+start,id='g'+kind;
  return `<div class="pl"><div class="row"><span>교재 진도 달성률</span><span>${R.p==null?'기록 전':R.p+'%'}</span></div>${meter(R.p)}</div>
  ${L.map(g=>`<div class="goal ${g.done?'done':''}"><button type="button" class="ck s" data-act="goal" data-arg="${g.id}" aria-pressed="${g.done}" aria-label="${esc(g.text)} 완료" ${P()?'disabled':''}>${TICK}</button><span class="grow">${esc(g.text)}</span>${W()||g.created_by===me()?`<button type="button" class="txt" data-act="goalDel" data-arg="${g.id}" aria-label="${esc(g.text)} 삭제">삭제</button>`:''}</div>`).join('')}
  ${P()?(L.length?'':'<p class="none">아직 정한 목표가 없어요.</p>'):`<form class="add" data-form="goal" data-kind="${kind}" data-start="${start}"><input id="${id}" data-draft="${k}" maxlength="200" aria-label="${kind==='week'?'주간':'월간'} 목표" placeholder="목표 추가" value="${draft(k)}"><button class="sec">추가</button></form>`}`;
}
function progress(L=active()){
  return L.map(r=>{const p=pos(r),n=next(r,step(r)),e=r.total&&n?endDay(r.total-p,r.amts,add(today(),ticks(r,today()).length?1:0)):null;
    return `<div class="pg"><div class="row"><span class="grow">${esc(r.title)}</span><span>${p?lab(r.unit,p,p)+'까지':'시작 전'}${r.total?` <span class="sub">/ ${r.total}</span>`:''}</span></div>${r.total?meter(p/r.total*100):''}<p class="sub" style="margin-top:4px">${n?planTxt(r)+(e?`, ${full(e)}에 끝날 예정`:''):'모두 끝냈어요'}</p>${!T()&&mine(r)&&!r.end_date?`<div class="acts" style="margin-top:6px">${btn('edit','고치기','sec',r.id)}${G(r).all.length?'':btn('stop','지우기','sec del',r.id)}</div>`:''}</div>`}).join('')||'<p class="none">등록한 교재가 없어요.</p>';
}
function dday(){const x=S.db.settings[0]||{exam_name:'수능',exam_date:'2027-11-18'},n=Math.round((D(x.exam_date)-D(today()))/864e5);
  return `<div class="dd"><span class="sub">${esc(x.exam_name)} ${+x.exam_date.slice(0,4)}.${+x.exam_date.slice(5,7)}.${+x.exam_date.slice(8)} (${WD[dow(x.exam_date)]})</span><b>${n>0?'D-'+n:n?'D+'+-n:'D-DAY'}</b></div>`}
const headline=(L,d)=>{const n=L.filter(x=>!x.c).length,w=dow(d);
  if(!w)return'오늘은 푹 쉬는 날';if(!L.length)return w===6?'이번 주 할 일을 다 끝냈어요':'오늘은 할 일이 없어요';if(!n)return T()?'동생이 오늘 할 일을 다 끝냈어요':'오늘 할 일 끝!';
  return w===6?`이번 주에 못 한 것 ${n}개`:T()?`동생의 오늘 할 일 ${n}개 남음`:`오늘 할 일 ${n}개 남았어요`};
const newBtn=(c='sec')=>P()?'':btn('edit','새 교재',c);

function vHome(){
  const t=today(),L=items(t),n=L.filter(x=>x.c).length,m=monday(t),f=L.find(x=>!x.c),mm=month(t);
  return title(`${full(t)} ${WD[dow(t)]}요일`,headline(L,t))+
  `<div class="card ban"><div class="grow">${L.length?`<div class="row" style="justify-content:space-between;margin-bottom:9px"><span>${f?`다음은 ${esc(f.r.title)} ${lab(f.r.unit,f.n.n_from,f.n.n_to)}`:'모두 완료'}</span><span class="n">${n} / ${L.length}</span></div>${meter(n/L.length*100)}`:`<span class="n">${dow(t)?'남은 할 일이 없어요':'쉬는 날'}</span>`}</div>${dday()}</div>
  <div class="grid home"><div class="stack">${card(dow(t)===6?'이번 주에 못 한 것':'오늘 할 일',taskList(t,1),newBtn())}<div class="last">${card('교재 진도',progress())}</div></div>
  <div class="stack">${card('형의 메시지',message(t,1))}${card('주간 목표',goals('week',m,rate(m,add(m,5))),btn('tab','주간 기록','txt','week'))}${card(`${+t.slice(5,7)}월 목표`,goals('month',mm,rate(mm,mEnd(t))),btn('tab','월간 기록','txt','month'))}</div></div>`;
}
function vToday(){
  const d=S.date,t=today(),L=items(d),n=L.filter(x=>x.c).length,w=dow(d),rel=d===t?'오늘':d===add(t,-1)?'어제':'지난 날';
  const hs=S.db.helps.filter(h=>h.date!==d&&h.date>=add(t,-14)).sort((a,b)=>b.created_at.localeCompare(a.created_at));
  return title(rel,`${md(d)} ${WD[w]}요일`,`${d!==t?btn('goto','오늘로'):''}<button type="button" class="sec arr" data-act="day" data-arg="-1" aria-label="전날">&lt;</button><button type="button" class="sec arr" data-act="day" data-arg="1" aria-label="다음 날" ${d<t?'':'disabled'}>&gt;</button>`)+
  `<div class="grid"><div class="stack">${card(w===6?'이번 주에 못 한 것':'할 일',(L.length?`<div class="pl"><div class="row"><span>${L.length}개 중 ${n}개 완료</span></div>${meter(n/L.length*100)}</div>`:'')+taskList(d)+(!T()&&w&&!open_(d)&&L.length?'<p class="sub" style="margin-top:8px">지난 할 일은 어제 것까지만 체크할 수 있어요.</p>':''),newBtn())}</div>
  <div class="stack">${card('형의 메시지',message(d))}${T()?'':card('최근 질문',hs.map(h=>helpBox(h,1)).join('')||"<p class=\"none\">할 일 옆의 '도움 요청'을 누르면 형에게 질문을 남길 수 있어요.</p>")}</div></div>`;
}
const wrow=(n,x,c='')=>`<div class="wk ${c}"><span>${n}</span>${meter(x.p)}<span>${x.p==null?'없음':x.p+'%'}</span></div>`;
const nav=(act,now)=>`<button type="button" class="sec arr" data-act="${act}" data-arg="-1" aria-label="이전">&lt;</button><button type="button" class="sec arr" data-act="${act}" data-arg="1" aria-label="다음" ${now?'disabled':''}>&gt;</button>`;
const subj=(a,b)=>SUBJ.map(s=>[s,rate(a,b,r=>r.subject===s)]).filter(x=>x[1].b).map(x=>wrow(x[0],x[1])).join('')||'<p class="none">아직 기록이 없어요.</p>';
const score=(R,t)=>`<div class="big">${R.p==null?'기록 전':R.p+'%'}</div><p class="sub" style="margin-bottom:14px">${t}</p>`;
function vWeek(){
  const w=S.week,e=add(w,5),t=today(),now=w===monday(t),days=span(w,6),N={y:'완료',n:'못 함',w:'예정'},R=rate(w,e);
  const M=groups().map(g=>({r:g,c:days.map((d,i)=>{const n=ticks(g,d).length;return n?['y',n]:i<5&&ver(g,d)?[d>=t?'w':'n']:null})})).filter(x=>x.c.some(Boolean));
  const first=S.db.routines.reduce((m,r)=>r.start_date<m?r.start_date:m,t),wk=[];
  for(let i=7;i>=0;i--){const m=add(monday(t),-7*i);if(add(m,6)>=first)wk.push(wrow(`${+m.slice(5,7)}.${+m.slice(8)} 주`,rate(m,add(m,5)),m===w?'now':''))}
  return title('주간 기록',`${md(w)}~${md(add(w,6))}`,nav('week',now))+
  `<div class="grid"><div class="stack">${card('달성률',score(R,now?'오늘 남은 할 일은 아직 넣지 않았어요. 토요일에 채우면 올라가요.':'토요일에 채운 것까지 더했어요.')+(M.length?`<table><thead><tr><th scope="col">교재</th>${days.map(d=>`<th scope="col">${WD[dow(d)]}</th>`).join('')}</tr></thead><tbody>${M.map(g=>`<tr><th scope="row">${esc(g.r.title)}</th>${g.c.map(x=>`<td>${x?`<span class="d ${x[0]}" role="img" aria-label="${N[x[0]]}${x[1]>1?` ${x[1]}회`:''}">${x[1]>1?x[1]:''}</span>`:''}</td>`).join('')}</tr>`).join('')}</tbody></table><div class="key sub"><span><i class="d y"></i>완료</span><span><i class="d n"></i>못 함</span><span><i class="d w"></i>예정</span></div>`:'<p class="none">이 주에는 기록이 없어요.</p>'))}${card('최근 8주',wk.join(''))}</div>
  <div class="stack">${card('주간 목표',goals('week',w,R))}${card('과목별 달성률',subj(w,e))}</div></div>`;
}
function vMonth(){
  const m=S.mon,e=mEnd(m),t=today(),now=m===month(t),R=rate(m,e),pad=(dow(m)+6)%7;
  const cell=d=>{const w=dow(d),n=+d.slice(8);if(!w)return`<div class="off"><span>${n}</span><small>휴식</small></div>`;if(d>t)return`<div class="off"><span>${n}</span></div>`;
    const P=groups().filter(g=>ver(g,d)),k=w===6?groups().reduce((s,g)=>s+ticks(g,d).length,0):P.filter(g=>ticks(g,d).length).length;
    const c=w===6?(k?'full':''):!P.length?'':k===P.length?'full':d<t?'miss':'',x=w===6?(k?`+${k}`:''):P.length?`${k}/${P.length}`:'';
    return`<button type="button" class="${c} ${d===t?'t':''}" data-act="goto" data-arg="${d}" aria-label="${md(d)} ${x?(w===6?`보충 ${k}개`:`${P.length}개 중 ${k}개 완료`):'기록 없음'}"><span>${n}</span><small>${x}</small></button>`};
  const U=groups().map(g=>[g,units(g,m,e)]).filter(x=>x[1]);
  return title('월간 기록',`${m.slice(0,4)}년 ${+m.slice(5,7)}월`,nav('month',now))+
  `<div class="grid"><div class="stack">${card('달력',`<div class="cal">${WEEK.map(i=>`<span>${WD[i]}</span>`).join('')}${'<span></span>'.repeat(pad)}${range(m,e).map(cell).join('')}</div><p class="sub" style="margin-top:12px">날짜를 누르면 그날의 할 일을 볼 수 있어요. 토요일의 +는 보충한 개수예요.</p>`)}</div>
  <div class="stack">${card(`${+m.slice(5,7)}월 목표`,goals('month',m,R))}${card('이 달에 끝낸 분량',U.map(([g,n])=>`<div class="pg row"><span class="grow">${esc(g.title)}</span><span>${cnt(g.unit,n)}</span></div>`).join('')||'<p class="none">아직 끝낸 것이 없어요.</p>')}${card('과목별 달성률',subj(m,e))}</div></div>`;
}
function vAdmin(){
  const H=[...S.db.helps].sort((a,b)=>b.created_at.localeCompare(a.created_at)),a=H.filter(h=>!h.reply),b=H.filter(h=>h.reply).slice(0,30),x=S.db.settings[0]||{};
  const mats=active().map(r=>{const n=next(r,step(r));return`<li class="task"><div class="name">${esc(r.title)}</div><p class="sub">${esc(r.subject)}, ${planTxt(r)}${n?`, 다음은 ${lab(r.unit,n.n_from,n.n_to)}`:''}${r.end_date?`, ${md(r.end_date)}까지`:''}</p>${n?'':`<div class="qa wait full" style="margin:8px 0 0">${lab(r.unit,r.total,r.total)}까지 모두 끝냈어요. ${W()?"이어서 하려면 전체 분량을 늘리고, 다음 교재로 넘어가려면 '새 교재'로 추가하세요.":P()?'':"다음 교재를 시작하려면 '새 교재'로 추가하세요."}</div>`}
    ${mine(r)?`<div class="acts">${btn('edit','고치기','sec',r.id)}${r.end_date?'':S.stop===r.id?btn('stop','정말 그만두기','sec del',r.id)+btn('stopAsk','취소'):btn('stopAsk','그만두기','sec del',r.id)}</div>`:''}</li>`}).join('');
  return title(W()?'교재, 질문, 메시지, 디데이':'교재와 질문을 한곳에서 볼 수 있어요','관리')+`<div class="grid"><div class="stack">${W()&&S.db.join_requests.length?card('가입 요청',S.db.join_requests.map(q=>`<div class="qa wait full"><p>${esc(q.email)}</p><p class="sub">아는 이메일이 맞는지 확인하고, 누구인지에 맞게 고르세요. 엄마는 보기만 할 수 있어요.</p><div class="acts">${btn('joinOk','동생으로 승인','sec',q.user_id)}${btn('joinMom','엄마로 승인','sec',q.user_id)}${btn('joinNo','거절','sec del',q.user_id)}</div></div>`).join('')):''}${card(`${W()?'답변할':'답변을 기다리는'} 질문 ${a.length}개`,a.map(h=>helpBox(h,1)).join('')||`<p class="none">${W()?'답변할':'기다리는'} 질문이 없어요.</p>`)}${card('교재 관리',mats?`<ul>${mats}</ul><p class="sub" style="margin-top:10px">${W()?'계획을 바꾸거나 그만둬도 지난 기록은 그대로 남아요.':P()?'':'직접 추가한 교재는 그날 안에 고칠 수 있어요. 다른 교재의 계획은 형에게 말해 주세요.'}</p>`:'<p class="none">등록한 교재가 없습니다.</p>',newBtn('pri'))}</div>
  <div class="stack">${card('형의 메시지',message(today(),1))}${!W()?card('디데이',dday()):card('디데이 설정',`<form data-form="exam" class="stack" style="gap:12px"><div class="two"><div><label class="lab" for="xn">이름</label><input id="xn" name="n" maxlength="20" required value="${esc(x.exam_name)}"></div><div><label class="lab" for="xd">날짜</label><input id="xd" name="d" type="date" required value="${esc(x.exam_date)}"></div></div><div><button class="sec">저장</button></div></form>`)}${b.length?card('답변한 질문',b.map(h=>helpBox(h,1)).join('')):''}</div></div>`;
}
/* 새 교재 / 교재 고치기 */
const AUTO={1:[3],2:[2,4],3:[1,3,5],4:[1,2,4,5]};
const amtsOf=f=>{const k=f.days.length;return[1,2,3,4,5].map(i=>{const j=f.days.indexOf(i);return j<0?0:f.kind==='day'?f.n:Math.floor(f.n/k)+(j<f.n%k?1:0)})};
function preview(f){
  if(!f.n||!f.days.length)return'분량과 요일을 정하면 일정이 나와요.';
  if(f.kind==='week'&&f.n<f.days.length)return`일주일에 ${cnt(f.unit,f.n)}면 요일도 ${f.n}일까지만 고를 수 있어요.`;
  const A=amtsOf(f),s=f.kind==='week'?A.map((n,i)=>n?`${WD[i+1]} ${cnt(f.unit,n)}`:'').filter(Boolean).join(', '):`${f.days.map(i=>WD[i]).join(' ')}요일마다 ${cnt(f.unit,f.n)}`;
  const e=f.total>f.at?endDay(f.total-f.at,A,today()):null;
  return `${s}. 첫 할 일은 ${lab(f.unit,f.at+1,Math.min(f.total||1e9,f.at+A.find(Boolean)))}${e?`, 이대로 하면 ${full(e)}에 끝나요.`:'이에요.'}`;
}
function form(){
  const e=S.edit,f=e.f;
  return `<dialog aria-labelledby="fh"><form data-form="routine"><h2 id="fh">${e.id?'교재 고치기':'새 교재'}</h2>
  <div><label class="lab" for="f1">교재명</label><input id="f1" name="title" maxlength="60" required value="${esc(f.title)}" placeholder="예: 나비효과 수능편"></div>
  <div class="two"><div><label class="lab" for="f2">과목</label><select id="f2" name="subject">${SUBJ.map(s=>`<option ${s===f.subject?'selected':''}>${s}</option>`).join('')}</select></div>
  <div><label class="lab" for="f6">세는 단위</label><select id="f6" name="unit">${UNIT.map(s=>`<option ${s===f.unit?'selected':''}>${s}</option>`).join('')}</select></div></div>
  <div class="two"><div><label class="lab" for="f5">전체 챕터 수</label><input id="f5" name="total" type="number" inputmode="numeric" min="1" max="9999" value="${esc(f.total??'')}" placeholder="모르면 비워 두기"></div>
  <div><label class="lab" for="f4">현재 진도 (끝낸 번호)</label><input id="f4" name="base" type="number" inputmode="numeric" min="0" max="9999" required value="${esc(f.at)}"></div></div>
  <div><span class="lab">앞으로 진도 계획</span><div class="two"><div class="seg">${[['day','하루에'],['week','일주일에']].map(([k,v])=>`<label><input type="radio" name="kind" id="k${k}" value="${k}" ${f.kind===k?'checked':''}><span>${v}</span></label>`).join('')}</div><input id="f7" name="n" type="number" inputmode="numeric" min="1" max="200" required value="${esc(f.n)}" aria-label="분량"></div></div>
  <div><span class="lab">공부할 요일</span><div class="days">${[1,2,3,4,5].map(i=>`<label><input type="checkbox" name="wd" id="w${i}" value="${i}" aria-label="${WD[i]}요일" ${f.days.includes(i)?'checked':''}><span>${WD[i]}</span></label>`).join('')}</div><p class="sub" style="margin-top:6px">토요일은 못 한 것 하기, 일요일은 휴식이에요.</p></div>
  <p class="pv" id="pv">${esc(preview(f))}</p>
  <div><label class="lab" for="f3">안내 (선택)</label><input id="f3" name="note" maxlength="200" value="${esc(f.note)}" placeholder="예: 시간 재고 풀기"></div>
  <div class="acts" style="margin:0"><button class="pri">저장</button>${btn('editClose','취소')}</div></form></dialog>`;
}
function render(){
  if(!S.role)return;
  build();
  const a=document.activeElement?.id,y=scrollY,dy=document.querySelector('dialog')?.scrollTop||0;
  document.body.className=DEMO||S.view?'hasdemo':'';
  $app.innerHTML=shell(({home:vHome,today:vToday,week:vWeek,month:vMonth,admin:vAdmin})[S.tab]())+(S.edit?form():'');
  const g=document.querySelector('dialog');if(g){g.showModal();g.addEventListener('cancel',e=>{e.preventDefault();A.editClose()});g.scrollTop=dy}
  if(S.view)document.querySelectorAll('main input,main textarea').forEach(x=>{x.readOnly=true});
  scrollTo(0,y);if(a)document.getElementById(a)?.focus();
}
function login(msg='',up=false){
  S.role=null;S.view=false;document.body.className='';
  $app.innerHTML=`<div class="login"><form data-form="login" data-up="${up?1:''}"><h1>${up?'회원가입':'공부 체크'}</h1><div><label class="lab" for="em">이메일</label><input id="em" name="email" type="email" autocomplete="username" required></div><div><label class="lab" for="pw">비밀번호${up?' (6자 이상)':''}</label><input id="pw" name="password" type="password" minlength="${up?6:1}" autocomplete="${up?'new-password':'current-password'}" required></div>${msg?`<p class="del" role="alert">${esc(msg)}</p>`:''}<button class="pri">${up?'가입하기':'로그인'}</button>${up?btn('signMode','이미 계정이 있어요','txt','in'):btn('signMode','처음이면 회원가입','txt','up')}<p class="sub">${up?'가입한 뒤 형이 승인하면 시작할 수 있어요.':'한 번 로그인하면 이 기기에서는 계속 유지돼요.'}</p></form></div>`;
}
function pending(email){
  S.role=null;S.view=false;document.body.className='';
  $app.innerHTML=`<div class="login"><div class="bx"><h1>승인을 기다리는 중</h1><p>${esc(email)}로 가입했어요. 형이 관리 화면에서 승인하면 바로 시작할 수 있어요.</p>${btn('recheck','다시 확인','pri')}${btn('logout','로그아웃','txt')}</div></div>`;
}

/* ---------- 동작 ---------- */
let tt;const toast=m=>{$toast.textContent=m;(document.querySelector('dialog')||document.body).append($toast);clearTimeout(tt);tt=setTimeout(()=>$toast.textContent='',3500)};
let writes=0,rev=0;
const typing=()=>/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
async function save(local,remote,ok){ // 화면을 먼저 바꾸고, 저장에 실패하면 서버 내용으로 되돌린다
  local();writes++;rev++;render();
  try{await remote();if(ok)toast(ok);return true}
  catch(e){console.error(e);toast(e.code==='P0001'?e.message+'.':'저장하지 못했어요. 인터넷 연결을 확인하고 다시 시도하세요.');return false}
  finally{writes--;rev++;if(!writes&&!DEMO)await reload(true)}
}
async function reload(quiet){
  const v=rev;
  try{const db=await store.load();if(v!==rev||writes)return;
    if(JSON.stringify(db)!==JSON.stringify(S.db)){S.db=db;build();if(!(quiet&&typing())&&!S.edit)render()}
  }catch(e){console.error(e);if(!quiet)throw e}
}
const rm=(t,f)=>{S.db[t]=S.db[t].filter(x=>!f(x))};
const go=()=>{S.edit=S.ask=S.replyId=S.stop=null;S.cmt=false};
const day=()=>S.tab==='today'?S.date:today();
const A={
  async view(){if(!S.view)S.stu=(await sb.rpc('student_id')).data;S.view=!S.view;S.date=today();go();render();scrollTo(0,0)},
  role(v){S.view=false;S.role=S.uid=v;S.tab='home';go();render();scrollTo(0,0)},
  tab(v){S.tab=v;S.date=today();go();render();scrollTo(0,0)},
  day(n){S.date=add(S.date,+n);go();render()},
  goto(d){S.date=d||today();S.tab='today';go();render();scrollTo(0,0)},
  week(n){S.week=add(S.week,7*n);render()},
  month(n){S.mon=addM(S.mon,+n);render()},
  async logout(){await sb.auth.signOut({scope:'local'});S.db={};S.drafts={};go();S.tab='home';login()},
  check(id,el){const d=day(),c=S.db.checks.find(x=>x.id===id);
    if(c){if(G(rt(c.routine_id)).all.some(x=>x.n_to>c.n_to&&Date.parse(x.done_at)>=Date.parse(c.done_at)))return toast('나중에 한 것부터 차례로 취소해 주세요.');
      return save(()=>rm('checks',x=>x.id===id),()=>store.del('checks',{id}))}
    const n=next(rt(id),+el.dataset.n||1);if(!n)return;const row={id:uid(),routine_id:id,date:d,...n};
    save(()=>S.db.checks.push({...row,done_at:new Date().toISOString()}),()=>store.ins('checks',row))},
  ask(id){S.ask=id||null;render();document.getElementById('hq')?.focus()},
  async askSave(id){const r=rt(id),d=day(),k='h'+r.group_id+d,q=(S.drafts[k]||'').trim();if(!q)return toast('막힌 부분을 적어 주세요.');if(q.length>2000)return toast('2,000자까지 쓸 수 있어요.');
    const it=items(d).filter(x=>x.r===r),x=it.find(x=>x.c)||it[0],z=x&&(x.c||x.n);
    const row={id:uid(),routine_id:id,date:d,ref:r.title+(z?' '+lab(r.unit,z.n_from,z.n_to):''),question:q};
    if(await save(()=>{S.db.helps.push({...row,created_at:new Date().toISOString(),reply:null});S.ask=null},()=>store.ins('helps',row),'형에게 질문을 보냈어요.'))delete S.drafts[k];else{S.ask=r.group_id;render()}},
  helpDel(id){save(()=>rm('helps',h=>h.id===id),()=>store.del('helps',{id}))},
  replyOpen(id){S.replyId=id||null;render();document.getElementById('rp')?.focus()},
  async replySave(id){const h=S.db.helps.find(x=>x.id===id),k='r'+id,v=(S.drafts[k]??h.reply??'').trim();if(!v)return toast('답변을 적어 주세요.');if(v.length>4000)return toast('4,000자까지 쓸 수 있어요.');
    const p={reply:v,replied_at:new Date().toISOString()};
    if(await save(()=>{Object.assign(h,p);S.replyId=null},()=>store.upd('helps',{id},p),'답변을 보냈어요.'))delete S.drafts[k];else{S.replyId=id;render()}},
  cmt(){S.cmt=!S.cmt;if(!S.cmt)delete S.drafts['c'+day()];render();document.getElementById('cm')?.focus()},
  async cmtSave(d){const k='c'+d,v=(S.drafts[k]??S.db.comments.find(c=>c.date===d)?.body??'').trim();if(!v)return toast('메시지를 적어 주세요.');if(v.length>4000)return toast('4,000자까지 쓸 수 있어요.');
    const row={date:d,body:v,updated_at:new Date().toISOString()};
    if(await save(()=>{rm('comments',c=>c.date===d);S.db.comments.push(row);S.cmt=false},()=>store.put('comments',row),'메시지를 남겼어요.'))delete S.drafts[k];else render()},
  cmtDel(d){delete S.drafts['c'+d];save(()=>{rm('comments',c=>c.date===d);S.cmt=false},()=>store.del('comments',{date:d}),'메시지를 삭제했어요.')},
  joinOk(id){save(()=>rm('join_requests',q=>q.user_id===id),()=>rpc('answer_join',{who:id,ok:true}),'동생 계정을 승인했어요.')},
  joinMom(id){save(()=>rm('join_requests',q=>q.user_id===id),()=>rpc('answer_join',{who:id,ok:true,as_role:'parent'}),'엄마 계정을 승인했어요.')},
  joinNo(id){save(()=>rm('join_requests',q=>q.user_id===id),()=>rpc('answer_join',{who:id,ok:false}),'가입 요청을 거절했어요.')},
  signMode(v){login('',v==='up')},
  recheck(){start()},
  goal(id){const g=S.db.goals.find(x=>x.id===id),done=!g.done;save(()=>{g.done=done},()=>store.upd('goals',{id},{done}))},
  goalDel(id){save(()=>rm('goals',g=>g.id===id),()=>store.del('goals',{id}))},
  edit(id){const r=id&&rt(id);S.stop=null;
    S.edit={id:id||null,at:r?pos(r):0,f:r?{title:r.title,subject:r.subject,note:r.note,unit:r.unit,total:r.total,at:pos(r),kind:r.plan_kind,n:r.plan_kind==='week'?r.amts.reduce((a,b)=>a+b,0):Math.max(...r.amts),days:r.amts.flatMap((n,i)=>n?[i+1]:[])}:{title:'',subject:'국어',note:'',unit:'강',total:null,at:0,kind:'day',n:1,days:[1,2,3,4,5]}};render();document.getElementById('f1')?.focus()},
  editClose(){S.edit=null;render()},
  stopAsk(id){S.stop=id||null;render()},
  stop(id){const r=rt(id);S.stop=null;
    if(!G(r).all.length&&!S.db.helps.some(h=>h.routine_id===id)&&r.start_date>=today())
      return save(()=>rm('routines',x=>x.id===id),()=>store.del('routines',{id}),'교재를 지웠어요.');
    const end=used(r,today())?today():add(today(),-1);
    save(()=>{r.end_date=end},()=>store.upd('routines',{id},{end_date:end}),'교재를 그만두었어요. 지난 기록은 남아 있어요.')}
};
const used=(r,d)=>S.db.checks.some(c=>c.routine_id===r.id&&c.date===d)||S.db.helps.some(h=>h.routine_id===r.id&&h.date===d);
function read(){const f=document.querySelector('[data-form=routine]'),g=n=>f.elements[n].value.trim();
  return{title:g('title'),subject:g('subject'),unit:g('unit'),note:g('note'),kind:g('kind'),n:+g('n'),days:[...f.querySelectorAll('[name=wd]:checked')].map(x=>+x.value).sort(),at:+g('base'),total:g('total')?+g('total'):null}}
async function saveRoutine(){
  const f=S.edit.f=read(),old=S.edit.id&&rt(S.edit.id),at0=S.edit.at;
  if(!f.title)return toast('교재명을 적어 주세요.');if(!f.days.length)return toast('요일을 하나 이상 고르세요.');
  if(f.kind==='week'&&f.n<f.days.length)return toast(`요일을 ${f.n}일까지만 골라 주세요.`);
  if(f.total&&f.at>f.total)return toast('현재 진도가 전체 챕터 수보다 클 수 없어요.');
  const p={title:f.title,subject:f.subject,note:f.note,plan_kind:f.kind,amts:amtsOf(f),unit:f.unit,total:f.total},nowT=new Date().toISOString(),mv=f.at!==at0?{base:f.at,base_at:nowT}:{};
  const keep=S.edit;S.edit=null;let ok;
  if(!old){const id=uid(),row={id,group_id:id,...p,base:f.at,start_date:today(),end_date:null};ok=await save(()=>S.db.routines.push({...row,base_at:nowT,created_by:S.uid}),()=>store.ins('routines',row),dow(today())%6?'교재를 추가했어요. 오늘 할 일에 바로 떠요.':'교재를 추가했어요. 월요일부터 할 일에 떠요.')}
  else{
    // 분량이나 요일을 바꾸거나 끝난 교재를 이어 가면, 옛 계획은 끝내고 새 계획을 시작해 지난 달성률을 지킨다
    const again=fin(old)&&!(f.total&&f.at>=f.total),ld=lastDay(old),sched=String(old.amts)!==String(p.amts)||again,from=used(old,today())?add(today(),1):today();
    if(!T()||!sched||old.start_date>=from)ok=await save(()=>Object.assign(old,p,mv),()=>store.upd('routines',{id:old.id},{...p,...mv}),'고친 내용을 저장했어요.');
    else{const row={id:uid(),group_id:old.group_id,...p,base:old.base,base_at:old.base_at,...mv,start_date:from,end_date:null},end=again&&ld>=old.start_date?ld:add(from,-1);
      ok=await save(()=>{old.end_date=end;S.db.routines.push(row)},async()=>{await store.ins('routines',row);try{await store.upd('routines',{id:old.id},{end_date:end})}catch(e){await store.del('routines',{id:row.id});throw e}},from===today()?'오늘부터 새 계획이 적용돼요.':'내일부터 새 계획이 적용돼요.')}
  }
  if(!ok){S.edit=keep;render()}
}
const LOOK=new Set(['view','role','tab','day','goto','week','month','logout']);
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b||b.disabled)return;if((S.view||P())&&!LOOK.has(b.dataset.act))return toast('보기 전용이라 바꿀 수 없어요.');A[b.dataset.act](b.dataset.arg,b)});
document.addEventListener('input',e=>{const t=e.target,k=t.dataset.draft;if(k)S.drafts[k]=t.value;
  if(S.edit&&t.closest('[data-form=routine]')){const f=S.edit.f=read();
    if(t.name==='kind'||t.name==='n'){f.days=f.kind==='week'&&f.n?AUTO[f.n]||[1,2,3,4,5]:f.kind==='day'&&t.name==='kind'?[1,2,3,4,5]:f.days;for(const i of[1,2,3,4,5])document.getElementById('w'+i).checked=f.days.includes(i)}
    document.getElementById('pv').textContent=preview(f)}});
document.addEventListener('submit',async e=>{e.preventDefault();if(S.view||P())return toast('보기 전용이라 바꿀 수 없어요.');const F=e.target,f=F.elements,w=F.dataset.form;
  if(w==='routine')return saveRoutine();
  if(w==='goal'){const {kind,start}=F.dataset,k='g'+kind+start,text=(S.drafts[k]||'').trim();if(!text)return;const row={id:uid(),kind,start,text};delete S.drafts[k];
    if(!await save(()=>S.db.goals.push({...row,done:false,created_by:S.uid,created_at:new Date().toISOString()}),()=>store.ins('goals',row))){S.drafts[k]=text;render()}return}
  if(w==='exam'){const p={exam_name:f.n.value.trim(),exam_date:f.d.value};if(!p.exam_name)return;return save(()=>Object.assign(S.db.settings[0],p),()=>store.upd('settings',{id:1},p),'디데이를 바꿨어요.')}
  F.querySelector('.pri').disabled=true;
  const cred={email:f.email.value.trim(),password:f.password.value};
  if(F.dataset.up){
    const {data,error}=await sb.auth.signUp(cred);
    if(error){login(error.code==='user_already_exists'?'이미 가입한 이메일이에요. 로그인해 주세요.':error.code==='weak_password'?'비밀번호를 더 길게 정해 주세요.':error.code==='signup_disabled'?'지금은 가입이 막혀 있어요. 형에게 말해 주세요.':'가입하지 못했어요. 잠시 뒤 다시 시도하세요.',error.code!=='user_already_exists');return}
    if(!data.session)return login('메일함에서 확인 링크를 누른 뒤 로그인하세요.');
    return start();
  }
  const {error}=await sb.auth.signInWithPassword(cred);
  if(error)return login(error.code==='email_not_confirmed'?'메일함에서 확인 링크를 먼저 눌러 주세요.':error.status===400?'이메일이나 비밀번호가 맞지 않아요.':'로그인하지 못했어요. 잠시 뒤 다시 시도하세요.');
  start();
});
const tick=()=>{ if(!S.role||document.hidden)return;
  const t=today();if(t!==S.seen){if(S.date===S.seen)S.date=t;if(S.week===monday(S.seen))S.week=monday(t);if(S.mon===month(S.seen))S.mon=month(t);S.seen=t;if(!typing()&&!S.edit)render()}
  if(!DEMO)reload(true)};
setInterval(tick,30000);document.addEventListener('visibilitychange',tick);
matchMedia('(max-width:820px)').addEventListener('change',()=>{if(!S.edit)render()});

async function start(){
  try{
    if(DEMO){S.role=S.uid='student';S.db=sample();return render()}
    const {data:{session}}=await sb.auth.getSession();if(!session)return login();
    const {data,error}=await sb.from('members').select('role');if(error)throw error;
    if(!data.length){await rpc('request_join');return pending(session.user.email||'')}
    S.uid=session.user.id;S.db=await real.load();S.role=data[0].role;render();
  }catch(e){console.error(e);$app.innerHTML='<div class="login"><div class="bx"><h2>연결하지 못했어요</h2><p>인터넷 연결을 확인하세요. 오래 쓰지 않았다면 Supabase 프로젝트가 일시 정지됐을 수도 있어요.</p><button class="pri" onclick="location.reload()">다시 시도</button></div></div>'}
}
if(DEMO)start();
else{const s=document.createElement('script');s.src='supabase.js';s.onload=()=>{sb=supabase.createClient(cfg.url.trim(),cfg.key.trim());start()};s.onerror=()=>{$app.textContent='supabase.js 파일을 찾지 못했습니다.'};document.head.append(s)}
}
