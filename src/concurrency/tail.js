(function () {
  'use strict';
  const css = `
.tail-demo{--td-blue:#214b82;--td-ink:#16191e;--td-line:#dededa;--td-soft:#d4e4fb;--td-pad:clamp(11px,2.6%,22px);container-type:inline-size;color:var(--td-ink);background:#fff;border:1px solid var(--td-line);border-radius:14px;overflow:hidden;font:400 14px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;letter-spacing:normal}
.tail-demo *{box-sizing:border-box}
.tail-demo .td-main{padding:var(--td-pad)}
.tail-demo .td-line,.tail-demo .td-footer,.tail-demo .td-ctl,.tail-demo .td-presets,.tail-demo .td-leg{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.tail-demo .td-line,.tail-demo .td-footer{justify-content:space-between}
.tail-demo .td-title{font-size:19px;font-weight:650}
.tail-demo .td-presets{gap:5px}
.tail-demo button{font:inherit;font-weight:500;font-size:13px;line-height:1.3;color:var(--td-ink);text-align:center;min-width:44px;min-height:36px;border-radius:20px;border:1px solid #cfd4dd;background:#fff;box-shadow:none;margin:0;padding:7px 12px;cursor:pointer;letter-spacing:normal;white-space:nowrap}
.tail-demo button[aria-pressed=true],.tail-demo button[data-act=run]{background:var(--td-blue);color:#fff;border-color:var(--td-blue)}
.tail-demo button:hover{border-color:var(--td-blue);box-shadow:0 0 0 1px var(--td-blue)}
.tail-demo button:focus-visible,.tail-demo input:focus-visible{outline:2px solid var(--td-blue);outline-offset:2px}
.tail-demo .td-copy{font-size:13px;color:#404750;line-height:1.65;margin:9px 0 13px}
.tail-demo .td-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-block:1px solid var(--td-line);padding-block:12px}
.tail-demo .td-stat{padding-left:clamp(10px,3cqw,24px);border-left:1px solid var(--td-line);color:#414b59;font-size:13px}
.tail-demo .td-stat:first-child{border-left:0;padding-left:0}
.tail-demo .td-num{font-size:clamp(20px,4cqw,28px);line-height:1.35;color:var(--td-ink);font-weight:600;white-space:nowrap}
.tail-demo .td-num span{font-size:13px;font-weight:500}
.tail-demo .td-stat:last-child .td-num,.tail-demo .td-who{color:var(--td-blue)}
.tail-demo .td-meta{font-weight:550;font-size:13px;margin:15px 0 0}
.tail-demo .td-leg{color:#404750;font-size:12px;font-weight:450;gap:12px}
.tail-demo .td-leg span{display:flex;align-items:center;gap:5px}
.tail-demo .td-leg span:before{content:"";display:inline-block;width:12px;height:10px;border-radius:2px;background:var(--td-soft);border:1px solid #7f9dc2}
.tail-demo .td-leg span+span:before{background:var(--td-blue);border-color:var(--td-blue)}
.tail-demo .td-chart{position:relative;margin:39px 9px 32px;display:grid;grid-template-columns:repeat(21,minmax(0,1fr));height:clamp(98px,16cqw,128px);background:linear-gradient(to bottom,#eef1f5 1px,transparent 1px) 0 0/100% 50%;border-bottom:1px solid #c9d0da}
.tail-demo .td-cell{position:relative;display:flex;justify-content:center;align-items:flex-end}
.tail-demo .td-bar{width:74%;height:4%;background:var(--td-soft);border:1px solid #7f9dc2;border-radius:3px 3px 0 0;transition:height .32s ease,background .32s ease}
.tail-demo .td-slow .td-bar{height:100%;background:var(--td-blue);border-color:var(--td-blue)}
.tail-demo .td-rank{position:absolute;top:calc(100% + 6px);font-size:12px;color:#4a5360;line-height:1.3}
.tail-demo .td-anchor{outline:1.5px dashed var(--td-ink);outline-offset:1px;background:rgba(33,75,130,.055)}
.tail-demo .td-anchor .td-rank{font-weight:700;color:var(--td-ink)}
.tail-demo .td-who{position:absolute;top:-30px;left:50%;transform:translateX(-50%);white-space:nowrap;font-size:13px;font-weight:650}
.tail-demo .td-note{font-size:14px;line-height:1.6;min-height:3.2em;padding:7px 0 0}
.tail-demo .td-footer{border-top:1px solid var(--td-line);padding:12px var(--td-pad);gap:16px}
.tail-demo .td-ctl{flex:1 1 210px;min-width:0;font-size:13px;gap:11px}
.tail-demo .td-ctl input{accent-color:var(--td-blue);cursor:pointer;display:block;flex:1;min-width:65px;width:auto;min-height:28px;padding:0;margin:0}
.tail-demo .td-count{font-weight:600;min-width:34px;text-align:right}
@container (max-width:520px){
.tail-demo .td-title{font-size:17px}
.tail-demo .td-copy,.tail-demo .td-stat,.tail-demo .td-meta{font-size:12px}
.tail-demo .td-leg{gap:8px}
.tail-demo .td-num span{font-size:11px}
.tail-demo .td-note{font-size:13px;min-height:4.8em}
.tail-demo .td-ctl{flex-basis:100%}
.tail-demo .td-footer{gap:8px}
.tail-demo .td-footer .td-presets{width:100%}
.tail-demo .td-footer button{flex:1}
.tail-demo button{min-height:38px;padding:7px 10px}
}
@container (max-width:340px){
.tail-demo .td-num{font-size:17px}
.tail-demo .td-stat{padding-left:6px}
.tail-demo .td-title{width:100%}
.tail-demo .td-main .td-presets{width:100%}
.tail-demo .td-main button{flex:1}
}
@media(prefers-reduced-motion:reduce){.tail-demo *{transition:none!important}}
`;
  window.mountTail = function (root) {
    const group = document.createElement('div');
    group.className = 'tail-demo';
    group.setAttribute('role','group');
    group.setAttribute('aria-label','P99 最近秩实验');
    const cells = Array.from({length:21}, (_,i)=>{
      const rank = 980 + i;
      return '<div class="td-cell'+(rank===990?' td-anchor':'')+'"><span class="td-bar"></span>'+
        (rank%5===0?'<span class="td-rank">'+rank+'</span>':'')+'</div>';
    }).join('');
    group.innerHTML = `<style>${css}</style>
      <div class="td-main">
        <div class="td-line">
          <div class="td-title">P99 的临界点</div>
          <div class="td-presets" role="group" aria-label="比较慢请求次数">
            <button type="button" data-n="9">慢 9 次</button><button type="button" data-n="10">慢 10 次</button><button type="button" data-n="11">慢 11 次</button>
          </div>
        </div>
        <div class="td-copy">把 1000 次请求按耗时从短到长排列。最近秩法将 1000 × 99% 向上取整，取第 990 位。</div>
        <div class="td-stats">
          <div class="td-stat">快请求<div class="td-num"><b class="td-fast"></b> <span>次</span></div></div>
          <div class="td-stat">平均耗时<div class="td-num"><b class="td-avg"></b> <span>ms</span></div></div>
          <div class="td-stat">P99 耗时<div class="td-num"><b class="td-p99"></b> <span>ms</span></div></div>
        </div>
        <div class="td-line td-meta"><span>末尾 21 个排名</span>
          <div class="td-leg"><span>快 20 ms</span><span>慢 500 ms</span></div>
        </div>
        <div class="td-chart" role="img"><div class="td-who">P99 · 第 990 位</div>${cells}</div>
        <div class="td-note" aria-live="polite" aria-atomic="true"></div>
      </div>
      <div class="td-footer">
        <label class="td-ctl">慢请求数<input type="range" min="0" max="20" step="1" value="9" aria-label="慢请求次数"><span class="td-count"></span></label>
        <div class="td-presets"><button type="button" data-act="run">播放</button><button type="button" data-act="reset">重置</button></div>
      </div>`;
    root.replaceChildren(group);
    const $=s=>group.querySelector(s);
    const bars=group.querySelectorAll('.td-cell'), presets=group.querySelectorAll('[data-n]');
    const run=$('[data-act="run"]'), slider=$('input');
    let slow=9, timer=null, paused=false;
    function draw() {
      const fast=1000-slow, p99=fast>=990?20:500, mean=((fast*20+slow*500)/1000).toFixed(2);
      slider.value=String(slow);
      slider.setAttribute('aria-valuetext',slow+' 次慢请求');
      $('.td-count').textContent=slow+' 次';
      $('.td-fast').textContent=fast;
      $('.td-avg').textContent=mean;
      $('.td-p99').textContent=p99;
      bars.forEach((bar,i)=>bar.classList.toggle('td-slow',980+i>fast));
      presets.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.n)===slow)));
      $('.td-chart').setAttribute('aria-label','第 980 至 1000 位中，'+(21-slow)+' 个快请求、'+slow+' 个慢请求，第 990 位耗时 '+p99+' 毫秒。');
      const reason = slow===10?'第 990 位恰好是最后一个快请求。再多一次慢请求，P99 会怎样？':
        slow===11?'第 990 位成了首个慢请求。相比慢 9 次时，均值只涨了 0.96 ms，P99 却从 20 升到 500 ms。':
        slow<10?'前 '+fast+' 位都是快请求，第 990 位仍在快请求中，P99 为 20 ms。':
        '快请求只到第 '+fast+' 位，第 990 位落在慢请求中，P99 为 500 ms。';
      $('.td-note').textContent=reason;
      run.textContent=timer!==null?'暂停':paused?'继续':slow===11?'重播':'播放';
      run.setAttribute('aria-label',run.textContent+' 9、10、11 次慢请求对比');
    }
    function stop(){
      if(timer!==null) clearInterval(timer);
      timer=null;
      paused=false;
    }
    function select(n){
      stop(); slow=n; draw();
    }
    function toggle(){
      if(timer!==null){stop(); paused=true; draw(); return;}
      if(!paused) slow=9;
      paused=false;
      timer=setInterval(()=>{
        if(!group.isConnected){stop();return;}
        slow++;
        if(slow>=11) stop();
        draw();
      },2250);
      draw();
    }
    function click(event){
      const b=event.target.closest('button');
      if(!b)return;
      if(b===run)toggle();
      else select(b.hasAttribute('data-n')?Number(b.dataset.n):9);
    }
    function scrub(){select(slider.valueAsNumber);}
    slider.addEventListener('input',scrub);
    group.addEventListener('click',click);
    draw();
    return function(){
      stop();slider.removeEventListener('input',scrub);group.removeEventListener('click',click);group.remove();
    };
  };
})();
