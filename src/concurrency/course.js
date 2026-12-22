(() => {
  'use strict';
  const $=s=>document.querySelector(s);
  const units=JSON.parse($('#lessons').textContent), byID=new Map(units.map(x=>[x.id,x]));
  const raw=atob($('#labsrc').textContent.trim());
  const python=new TextDecoder().decode(Uint8Array.from(raw,c=>c.charCodeAt(0)));
  const key='xunxu-python-concurrency-v1';
  const stages=['计算机运行原理','进程、线程与协程','asyncio 调度','高并发服务架构','性能分析与优化','Agent 综合实战'];
  const goals=['分清计算时间和等待时间，判断哪些工作可以重叠。','找出任务共享的资源，选择合适的执行方式。','解释数据就绪后还要等待的原因，读懂任务调度。','把负载分散到多个进程，控制请求和连接数量。','从 P99 的变化找到需要进一步验证的调用环节。','画出检索与生成的依赖关系，兼顾速度、完整性和容量。'];
  const demoNames=['两路查询','阻塞与线程','事件循环','连接池','P99','Agent 检索'];
  const demoIDs=['1.6','2.3','3.3','4.3','5.1','6.1'];
  const labNames=['两路检索','协程与任务','调度延迟','线程与进程池','限并发与取消','慢请求与分位数','混合检索与降级'];
  const habitat='https://openai.com/index/scaling-storage-one-billion-users-part-one/';
  const py='https://docs.python.org/zh-cn/3/library/';
  const sources=[
    [['Python 字节码',py+'dis.html'],['并发执行',py+'concurrency.html']],
    [['线程与 GIL',py+'threading.html'],['进程池',py+'concurrent.futures.html'],['同步原语',py+'asyncio-sync.html']],
    [['协程与任务',py+'asyncio-task.html'],['调试异步服务',py+'asyncio-dev.html'],['I/O 多路复用',py+'selectors.html']],
    [['FastAPI 异步指南','https://fastapi.tiangolo.com/async/'],['ASGI','https://asgi.readthedocs.io/en/latest/introduction.html'],['Celery 任务','https://docs.celeryq.dev/en/stable/userguide/tasks.html']],
    [['Prometheus 直方图','https://prometheus.io/docs/practices/histograms/'],['OpenTelemetry 追踪','https://opentelemetry.io/docs/concepts/signals/traces/'],['k6 负载模型','https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/open-vs-closed/']],
    [['并发与超时',py+'asyncio-task.html'],['流式响应','https://fastapi.tiangolo.com/advanced/custom-response/#streamingresponse'],['vLLM 指标','https://docs.vllm.ai/en/latest/usage/metrics/']]
  ];
  const safe=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const group=n=>units.filter(x=>Number(x.id[0])===n);
  const pad=n=>String(n).padStart(2,'0');
  const state={last:'',done:[],notes:{}};
  let storageOK=true, alertTimer, cleanup, current, selectedDemo=4;
  function normalize(s){
    if(!s||!Array.isArray(s.done)||!s.notes||typeof s.notes!=='object')throw Error('bad state');
    const notes={};
    for(const x of units)if(typeof s.notes[x.id]==='string' && s.notes[x.id].trim())notes[x.id]=s.notes[x.id].slice(0,1100);
    return {last:byID.has(s.last)?s.last:'',done:units.map(x=>x.id).filter(id=>s.done.includes(id)),notes};
  }
  try{const r=localStorage.getItem(key);if(r)Object.assign(state,normalize(JSON.parse(r)))}catch{storageOK=false}
  function toast(s){$('#notify').textContent=s;clearTimeout(alertTimer);alertTimer=setTimeout(()=>$('#notify').textContent='',2700)}
  function save(){
    try{if(!storageOK)throw Error();localStorage.setItem(key,JSON.stringify(state));return true}
    catch{storageOK=false;toast('浏览器未能保存，请导出备份。');return false}
  }
  const done=id=>state.done.includes(id);
  const home=()=>state.last||'1.1';
  const status=()=>storageOK?'保存在当前浏览器，可在「笔记与进度」中导出。':'当前仅临时保存，请导出备份。';
  function drawer(on){
    $('#menu').setAttribute('aria-expanded',String(on));$('#nav').classList.toggle('open',on);
    $('#curtain').hidden=!on;
    if(on){$('#nav').querySelector('a[aria-current]')?.scrollIntoView({block:'nearest'})}
  }
  function sidebar(){
    const selected=current?Number(current.id[0]):0;
    $('#overall').style.width=(100*state.done.length/units.length)+'%';
    $('#nav').innerHTML='<div class="minor"><a href="#home">学习路线</a><span>'+state.done.length+' / 36</span></div><ol class="track">'+
      stages.map((name,i)=>{
        const n=i+1, rows=group(n), count=rows.filter(x=>done(x.id)).length;
        return '<li class="'+(n===selected?'chosen ':'')+(count===6?'ok':'')+'"><a class="stage" href="#'+n+'.1"><span class="index">'+(count===6?'✓':pad(n))+'</span><b>'+name+'</b><span class="count">'+count+'/6</span></a>'+
        (n===selected?'<ul class="subs">'+rows.map(x=>'<li><a href="#'+x.id+'" '+(x===current?'aria-current="page"':'')+'><span class="mono">'+(done(x.id)?'✓':x.id)+'</span>'+safe(x.title)+'</a></li>').join('')+'</ul>':'')+'</li>';
      }).join('')+'</ol><div class="side-labs"><p>按问题进入</p><a href="#3.3">数据到了，协程还在等</a><a href="#4.3">慢进程为何更忙</a><a href="#5.1">均值变化小，P99 却跳高</a><a href="#6.5">估算千并发的容量</a></div>';
  }
  function link(name,url){return '<a target="_blank" rel="noopener noreferrer" href="'+url+'">'+name+'</a>'}
  function demo(n){
    if(cleanup)cleanup();
    const node=$('#live');node.replaceChildren();
    selectedDemo=n;
    if(!current)document.querySelectorAll('.track > li').forEach((node,i)=>node.classList.toggle('chosen',i===n-1));
    cleanup=n===4?window.mountPool(node):n===5?window.mountTail(node):window.mountTimeline(node,n);
    document.querySelectorAll('#gallery button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===n)));
    if($('#contextlink'))$('#contextlink').innerHTML='<a href="#'+demoIDs[n-1]+'">进入 '+demoIDs[n-1]+'　'+safe(byID.get(demoIDs[n-1]).title)+'</a>';
  }
  let tourTimer=null, tour='off', settle=0;
  function stopTour(reason){
    clearInterval(tourTimer);tourTimer=null;tour=reason;
    const control=$('#tour');
    if(control)control.textContent=reason==='paused'?'继续路线导览':reason==='done'?'重播路线导览':'播放路线导览';
    if(reason!=='paused' && $('#tourline'))$('#tourline').hidden=true;
  }
  function runScene(n){
    demo(n);settle=0;
    const target=$('#live');
    if(n===4)target.querySelector('[data-act=reset]').click();
    else target.querySelector('[data-act=run],[data-btn=run]').click();
    const strip=$('#tourline');
    strip.hidden=false;
    strip.textContent=pad(n)+' / 06　'+goals[n-1];
  }
  function guide(){
    const active=()=>$('#live').querySelector('[data-act=run],[data-btn=run]');
    if(tour==='playing'){
      if(active()?.textContent==='暂停')active().click();
      stopTour('paused');return;
    }
    if(tour==='paused'){
      if(!settle)active()?.click();
    }else runScene(1);
    tour='playing';$('#tour').textContent='暂停路线导览';
    $('.demo-zone').scrollIntoView({block:'start'});
    tourTimer=setInterval(()=>{
      if(document.hidden||$('#tools').open)return;
      if(active()?.textContent==='暂停')return;
      if(++settle<9)return;
      if(selectedDemo===6){stopTour('done');return}
      runScene(selectedDemo+1);
    },300);
  }
  function overview(){
    $('#page').innerHTML='<div class="eyebrow">交互课程　/　6 个阶段 · 36 个单元</div><h1>Python 并发与高性能后端</h1>'+
    '<p class="hero">8 个核心怎样接住 1,000 个请求？沿着一次提问，追踪时间花在了计算、等待，还是排队。</p>'+
    '<div class="actions"><a class="btn solid" href="#'+home()+'">'+(state.last?'继续学习　'+state.last:'从第一课开始')+'</a><a class="btn" href="#catalog">全部单元</a></div>'+
    '<section class="demo-zone" aria-label="互动实验"><div class="headrow"><button class="tour" id="tour" type="button">播放路线导览</button><div id="gallery">'+demoNames.map((n,i)=>'<button data-scene="'+(i+1)+'">'+n+'</button>') .join('')+'</div></div><div id="tourline" hidden aria-live="polite"></div><div id="live"></div>'+
    '<div class="legend"><span id="contextlink"></span><span>教学模拟 · 数值可随设定变化</span></div></section>'+
    '<section id="catalog" class="section"><h2>完整学习路线</h2><p class="tiny">点选单元可直接阅读。完成练习后，自己决定是否标记为已掌握。</p><div class="tree">'+
    stages.map((s,i)=>'<div class="chapter"><h3><span class="num">'+pad(i+1)+'</span>'+s+'</h3><p>'+goals[i]+'</p><ol class="maplist">'+group(i+1).map(u=>'<li><a href="#'+u.id+'"><span class="mono">'+u.id+'</span><span>'+safe(u.title)+'</span><span class="donecheck">'+(done(u.id)?'已掌握':state.notes[u.id]?'有笔记':'')+'</span></a></li>').join('')+'</ol></div>').join('')+
    '</div></section><section class="section"><h2>案例来源与实验边界</h2><p class="intro">调度延迟与连接复用的案例来自 '+link('OpenAI 的 Habitat 工程文章',habitat)+'。这里用固定时序重建因果关系，改变到达间隔或复用规则，结论也可能变化。页面中的数字均为教学设定。Python 实验使用本机计时，不接入生产服务。</p></section>';
    $('#tour').onclick=guide;
    $('#gallery').onclick=e=>{if(e.target.dataset.scene){stopTour('off');demo(+e.target.dataset.scene)}};
    for(const type of ['click','input'])$('#live').addEventListener(type,e=>{if(e.isTrusted&&e.target.closest('button,input'))stopTour('off')});
    demo(selectedDemo);
    if(location.hash==='#catalog')requestAnimationFrame(()=>$('#catalog')?.scrollIntoView());
  }
  const models={
    '1.1':['核秒怎样换算成时间',[['请求数',1000,100,3000,100],['可并行核心',8,1,32,1],['每次计算（ms）',10,1,50,1]],(r,n,m)=>'合计 '+round(r*m/1000)+' 核秒，理想并行计算至少用 '+round(r*m/1000/n)+' 秒。','这里只计算本地工作，未计网络往返、排队和核心间竞争。'],
    '4.6':['队列能撑多久',[['到达量 / 秒',120,30,200,5],['处理量 / 秒',80,30,200,5],['队列容量',200,50,800,50]],(a,b,c)=>a>b?'每秒增加 '+(a-b)+' 个，约 '+round(c/(a-b))+' 秒后排满。':'在当前匀速假设下没有持续积压。','忽略随机波动，假设开始时队列为空。'],
    '6.3':['文档入库的瓶颈',[['解析页数 / 秒',20,5,80,5],['向量化页数 / 秒',10,5,80,5]],(a,b)=>'500 页至少需要 '+round(500/Math.min(a,b))+' 秒，'+(a===b?'两段速度相同。':(a<b?'解析':'向量化')+'更慢。'),'假设两阶段稳定重叠，不计首次启动与收尾耗时。'],
    '6.4':['多久才能读完回答',[['首个 token（ms）',800,100,2000,50],['输出 token 数',201,1,501,10],['相邻间隔（ms）',50,5,100,5]],(a,b,c)=>'首个 token 后还要等 '+(b-1)+' 段间隔，合计 '+round((a+(b-1)*c)/1000)+' 秒。','假设每次等长间隔只产生一个 token。'],
    '6.5':['容量估算',[['平均在途数',1000,100,3000,100],['平均停留（秒）',2,0.5,10,0.5],['一次占用（ms）',80,10,250,10]],(a,b,c)=>'每秒约完成 '+round(a/b)+' 次提问，下游平均占用 '+round(2*a/b*c/1000)+' 个名额。','稳定流量，每次提问固定查两次。实际容量要给突发请求留出余量。']
  };
  function round(n){return Math.round(n*1000)/1000}
  function calculator(id){
    if(!models[id])return;
    const [title,params,func,tip]=models[id],box=$('#calc');
    box.innerHTML='<div class="model"><h3>'+title+'</h3><div class="tuner">'+params.map(([k,v,min,max,step])=>'<label><span class="metrics">'+k+'<span class="metricoutput"></span></span><input type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+v+'"></label>').join('')+'</div><output aria-live="polite"></output><p class="tiny">'+tip+'</p></div>';
    function calc(){const vals=[...box.querySelectorAll('input')].map(i=>{i.parentNode.querySelector('.metricoutput').textContent=i.value;return i.valueAsNumber});box.querySelector('output').textContent=func(...vals)}
    box.oninput=calc;calc();
  }
  function read(x){
    const i=units.indexOf(x), n=Number(x.id[0]), prev=units[i-1], next=units[i+1];
    const scene=({'1.5':2,'1.6':1,'2.3':2,'3.3':3,'3.5':1,'4.1':2,'4.3':4,'5.1':5,'5.2':3,'5.4':6,'6.1':6,'6.2':6})[x.id];
    const caution=scene===6?'这里先省略鉴权和查询向量的生成，只看两路检索、等待策略与生成。下方练习会改变前提。':'演示采用简化时序，数值为教学假设。';
    const extras=x.id==='3.3'?'<p class="intro">在 Habitat 的案例里，一部分高延迟请求已经等到存储层返回，处理响应的协程却迟迟排不上。用相同的 5 ms 数据就绪时刻，切换下面三种工作方式，看看哪段时间能省下来。</p>':x.id==='4.3'?'<p class="intro">先看一轮突发请求结束时，C 的三条连接在队伍哪一端。播放到复用阶段，保持进度不变，切换策略。比较三台进程各自收到多少条后续请求。</p>':'';
    $('#page').innerHTML='<div class="eyebrow"><a href="#catalog">全部单元</a>　/　'+stages[n-1]+'　/　'+x.id+'</div><h1>'+safe(x.title)+'</h1>'+
    '<p class="question">'+safe(x.q)+'</p><p class="unit-note">'+safe(x.body)+'</p>'+extras+
    (scene?'<div class="demo-zone"><div id="live"></div><div class="legend">'+caution+'</div></div>':'')+
    '<section class="chunk"><h2>动手验证</h2><p>'+safe(x.try)+'</p><div id="calc"></div>'+
    (x.lab?'<div class="foottext"><button class="btn" id="openlab">Python 实验 '+x.lab+' · '+labNames[x.lab-1]+'</button></div>':'')+'</section>'+
    '<section class="chunk"><h2>换个条件想一想</h2><p>'+safe(x.check)+'</p><details><summary>查看推理</summary><p>'+safe(x.answer)+'</p></details></section>'+
    '<section class="section"><label for="note"><h2>我的理解</h2></label><textarea id="note" rows="3" maxlength="1100" placeholder="写下预测、实际结果和仍有疑问的地方。"></textarea><span class="remember" id="localinfo"></span>'+
    '<div class="unit-foot"><button class="btn" id="mark" type="button"></button><div class="actions">'+(prev?'<a href="#'+prev.id+'" class="btn">上一单元</a>':'')+'<a href="#'+(next?next.id:'catalog')+'" class="btn solid">'+(next?'下一单元　'+next.id:'查看整条路线')+'</a></div></div></section>'+
    '<div class="foottext"><span>延伸阅读</span>'+sources[n-1].map(a=>link(...a)).join('')+([3,4,5].includes(n)?link('Habitat 工程案例',habitat):'')+'</div>'+
    '<div class="foottext">'+(prev?'<a href="#'+prev.id+'">前置 · '+safe(prev.title)+'</a>':'')+'<a href="#'+demoIDs[n-1]+'">本阶段实验 · '+demoNames[n-1]+'</a></div>';
    if(scene)demo(scene);
    calculator(x.id);
    if(x.lab)$('#openlab').onclick=()=>labs(x.lab);
    $('#note').value=state.notes[x.id]||'';
    $('#localinfo').textContent=status();
    $('#note').oninput=e=>{const v=e.target.value;if(v.trim())state.notes[x.id]=v;else delete state.notes[x.id];save();$('#localinfo').textContent=status()};
    const mark=$('#mark');
    function label(){mark.textContent=done(x.id)?'已掌握 · 撤销':'标记为已掌握';mark.setAttribute('aria-pressed',String(done(x.id)))}
    mark.onclick=()=>{state.done=done(x.id)?state.done.filter(k=>k!==x.id):state.done.concat(x.id);save();label();sidebar()};label();
  }
  function route(){
    stopTour("off");
    if(cleanup){cleanup();cleanup=null}
    current=byID.get(location.hash.slice(1));
    drawer(false);sidebar();
    if(current){if(state.last!==current.id){state.last=current.id;save()}read(current)}
    else overview();
    window.scrollTo(0,0);$('#page').focus({preventScroll:true});$('#nav').scrollTop=0;
    document.title=(current?current.title+' · ':'')+'Python 并发与高性能后端 · 循序';
  }
  function download(name,text,type){
    const url=URL.createObjectURL(new Blob([text],{type:type+';charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);
  }
  function modal(title,content){$('#dialogtitle').textContent=title;$('#toolbody').innerHTML=content;$('#tools').showModal()}
  function labs(n){
    modal('Python 离线实验','<p>下载脚本后在文件所在目录运行。需要 Python 3.11 或更新版本，只用标准库。把课号改成 1 至 7 即可切换实验。</p><div class="actions"><button class="btn solid" id="getpy">下载 asyncio_lab.py</button></div><pre>python3 asyncio_lab.py '+n+' --code\npython3 asyncio_lab.py '+n+' --answer</pre><p class="tiny">Windows 可以把 python3 换成 py -3。程序在本机模拟外部服务，没有真实 API 调用。</p>'+labNames.map((s,i)=>'<div class="noteitem"><span class="mono">0'+(i+1)+'</span>　'+s+'　<a href="#'+['1.6','3.1','3.3','2.3','3.6','5.1','6.1'][i]+'">配套单元</a></div>').join(''));
    $('#getpy').onclick=()=>download('asyncio_lab.py',python,'text/plain');
  }
  function journal(){
    const notes=units.filter(u=>state.notes[u.id]);
    modal('笔记与进度','<p>已掌握 '+state.done.length+' / 36　·　'+notes.length+' 条笔记</p><p class="tiny">离线文件与不同网站各自保存记录。换设备时可导出 JSON 备份后导入。导入会合并已掌握的单元，并保留本机已有笔记。</p><div class="actions"><button class="btn solid" id="md">导出 Markdown</button><button class="btn" id="backup">备份 JSON</button><button class="btn" id="restore">导入备份</button><input type="file" id="fileinput" accept=".json,application/json" hidden></div><p id="imp" role="status"></p>'+
    (notes.map(x=>'<div class="noteitem"><a href="#'+x.id+'">'+x.id+'　'+safe(x.title)+'</a><p>'+safe(state.notes[x.id])+'</p></div>').join('')||'<p>打开一个单元，在「我的理解」里记下实验结果。</p>'));
    $('#md').onclick=()=>download('Python并发学习笔记.md','# Python 并发与高性能后端\n\n'+units.map(x=>'- ['+(done(x.id)?'x':' ')+'] '+x.id+' '+x.title+(state.notes[x.id]?'\n\n    '+state.notes[x.id].replaceAll('\n','\n    ')+'\n':'')).join('\n'),'text/markdown');
    $('#backup').onclick=()=>download('xunxu-concurrency.json',JSON.stringify({course:key,state},null,2),'application/json');
    $('#restore').onclick=()=>$('#fileinput').click();
    $('#fileinput').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      try{if(file.size>1000000)throw Error();const obj=JSON.parse(await file.text());if(obj.course!==key)throw Error();
        const s=normalize(obj.state);let missing=0;
        for(const [id,v] of Object.entries(s.notes)){if(!state.notes[id])state.notes[id]=v;else if(state.notes[id]!==v)missing++}
        state.done=[...new Set(state.done.concat(s.done))];if(!state.last)state.last=s.last;
        const ok=save();$('#tools').close();route();toast((ok?'进度已合并':'已临时合并，请导出备份')+(missing?'，保留了 '+missing+' 条不同的本机笔记':''));}
      catch{$('#imp').textContent='无法读取，请选择这门课程导出的 JSON 备份。'}
    };
  }
  $('#labs').onclick=()=>labs(current?.lab||1);
  $('#journal').onclick=journal;
  $('#close').onclick=()=>$('#tools').close();
  $('#menu').onclick=()=>drawer($('#curtain').hidden);
  $('#curtain').onclick=()=>drawer(false);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')drawer(false)});
  document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a)return;if($('#tools').open)$('#tools').close();drawer(false);if(a.hash===location.hash){e.preventDefault();if(a.hash==='#catalog')$('#catalog')?.scrollIntoView();else window.scrollTo(0,0)}});
  window.addEventListener('hashchange',route);route();
})();
