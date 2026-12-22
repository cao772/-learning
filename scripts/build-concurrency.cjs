// Build one self-contained course, with no remote runtime or package dependencies.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm'), assert=require('node:assert/strict');
const base=path.join(__dirname,'..','src','concurrency');
const read=name=>fs.readFileSync(path.join(base,name),'utf8');
const units=['core','advanced'].flatMap(n=>JSON.parse(read(n+'.json')));
assert.equal(units.length,36);
units.forEach((u,i)=>{
  assert.equal(u.id,Math.floor(i/6)+1+'.'+(i%6+1));
  for(const k of ['title','q','body','try','check','answer'])assert(u[k]?.trim(),u.id+' '+k);
  assert(Number.isInteger(u.lab)&&u.lab>=0&&u.lab<=7);
});
const modules=['pool','tail','timeline'].map(k=>read(k+'.js')).join('\n');
const logic=read('course.js');
for(const s of [modules,logic]){new vm.Script(s);assert(!/<\/script/i.test(s))}
const html=read('page.html').replace('/*STYLE*/',()=>read('page.css')).replace('__LESSONS__',()=>JSON.stringify(units).replaceAll('<','\\u003c')).replace('__PYTHON__',()=>Buffer.from(read('asyncio_lab.py')).toString('base64')).replace('/*MODULES*/',()=>modules).replace('/*LOGIC*/',()=>logic);
assert(!/<script [^>]*src=/i.test(html));
fs.writeFileSync(path.join(__dirname,'..','python-concurrency.html'),html);
console.log('Built 36 units and 7 offline Python labs');
