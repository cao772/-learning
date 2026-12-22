/* Four deterministic teaching timelines. All model times are in milliseconds. */
(function () {
  'use strict';
  const ms=n=>n+' ms';
  const opts={
    1:['两路检索能省多少时间',['串行','并发'],[['关键词检索',100,20,400,10],['向量检索',200,20,400,10]],0],
    2:['20 毫秒的闹钟',['主线程读取','工作线程读取'],[['阻塞 I/O 用时',100,5,180,5]],0],
    3:['数据就绪后，谁还在等',['轻计算','重计算','异步等待'],[['A 数据就绪时刻',5,2,120,1],['B 持续时间',100,1,120,1]],1],
    6:['从检索到回答',['串行','并发','向量超时降级'],[],1]
  };
  function model(stage,mode,values) {
    const rows=[];
    const bar=(title,start,stop,kind,tag)=>rows.push({title,start,stop,kind,tag:tag||ms(stop-start)});
    const dot=(title,t)=>bar(title,t,t,'dot',ms(t));
    if(stage===1 || stage===6){
      const agent=stage===6, serial=mode===0, cut=mode===2;
      const a=agent?60:values[0], b=agent?120:values[1], s=serial?a:0;
      const v=s+(cut?50:b), both=Math.max(v,a), end=both+(agent?80:0);
      bar('关键词检索',0,a,'io');
      bar(cut?'向量超时':'向量检索',s,v,cut?'gap':'io');
      if (agent) bar('合并后生成',both,end,'cpu');
      dot(agent?'回答完成':'两路完成',end);
      const text=agent?
        (cut?'向量检索在 50 ms 时超时。第 60 ms 拿到关键词结果后开始生成，快了 60 ms，但少了文档丙。':
        serial?'两路先后等待 60 和 120 ms。两路都返回后才能合并去重，再用 80 ms 生成回答。':
        '两路同时发出，等到较慢的向量检索结束。生成依赖检索结果，仍需完整的 80 ms。'):
        '逐个等需 '+ms(a+b)+'，一起等需 '+ms(Math.max(a,b))+'。两段等待重叠 '+ms(Math.min(a,b))+'，前提是两路互不依赖。';
      function state(t){
        if(t>=end)return agent?'回答已生成':'两路结果已到齐';
        if(t>=both)return '已去重，正在生成回答';
        if(t<s)return '关键词检索中，向量查询尚未发出';
        if(t>=v)return cut?'向量查询超时，仍在等关键词':'向量已返回，仍在等关键词';
        if(t>=a)return '关键词已返回，仍在等向量';
        return '两路查询都在等待远端响应';
      }
      return {rows,end,text,state,metric:'总用时',value:end,
        intro:agent?'关键词返回甲、乙，向量返回乙、丙。合并忽略耗时，生成用 80 ms。':'两个检索服务接收同一个问题。只模拟远端等待，不计发送与解析开销。',
        docs:agent?t=>[t>=a,t>=a || (!cut&&t>=v),!cut&&t>=v]:null,
        dropped:cut?50:Infinity};
    }
    const alarm=stage===2, a=alarm?20:values[0], s=alarm?0:1, b=alarm?values[0]:values[1];
    const free=mode===(alarm?1:2), done=s+b, fire=free?a:Math.max(a,done), end=Math.max(done,fire), lag=fire-a;
    const who=alarm?'闹钟':'A';
    if(alarm)bar(free?'工作线程':'主线程',s,done,'io');
    else bar('A 等数据',0,a,'io');
    if(!alarm)bar(free?'B 等待':'B 计算',s,done,free?'io':'cpu');
    if(alarm)dot('预计响铃',a);
    bar('额外等待',a,fire,'gap');
    dot(alarm?'实际响铃':'A 恢复',fire);
    function state(t){
      if(t>=end)return alarm?'读取与响铃均已完成':'两项任务均已完成';
      if(t<s)return 'A 开始查询，B 尚未开始';
      if(t>=fire)return alarm?'闹钟已响，工作线程仍在读取':'A 已恢复，B 仍在异步等待';
      if(t>=a)return alarm?'闹钟已到点，主线程仍在读取':'数据已到，B 仍占用循环线程';
      if(t>=done)return alarm?'读取完毕，等待闹钟到点':'B 已结束，仍在等 A 的数据';
      return alarm?(free?'工作线程读取，主线程可以响应':'主线程同步读取，循环暂停'):
        (free?'两项等待重叠，循环可以响应':'B 正在计算，A 的数据还没到');
    }
    const text=lag?
      (alarm?'主线程在同步读取期间无法处理定时器。':'A 的数据到达时，B 还没有让出线程。')+
      who+'到第 '+ms(fire)+' 才能'+(alarm?'响起':'恢复')+'，晚了 '+ms(lag)+'。':
      (free?(alarm?'读取交给工作线程。主线程可按时处理闹钟，读取本身仍需 '+ms(b)+'。':'B 在等待时让出线程，A 的数据到达就能处理，无需等到 B 结束。'):
        (alarm?'主线程在闹钟到期前或到期时完成读取，闹钟未被推迟。':'B 在数据到达前或到达时结束，A 可以直接恢复。'));
    return {rows,end,text,state,metric:'额外等待',value:lag,
      intro:alarm?'读取从 0 ms 开始，闹钟预定在 20 ms 响起。忽略线程调度和提交开销。':
        'A 从 0 ms 开始等数据。B 在 1 ms 时开始，计算期间不让出线程。图中忽略其他调度开销。'};
  }
  const css=`
.timing-demo{--blue:#214b82;--ink:#16191e;--edge:#dededa;--pad:clamp(10px,2.4%,22px);--left:6.4em;--right:4.8em;background:white;color:var(--ink);border:1px solid var(--edge);border-radius:14px;font:400 14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:normal;font-variant-numeric:tabular-nums;container-type:inline-size;overflow:hidden}
.timing-demo *{box-sizing:border-box}
.timing-demo .tm-body{padding:var(--pad)}
.timing-demo .tm-header,.timing-demo .tm-keys,.timing-demo .tm-controls,.timing-demo .tm-status,.timing-demo .tm-mat{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.timing-demo .tm-header,.timing-demo .tm-status{justify-content:space-between}
.timing-demo .tm-title{font-size:19px;font-weight:650}
.timing-demo .tm-keys{gap:5px}
.timing-demo button{font-family:inherit;font-size:13px;line-height:1.3;font-weight:500;background:white;color:var(--ink);border-radius:22px;border:1px solid #cfd4dd;cursor:pointer;min-height:36px;text-align:center;padding:7px 12px;white-space:nowrap;letter-spacing:normal;box-shadow:none;margin:0}
.timing-demo button:hover:not(:disabled){border-color:var(--blue)}
.timing-demo button[aria-pressed=true],.timing-demo button[data-btn=run]{background:var(--ink);color:#fff;border-color:var(--ink)}
.timing-demo button:disabled{opacity:.4;cursor:default}
.timing-demo button:focus-visible,.timing-demo input:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.timing-demo .tm-desc{color:#424b57;font-size:13px;line-height:1.6;margin:8px 0 12px}
.timing-demo .tm-inputs{display:flex;flex-wrap:wrap;gap:4px 22px}
.timing-demo .tm-inputs label{display:grid;grid-template-columns:1fr auto;gap:0 5px;align-items:center;flex:1 1 195px;font-size:13px}
.timing-demo .tm-inputs output{font:500 13px/1.5 ui-monospace,Menlo,monospace;color:var(--blue);white-space:nowrap}
.timing-demo input[type=range]{display:block;grid-column:1/-1;width:100%;min-width:0;margin:0;padding:0;min-height:28px;cursor:pointer;accent-color:var(--blue);box-shadow:none;border:0}
.timing-demo .tm-plot{margin:14px 0 12px}
.timing-demo .tm-axis,.timing-demo .tm-row{display:grid;grid-template-columns:var(--left) minmax(0,1fr) var(--right);align-items:center}
.timing-demo .tm-axis{font-size:inherit;color:#5c6673;margin-bottom:8px}
.timing-demo .tm-axis>span,.timing-demo .tm-ticks{font-size:12px}
.timing-demo .tm-ticks{height:1.5em;position:relative}
.timing-demo .tm-ticks span{position:absolute;transform:translateX(-50%);white-space:nowrap}
.timing-demo .tm-lanes{position:relative}
.timing-demo .tm-row{height:42px}
.timing-demo .tm-name{font-size:13px;font-weight:500}
.timing-demo .tm-num{font:500 13px/1.3 ui-monospace,Menlo,monospace;text-align:right;letter-spacing:-.3px}
.timing-demo .tm-track{height:18px;position:relative;background:#f0f2f5;border-radius:3px}
.timing-demo .tm-item{position:absolute;height:100%;background:#bdd4f7;border-radius:3px}
.timing-demo .tm-item.tm-cpu{background:#6e99da}
.timing-demo .tm-item.tm-gap{background:repeating-linear-gradient(125deg,#5481bd 0 3px,#dce9fc 3px 6px)}
.timing-demo .tm-item.tm-dot{height:10px;width:10px;top:50%;transform:translate(-50%,-50%) rotate(45deg);border-radius:1px;background:var(--blue)}
.timing-demo .tm-future{position:absolute;inset:0 var(--right) 0 var(--left);background:linear-gradient(to right,transparent 0 var(--x),#ffffffa6 var(--x) 100%);pointer-events:none}
.timing-demo .tm-cursor{position:absolute;left:var(--x);top:0;bottom:0;width:1.5px;transform:translateX(-50%);background:#111c2a}
.timing-demo .tm-cursor:before{content:'';position:absolute;top:0;left:50%;width:7px;height:7px;transform:translate(-50%,-50%);border-radius:50%;background:#111c2a}
.timing-demo .tm-status{font-size:13px;padding-top:10px;border-top:1px solid var(--edge);gap:5px}
.timing-demo .tm-metric{color:var(--blue);font-weight:600;white-space:nowrap}
.timing-demo .tm-text{font-size:14px;color:#25303d;line-height:1.65;margin-top:8px}
.timing-demo .tm-mat{font-size:13px;margin-top:10px}
.timing-demo .tm-doc{padding:3px 9px;border:1px dashed #9ba6b6;border-radius:4px;color:#596477;font-size:12px}
.timing-demo .tm-doc[data-state=hit]{background:#dce9fc;color:#1c437c;border:1px solid #aec6eb}
.timing-demo .tm-doc[data-state=miss]{text-decoration:line-through}
.timing-demo .tm-controls{padding:12px var(--pad);border-top:1px solid var(--edge);gap:10px}
.timing-demo .tm-seek{display:flex;align-items:center;flex:1 1 180px;gap:10px;min-width:0}
.timing-demo .tm-seek input{flex:1 1 0}
.timing-demo .tm-seek span{font:500 12px/1.2 ui-monospace,Menlo,monospace;white-space:nowrap}
@container (max-width:535px){
 .timing-demo .tm-title{font-size:17px}
 .timing-demo .tm-plot{--left:5.15em;--right:4.35em}
 .timing-demo .tm-row{height:37px}
 .timing-demo .tm-name,.timing-demo .tm-num,.timing-demo .tm-desc{font-size:12px}
 .timing-demo button{padding:7px 10px;min-height:39px}
 .timing-demo .tm-seek{flex-basis:100%;order:-1}
 .timing-demo .tm-controls .tm-keys{width:100%;justify-content:space-between}
 .timing-demo .tm-ticks span:nth-child(even){display:none}
 .timing-demo .tm-text{font-size:13px}
}
`;
  window.mountTimeline=function(root,stage){
    stage=Number(stage);
    if(![1,2,3,6].includes(stage)) stage=1;
    const [title,modes,params,initial]=opts[stage], values=params.map(p=>p[1]);
    const wrap=document.createElement('div');
    wrap.className='timing-demo';wrap.setAttribute('role','group');wrap.setAttribute('aria-label',title);
    wrap.innerHTML=`<style>${css}</style>
      <div class="tm-body">
        <div class="tm-header"><div class="tm-title">${title}</div><div class="tm-keys" role="group" aria-label="模拟方式">${modes.map((m,i)=>`<button type="button" data-mode="${i}">${m}</button>`).join('')}</div></div>
        <div class="tm-desc"></div>
        <div class="tm-inputs">${params.map(([k,v,min,max,step],i)=>`<label><span>${k}</span><output></output><input type="range" aria-label="${k}，毫秒" min="${min}" max="${max}" step="${step}" value="${v}" data-param="${i}"></label>`).join('')}</div>
        <div class="tm-plot" role="img"><div class="tm-axis"><span>时间 (ms)</span><div class="tm-ticks"></div></div><div class="tm-lanes"></div></div>
        <div class="tm-status"><span class="tm-live" aria-live="polite"></span><span class="tm-metric"></span></div>
        ${stage===6?'<div class="tm-mat">已获材料 <span class="tm-doc">文档甲</span><span class="tm-doc">文档乙</span><span class="tm-doc">文档丙</span></div>':''}
        <div class="tm-text"></div>
      </div>
      <div class="tm-controls"><div class="tm-keys">
        <button type="button" data-btn="run">播放</button><button type="button" data-btn="prev">上一步</button><button type="button" data-btn="next">下一步</button><button type="button" data-btn="reset">重播</button>
      </div>
      <label class="tm-seek"><input type="range" min="0" step="1" aria-label="时间轴进度，毫秒"><span></span></label></div>`;
    root.replaceChildren(wrap);
    const $=s=>wrap.querySelector(s), all=s=>Array.from(wrap.querySelectorAll(s)),btn=s=>$('[data-btn="'+s+'"]');
    const speed=6000, seek=$('.tm-seek input'), counter=$('.tm-seek span'),live=$('.tm-live'),docs=all('.tm-doc'),lanes=$('.tm-lanes');
    let mode=initial, current,steps,clock=0,raf=null,gone=false;
    function stop(){
      if(raf!==null)cancelAnimationFrame(raf);
      raf=null;btn('run').textContent='播放';
    }
    function draw(t){
      if(gone)return;
      clock=Math.min(current.end,Math.max(0,Math.round(t)));
      const {end,state}=current;
      lanes.style.setProperty('--x',(clock*100/end)+'%');
      seek.value=clock;
      counter.textContent=clock+' / '+ms(end);
      seek.setAttribute('aria-valuetext',counter.textContent);
      const now=state(clock);
      if(live.textContent!==now)live.textContent=now;
      if(current.docs)current.docs(clock).forEach((hit,i)=>{
        const miss=i===2&&clock>=current.dropped;
        const flag=hit?'hit':miss?'miss':'pending';
        if(docs[i].dataset.state!==flag){
          docs[i].dataset.state=flag;
          docs[i].textContent='文档'+'甲乙丙'[i]+(hit?' ✓':miss?' 缺失':' 待定');
        }
      });
      btn('prev').disabled=clock===0;btn('next').disabled=clock===end;
      if(clock===end)stop();
    }
    function build(){
      stop();
      current=model(stage,mode,values);
      const {end,rows}=current,pct=t=>(t*100/end)+'%';
      steps=[...new Set([0,...rows.flatMap(r=>[r.start,r.stop])])].sort((a,b)=>a-b);
      all('[data-mode]').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===mode)));
      all('[data-param]').forEach((e,i)=>{e.value=values[i];e.previousElementSibling.value=ms(values[i])});
      $('.tm-desc').textContent=current.intro;
      $('.tm-ticks').innerHTML=[0,1,2,3,4].map(i=>`<span style="left:${i*25}%">${+(end*i/4).toFixed(2)}</span>`).join('');
      lanes.innerHTML=rows.map(r=>`<div class="tm-row"><span class="tm-name">${r.title}</span><div class="tm-track"><div class="tm-item tm-${r.kind}" style="left:${pct(r.start)};${r.kind==='dot'?'':'width:'+pct(r.stop-r.start)}"></div></div><span class="tm-num">${r.tag}</span></div>`).join('')+'<div class="tm-future"><div class="tm-cursor"></div></div>';
      $('.tm-plot').setAttribute('aria-label',rows.map(r=>r.title+' '+(r.kind==='dot'?r.tag:ms(r.start)+' 到 '+ms(r.stop))).join('，'));
      $('.tm-metric').textContent=current.metric+'  '+ms(current.value);
      $('.tm-text').textContent=current.text;
      seek.max=end;
      draw(end);
    }
    function play(restart){
      stop();
      if(restart||clock===current.end)draw(0);
      const from=clock, beginning=performance.now(), end=current.end;
      btn('run').textContent='暂停';
      function tick(now){
        if(gone||raf===null)return;
        const point=Math.floor(from+Math.max(0,now-beginning)*end/speed);
        if(point!==clock)draw(point);
        if(clock<end)raf=requestAnimationFrame(tick);
      }
      raf=requestAnimationFrame(tick);
    }
    function command(event){
      const b=event.target.closest('button');
      if(!b||b.disabled)return;
      if(b.dataset.mode!==undefined){
        mode=Number(b.dataset.mode);
        if(stage===3)values[1]=mode===0?2:100;
        build();return;
      }
      const key=b.dataset.btn;
      if(key==='run')return raf!==null?stop():play(false);
      if(key==='reset')return play(true);
      stop();
      draw(key==='next'?steps.find(t=>t>clock)??current.end:steps.filter(t=>t<clock).pop()??0);
    }
    function adjust(event){
      const el=event.target;
      stop();
      if(el===seek)draw(+el.value);
      else if(el.dataset.param!==undefined){
        const i=Number(el.dataset.param);
        values[i]=+el.value;
        if(stage===3&&mode!==2&&i===1)mode=values[i]<10?0:1;
        build();
      }
    }
    wrap.addEventListener('click',command);wrap.addEventListener('input',adjust);build();
    return function dispose(){gone=true;stop();wrap.removeEventListener('click',command);wrap.removeEventListener('input',adjust);wrap.remove()};
  };
})();
