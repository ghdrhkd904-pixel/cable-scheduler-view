"use strict";
const $=id=>document.getElementById(id),iso=d=>d.toISOString().slice(0,10),parse=s=>new Date(s+'T00:00:00Z'),days=(a,b)=>Math.round((parse(b)-parse(a))/86400000);
let snapshot;
const projectName=p=>(p.need_jointers?'👷 접속원 필요 · ':'')+p.name;
const duration=p=>p.task==='시험'?' · 총 '+(days(p.start,p.end)+1)+'일':p.working_days!==undefined?' · 평일 '+p.working_days+'일':'';
const now=new Date();$('start').value=iso(new Date(Date.UTC(now.getFullYear(),now.getMonth(),1)));$('end').value=iso(new Date(Date.UTC(now.getFullYear()+2,now.getMonth(),0)));
function cell(row,value){const c=document.createElement('td');c.textContent=value;row.append(c);}
function svgElement(name,attributes){const el=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [key,value] of Object.entries(attributes))el.setAttribute(key,String(value));return el;}
function routeY(item,key){const bar=[...item.row.querySelectorAll('.bar')].find(b=>b.dataset.transferKey===key);return item.row.offsetTop+(bar?bar.getBoundingClientRect().top-item.row.getBoundingClientRect().top+bar.offsetHeight/2:35);}
function drawRoutes(routes,rowMap,start,end,count){
  if(!$('arrows').checked)return;
  const chart=$('chart'),svg=svgElement('svg',{class:'route-overlay',width:chart.scrollWidth,height:chart.scrollHeight,'aria-hidden':'true'});
  const defs=svgElement('defs',{}),marker=svgElement('marker',{id:'routeArrow',viewBox:'0 0 10 10',refX:8,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'});
  marker.append(svgElement('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#346ca4',stroke:'none'}));defs.append(marker);svg.append(defs);
  for(const t of routes){const from=rowMap.get(t.from),to=rowMap.get(t.to);if(!from||!to||t.date<start||t.date>end)continue;
    if(!from.keys.has(t.key)||!to.keys.has(t.key))continue;
    const x=from.timeline.offsetLeft+days(start,t.date)/count*from.timeline.offsetWidth,y1=routeY(from,t.key),y2=routeY(to,t.key),elbow=Math.min(chart.scrollWidth-3,x+12);
    svg.append(svgElement('circle',{cx:x,cy:y1,r:3,fill:'#346ca4'}));svg.append(svgElement('path',{d:`M ${x} ${y1} H ${elbow} V ${y2} H ${x+2}`,'marker-end':'url(#routeArrow)'}));
  }
  chart.append(svg);
}
function render(){
  if(!snapshot)return;const start=$('start').value,end=$('end').value;
  if(!start||!end||end<start||start<'1900-01-01'||end>'2199-12-31'){$('error').textContent='조회 시작일과 종료일 순서를 확인하세요.';return;}$('error').textContent='';
  const count=days(start,end)+1,query=$('search').value.toLowerCase(),fs=new Map(snapshot.facilities.map(f=>[f.id,f.name])),rs=new Map(snapshot.resources.map(r=>[r.id,r]));
  const phases=snapshot.phases.filter(p=>p.start<=end&&p.end>=start&&p.name.toLowerCase().includes(query));
  const keys=new Set(phases.map(p=>p.transfer_key).filter(Boolean)),routes=(snapshot.transfers||[]).filter(t=>keys.has(t.key));
  $('rows').replaceChildren();$('chart').replaceChildren();$('routes').replaceChildren();$('routes').hidden=!routes.length;
  if(routes.length){const title=document.createElement('strong');title.textContent='공간 이동 경로';$('routes').append(title);for(const t of routes){const note=document.createElement('div');note.textContent=t.name+' · '+rs.get(t.from).name+' → '+rs.get(t.to).name+' · '+t.date+(t.explicit?' 이동 시작':' 시험 시작일 이동 (이동 기간 생략)')+(t.date<start||t.date>end?' / 조회 기간 밖':'');$('routes').append(note);}}
  const axis=document.createElement('div');axis.className='row time-axis';
  const axisLabel=document.createElement('div');axisLabel.className='label';axisLabel.textContent='시험장 / 공간';
  const axisTime=document.createElement('div');axisTime.className='timeline';
  for(let date=start;date<=end;){const d=parse(date),next=iso(new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1))),limit=next>end?end:next;
    const tick=document.createElement('span');tick.className='month-tick';tick.style.left=(days(start,date)/count*100)+'%';tick.style.width=((days(date,limit)+(next>end?1:0))/count*100)+'%';tick.textContent=d.getUTCFullYear()+'\n'+(d.getUTCMonth()+1)+'월';axisTime.append(tick);date=next;}
  axis.append(axisLabel,axisTime);$('chart').append(axis);
  const rowMap=new Map();
  for(const r of snapshot.resources){
    const row=document.createElement('div');row.className='row';const label=document.createElement('div');label.className='label';label.textContent=fs.get(r.facility)+' / '+r.name;
    const timeline=document.createElement('div');timeline.className='timeline';const resourcePhases=phases.filter(p=>p.resource===r.id),visibleKeys=new Set(resourcePhases.map(p=>p.transfer_key));
    const groups=new Map();for(const p of resourcePhases){const key=p.project_key||p.transfer_key||p.name;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);}
    const fixed=window.innerWidth<=600?140:220;
    const names=document.createElement('div');names.className='resource-names';names.style.left=(fixed+8)+'px';names.style.width=Math.max(90,Math.min(900,$('chart').clientWidth-fixed-24))+'px';
    const track=document.createElement('div');track.className='resource-track';const laneEnds=[];
    for(const items of [...groups.values()].sort((a,b)=>a[0].start.localeCompare(b[0].start))){
      const groupStart=items.map(p=>p.start).sort()[0],groupEnd=items.map(p=>p.end).sort().at(-1);let lane=laneEnds.findIndex(end=>end<groupStart);if(lane<0)lane=laneEnds.length;laneEnds[lane]=groupEnd;
      const caption=document.createElement('div');caption.className='project-name';
      const code='P'+String(Number((items[0].project_key||'p0').slice(1))+1).padStart(2,'0');
      caption.textContent=(items.some(p=>p.conflicted)?'⚠ 일정 중복 · ':'')+code+' · '+projectName(items[0])+' · '+items[0].status;
      for(const task of [...new Set(items.map(p=>p.task))]){const chip=document.createElement('span');chip.className='caption-task';const swatch=document.createElement('i');swatch.className=task==='조립'?'assembly':task==='시험'?'testing':task==='이동 대기'?'wait':'move';chip.append(swatch,document.createTextNode(task));caption.append(chip);}
      names.append(caption);
      for(const p of items){const bar=document.createElement('div');bar.className='bar '+(p.task==='조립'?'assembly':p.task==='이동 대기'?'wait':p.task==='이동 및 설치'?'move':'testing');
        const first=Math.max(0,days(start,p.start)),last=Math.min(count,days(start,p.end)+1);bar.style.left=(first/count*100)+'%';bar.style.width=((last-first)/count*100)+'%';bar.style.top=(6+lane*42)+'px';if(p.conflicted)bar.classList.add('conflicted');if(p.need_jointers&&p.task==='조립')bar.classList.add('staff-issue');
        if(p.transfer_key)bar.dataset.transferKey=p.transfer_key;
        bar.textContent=code+' · '+projectName(p)+' · '+p.task+duration(p);bar.title=projectName(p)+' · '+p.task+' · '+p.start+' ~ '+p.end+duration(p);track.append(bar);
      }
    }
    track.style.height=Math.max(52,laneEnds.length*42+10)+'px';timeline.append(names,track);
    row.append(label,timeline);$('chart').append(row);rowMap.set(r.id,{row,timeline,keys:visibleKeys});
  }
  drawRoutes(routes,rowMap,start,end,count);
  for(const p of phases){const row=document.createElement('tr'),r=rs.get(p.resource);for(const v of [projectName(p),fs.get(r.facility)+' / '+r.name,p.task+duration(p),p.start,p.end,p.status])cell(row,v);$('rows').append(row);}
}
async function refresh(){
  try{
    let next;
    if(window.ScheduleReadModel)next=await window.ScheduleReadModel.load();
    else{const response=await fetch('./state',{cache:'no-store'});if(!response.ok)throw Error('최신 일정을 가져오지 못했습니다.');next=await response.json();}
    snapshot=next;
    $('updated').textContent='Rev.'+String(snapshot.revision).padStart(3,'0')+' · 마지막 저장 '+(snapshot.updated?new Date(snapshot.updated).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'없음')+(snapshot.published_at?' · 마지막 공유 '+new Date(snapshot.published_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'')+' · 조회 '+new Date().toLocaleTimeString('ko-KR');render();
  }catch(error){$('error').textContent=(error.message||'공유 일정을 가져오지 못했습니다.')+(snapshot?' 현재 표시된 내용은 이전 조회 결과입니다.':'');}
}
$('apply').onclick=render;$('search').oninput=render;$('refresh').onclick=refresh;$('arrows').onchange=render;window.addEventListener('resize',()=>{if(snapshot)render();});refresh();setInterval(refresh,window.ScheduleReadModel?.interval||30000);
