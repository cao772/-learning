/* Client-side pooling. Nine persistent, single-request connections.
   The frame clock advances by events, not elapsed milliseconds. */
(function () {
  'use strict';
  const workers = ['A', 'B', 'C'];
  const names = ['B3','A3','B2','A2','B1','A1','C3','C2','C1'];
  function trace(fifo) {
    const frames = [], idle = [], counts = [0,0,0];
    const busy = new Map(names.map((id,i)=>[id,i+1]));
    let peaks = 0;
    function frame(label, direction, ids, note) {
      frames.push({label,direction,ids,idle:idle.slice(),busy:new Map(busy),counts:counts.slice(),peaks,note});
    }
    function release(ids) {
      ids.forEach(id=>{busy.delete(id);idle.push(id);});
    }
    frame('首轮突发','out',names,'首批 9 个请求占满所有连接。C 处理得慢，3 个请求同时落到 C 就会过载。');
    for(let i=0;i<6;i+=2) {
      const ids = names.slice(i,i+2);
      release(ids);
      frame('首轮突发','back',ids,i===4?'A、B 已清空任务。C 仍在处理 3 个请求，注意它的连接会排在哪里。':'较快的 A、B 先归还连接。连接按归还顺序从左向右排。');
    }
    names.slice(6).forEach((id,i)=>{
      release([id]);
      frame('首轮突发','back',[id],i===2?
        (fifo?'C 的连接最后归还。FIFO 先取左端空闲最久的连接。':'C 的连接最后归还。LIFO 先取右端刚归还的连接。'):
        'C 的连接陆续归还，排在右侧。下一批请求即将到达。');
    });
    for (let batch=1;batch<=6;batch++) {
      const ids=[];
      for(let j=1;j<=3;j++) {
        const id=fifo?idle.shift():idle.pop();
        busy.set(id,9+3*(batch-1)+j);
        counts[workers.indexOf(id[0])]++;
        ids.push(id);
      }
      const hot = ids.every(id=>id[0]==='C');
      if (hot) peaks++;
      const label='复用 '+batch+'/6';
      frame(label,'out',ids,fifo?
        (hot?'轮到 C 的三条连接。FIFO 也会遇到忙时，但接下来会继续轮转。':'这批从左侧取出空闲最久的连接。留意归还后它们会排到队尾。'):
        '右端三条连接都通向 C。新的请求再次集中到慢进程，A 和 B 仍然空闲。');
      // Equal round boundaries. No later batch arrives before all three finish.
      const returned=ids.slice().sort((a,b)=>names.indexOf(a)-names.indexOf(b));
      release(returned);
      frame(batch===6?'结果':label,'back',returned,batch===6?
        (fifo?'18 个后续请求均分到三个进程。换到 LIFO，比较 C 收到的总数。':
        '18 个后续请求都去了 C。切换到 FIFO，同一批请求会如何分布？'):
        (fifo?'归还的连接排到最右边。下一批从另一端取，避免反复命中同一组。':'C 刚归还的连接又在最右侧。下一批仍会优先取它们。'));
    }
    return frames;
  }
  const css = `
.pool-demo{font:400 14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;letter-spacing:normal;color:#16191e;background:#fff;--ink:#16191e;--blue:#224b87;--pale:#d6e5ff;--pad:clamp(10px,2.4%,22px);border:1px solid #dadde1;border-radius:16px;overflow:hidden;container-type:inline-size;font-variant-numeric:tabular-nums}
.pool-demo *{box-sizing:border-box}
.pool-demo .pd-main{padding:var(--pad)}
.pool-demo .pd-top,.pool-demo .pd-pair,.pool-demo .pd-controls,.pool-demo .pd-k{display:flex;align-items:center;justify-content:space-between;gap:8px}
.pool-demo .pd-top{flex-wrap:wrap}
.pool-demo .pd-h{font-size:19px;font-weight:650}
.pool-demo .pd-toggle{display:flex;gap:4px;flex-wrap:wrap}
.pool-demo button{font-family:inherit;font-size:13px;line-height:1.3;font-weight:500;text-align:center;display:inline-flex;justify-content:center;align-items:center;min-height:36px;min-width:38px;white-space:nowrap;padding:7px 12px;border-radius:20px;border:1px solid #cfd4dd;background:#fff;color:var(--ink);cursor:pointer;margin:0;box-shadow:none;letter-spacing:normal;transition:background .14s}
.pool-demo button[aria-pressed=true],.pool-demo button[data-act=run]{background:var(--ink);color:white;border-color:var(--ink)}
.pool-demo button:disabled{opacity:.4;cursor:default}
.pool-demo button:not(:disabled):hover{border-color:var(--blue);box-shadow:0 0 0 1px var(--blue)}
.pool-demo button:focus-visible,.pool-demo input:focus-visible{outline:2px solid var(--blue);outline-offset:2px}
.pool-demo .pd-info{font-size:13px;line-height:1.6;margin:8px 0 14px;color:#404750}
.pool-demo .pd-pair{font-weight:600;font-size:12px}
.pool-demo .pd-active{color:var(--blue)}
.pool-demo .pd-rail{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:clamp(3px,0.6cqw,8px);margin:7px 0 12px}
.pool-demo .pd-chip,.pool-demo .pd-slot,.pool-demo .pd-q{display:flex;align-items:center;justify-content:center;border:1.3px dashed #989fa9;border-radius:40px;font:600 14px/1 ui-monospace,Menlo,monospace;height:34px;white-space:nowrap;transition:background .3s,border-color .3s}
.pool-demo .pd-chip:not(:empty),.pool-demo .pd-slot:not(:empty),.pool-demo .pd-q.pd-used{border-style:solid;border-color:var(--ink)}
.pool-demo .pd-chip.pd-new{background:#f0f6ff;border-color:var(--blue);color:#0d3977}
.pool-demo .pd-event{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font:600 13px/1.6 ui-monospace,Menlo,monospace;min-height:24px;margin-bottom:8px}
.pool-demo .pd-tracks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(5px,1.1cqw,14px);border-top:1px solid #e1e3e6}
.pool-demo .pd-wire{display:flex;align-items:stretch;justify-content:center;gap:26px;height:clamp(49px,8cqw,86px)}
.pool-demo .pd-way{display:block;position:relative;width:1px;background:#1f2329}
.pool-demo .pd-way:before{content:"";position:absolute;left:-4px;width:8px;height:8px;border-right:1.4px solid currentColor;border-bottom:1.4px solid currentColor}
.pool-demo .pd-out:before{bottom:1px;transform:rotate(45deg)}
.pool-demo .pd-back:before{top:1px;transform:rotate(225deg)}
.pool-demo .pd-way.pd-lit{background:var(--blue);color:var(--blue);box-shadow:1px 0 var(--blue)}
.pool-demo .pd-ball{position:absolute;top:0;left:-4px;width:9px;height:9px;background:#4275c4;border-radius:50%;transform:translateY(-50%);opacity:0;animation:pd-pulse .65s ease-in-out both}
.pool-demo .pd-back .pd-ball{animation-direction:reverse}
@keyframes pd-pulse{0%{top:0;opacity:0}16%,84%{opacity:1}100%{top:100%;opacity:0}}
.pool-demo .pd-box{text-align:center;border:1.3px solid var(--ink);border-radius:10px;padding:11px;display:grid;gap:5px}
.pool-demo .pd-server{font-size:13px;font-weight:600;display:flex;align-items:center;justify-content:center;gap:7px;flex-wrap:wrap}
.pool-demo .pd-server b{font:600 21px/1.15 ui-monospace,Menlo,monospace}
.pool-demo .pd-status{font-size:13px;line-height:1.8;border-radius:4px;color:#3d4757;background:#f3f5f8;white-space:nowrap;transition:background .3s}
.pool-demo .pd-hot .pd-status{background:#99b8eb;color:#0e284e;font-weight:650}
.pool-demo .pd-hot{border-color:#214f96}
.pool-demo .pd-slot{height:23px;border-radius:4px;font:500 12px/1.2 ui-monospace,"PingFang SC",monospace}
.pool-demo .pd-slot:not(:empty){background:var(--pale);color:#102e58;border-color:#456495}
.pool-demo .pd-slot.pd-fresh{background:#a8c3ef}
.pool-demo .pd-count{font-size:12px;color:#36445a;margin-top:2px}
.pool-demo .pd-k{margin:14px 0 7px;font-size:13px;font-weight:550}
.pool-demo .pd-queue{display:grid;grid-template-columns:repeat(18,minmax(0,1fr));gap:4px}
.pool-demo .pd-q{border-radius:3px;height:18px}
.pool-demo .pd-q.pd-used{background:#d4e3fa;border-color:#738db8}
.pool-demo .pd-copy{display:flex;align-items:baseline;gap:12px;margin-top:14px;font-size:14px;min-height:3em}
.pool-demo .pd-model{margin:8px 0 0;color:#596578;font-size:12px;line-height:1.6}
.pool-demo .pd-stage{color:var(--blue);font-size:13px;line-height:1.45;font-weight:600;white-space:nowrap}
.pool-demo .pd-controls{border-top:1px solid #e2e4e8;padding:12px var(--pad);flex-wrap:wrap}
.pool-demo .pd-buttons,.pool-demo .pd-scrub{display:flex;gap:6px;align-items:center}
.pool-demo .pd-scrub{flex:1 1 145px;gap:10px;min-width:0}
.pool-demo .pd-scrub input{width:auto;min-width:0;flex:1;margin:0;display:block;accent-color:var(--blue);cursor:pointer;min-height:28px}
.pool-demo .pd-idx{font:500 12px/1 ui-monospace,Menlo,monospace;white-space:nowrap}
@container (max-width:535px){
.pool-demo .pd-h{font-size:17px}
.pool-demo .pd-box{padding:8px 4px;gap:4px;border-radius:7px}
.pool-demo .pd-server{gap:2px;font-size:12px}
.pool-demo .pd-server b{font-size:16px}
.pool-demo .pd-chip{height:28px;font-size:12px}
.pool-demo .pd-status,.pool-demo .pd-count,.pool-demo .pd-slot,.pool-demo .pd-pair{font-size:11px}
.pool-demo .pd-copy{gap:7px;font-size:13px;min-height:4.5em;margin-top:10px}
.pool-demo .pd-event,.pool-demo .pd-info,.pool-demo .pd-k{font-size:12px}
.pool-demo .pd-scrub{flex-basis:100%;order:-1}
.pool-demo .pd-buttons{width:100%;justify-content:space-between}
.pool-demo .pd-queue{grid-template-columns:repeat(9,minmax(0,1fr))}
.pool-demo .pd-q{height:12px}
.pool-demo button{min-height:39px;padding:7px 10px}
}
@media(prefers-reduced-motion:reduce){.pool-demo *{animation:none!important;transition:none!important}}
`;
  window.mountPool = function(root) {
    const seq=[trace(false),trace(true)], end=seq[0].length-1;
    let mode=0, step=3, timer=null, gone=false;
    const group=document.createElement('div');
    group.className='pool-demo';
    group.setAttribute('role','group');
    group.setAttribute('aria-label','客户端连接池动态模拟');
    const repeat=(n,html)=>html.repeat(n);
    group.innerHTML=`<style>${css}</style>
    <div class="pd-main">
      <div class="pd-top"><div class="pd-h">客户端连接池</div><div class="pd-toggle" role="group" aria-label="连接复用顺序">
        <button type="button" data-act="lifo">后进先出 LIFO</button><button type="button" data-act="fifo">先进先出 FIFO</button>
      </div></div>
      <div class="pd-info">B3 代表通往进程 B 的第 3 条连接。每个进程各有 3 条连接，池中只显示空闲连接。</div>
      <div class="pd-pair"><span class="pd-first"></span><span class="pd-last"></span></div>
      <div class="pd-rail">${repeat(9,'<span class="pd-chip"></span>')}</div>
      <div class="pd-event"></div>
      <div class="pd-tracks">${workers.map(w=>`<div class="pd-worker">
        <div class="pd-wire" aria-hidden="true"><i class="pd-way pd-out"></i><i class="pd-way pd-back"></i></div>
        <div class="pd-box"><div class="pd-server">服务进程 <b>${w}</b></div><div class="pd-status"></div>
        ${repeat(3,'<div class="pd-slot"></div>')}<div class="pd-count"></div></div>
      </div>`).join('')}</div>
      <div class="pd-k"><span class="pd-remaining"></span><span class="pd-peaks"></span></div>
      <div class="pd-queue" aria-hidden="true">${repeat(18,'<span class="pd-q"></span>')}</div>
      <div class="pd-copy" aria-live="polite" aria-atomic="true"><span class="pd-stage"></span><span class="pd-note"></span></div>
      <div class="pd-model">教学假设 · 首轮后分 6 批发送，每批 3 个请求，上批结束才发下批。C 同时处理 3 个就算过载。实际分配还会随到达和返回时序变化。</div>
    </div>
    <div class="pd-controls">
      <div class="pd-buttons"><button type="button" data-act="run">播放</button><button type="button" data-act="prev">上一步</button><button type="button" data-act="next">下一步</button><button type="button" data-act="reset">重播</button></div>
      <label class="pd-scrub"><input type="range" min="0" max="${end}" step="1" aria-label="连接池演示进度"><span class="pd-idx"></span></label>
    </div>`;
    root.replaceChildren(group);
    const $=s=>group.querySelector(s), all=s=>Array.from(group.querySelectorAll(s));
    const btn=k=>$('[data-act="'+k+'"]'), seek=$('input');
    const chips=all('.pd-chip'), items=all('.pd-q'), lanes=all('.pd-worker');
    function stop() {
      if(timer!==null) clearInterval(timer);
      timer=null;
      btn('run').textContent=step===end?'再看':'播放';
    }
    function draw(motion=true) {
      const frame=seq[mode][step], {idle,busy,ids,counts,direction}=frame;
      const assigned=counts.reduce((sum,n)=>sum+n,0);
      const back=direction==='back';
      const before=new Map(chips.filter(c=>c.textContent).map(c=>[c.textContent,c.getBoundingClientRect().left]));
      btn('lifo').setAttribute('aria-pressed',String(!mode));
      btn('fifo').setAttribute('aria-pressed',String(!!mode));
      $('.pd-first').textContent=mode?'最早归还 · 从这里取':'最早归还';
      $('.pd-last').textContent=mode?'最近归还':'从这里取 · 最近归还';
      $('.pd-first').classList.toggle('pd-active',!!mode);
      $('.pd-last').classList.toggle('pd-active',!mode);
      chips.forEach((chip,i)=>{
        const id=idle[i];
        chip.textContent=id||'';
        chip.classList.toggle('pd-new',back&&ids.includes(id));
        if(chip.getAnimations) chip.getAnimations().forEach(a=>{if(a.id==='pd-shift')a.cancel();});
        if(id&&motion&&chip.animate&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
          const dx=before.has(id)?before.get(id)-chip.getBoundingClientRect().left:0;
          if(Math.abs(dx)>1)chip.animate([{transform:'translateX('+dx+'px)'},{transform:'translateX(0)'}],{id:'pd-shift',duration:400,easing:'ease-out'});
          else if(!before.has(id))chip.animate([{transform:'translateY(9px)',opacity:.15},{transform:'translateY(0)',opacity:1}],{id:'pd-shift',duration:390,easing:'ease-out'});
        }
      });
      $('.pd-event').textContent=step===0?'首批 9 个请求已发出':(back?'归还  ':'取用  ')+ids.join('  ·  ');
      lanes.forEach((lane,i)=>{
        const w=workers[i], incoming=ids.filter(id=>id[0]===w);
        const load=Array.from(busy.keys()).filter(id=>id[0]===w).length;
        const hot=w==='C'&&load===3;
        lane.querySelector('.pd-box').classList.toggle('pd-hot',hot);
        lane.querySelector('.pd-status').textContent=(hot?'过载':load?'处理中':'空闲')+'  '+load+'/3';
        lane.querySelector('.pd-count').textContent='后续分配 '+counts[i]+' 次';
        lane.querySelectorAll('.pd-slot').forEach((slot,j)=>{
          const id=w+(j+1);
          slot.textContent=busy.has(id)?id+' · R'+String(busy.get(id)).padStart(2,'0'):'';
          slot.classList.toggle('pd-fresh',!back&&ids.includes(id));
        });
        lane.querySelectorAll('.pd-way').forEach(way=>{
          const lit=incoming.length>0&&way.classList.contains('pd-'+direction);
          way.classList.toggle('pd-lit',lit);
          way.replaceChildren();
          if(lit&&motion)incoming.forEach((_,j)=>{
            const ball=document.createElement('span');
            ball.className='pd-ball';
            ball.style.animationDelay=(j*.12)+'s';
            way.appendChild(ball);
          });
        });
      });
      $('.pd-remaining').textContent='后续待发 '+(18-assigned)+' / 18';
      $('.pd-peaks').textContent='C 后续过载 '+frame.peaks+' 批';
      items.forEach((item,i)=>item.classList.toggle('pd-used',i>=assigned));
      $('.pd-stage').textContent=frame.label;
      $('.pd-note').textContent=frame.note;
      seek.value=step;
      seek.setAttribute('aria-valuetext','第 '+(step+1)+' 步，共 '+(end+1)+' 步，'+frame.label);
      $('.pd-idx').textContent=String(step+1).padStart(2,'0')+' / '+(end+1);
      btn('prev').disabled=step===0;
      btn('next').disabled=step===end;
      if(step===end||timer===null)stop();
    }
    function play(fromStart) {
      stop();
      if(fromStart||step===end){step=0;draw();}
      btn('run').textContent='暂停';
      timer=setInterval(()=>{
        if(gone||!group.isConnected){stop();return;}
        step++;draw();
      },1650);
    }
    function hit(e) {
      const b=e.target.closest('[data-act]');
      if(!b||b.disabled)return;
      const act=b.dataset.act;
      if(act==='run'){timer===null?play(false):stop();return;}
      stop();
      if(act==='reset'){play(true);return;}
      if(act==='lifo'||act==='fifo') mode=Number(act==='fifo');
      if(act==='prev')step--;
      if(act==='next')step++;
      draw();
    }
    function scrub(){stop();step=Number(seek.value);draw(false);}
    group.addEventListener('click',hit);
    seek.addEventListener('input',scrub);
    draw(false);
    return function(){gone=true;stop();group.removeEventListener('click',hit);seek.removeEventListener('input',scrub);group.remove();};
  };
})();
