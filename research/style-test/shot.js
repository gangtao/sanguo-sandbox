const {chromium}=require('/opt/node-tools/node_modules/playwright');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']});
const jobs=process.argv.slice(2);
for(const j of jobs){const [s,v]=j.split(':');const p=await b.newPage({viewport:{width:1280,height:720}});const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
await p.goto(`http://127.0.0.1:8765/index.html?s=${s}&v=${v}`);await p.waitForFunction('window.__frames>3',{timeout:240000}).catch(e=>errs.push('TIMEOUT'));
await p.screenshot({path:`out/${s}-${v}.jpg`,type:'jpeg',quality:90});console.log(j,errs.slice(0,3).join(' | ')||'ok',await p.evaluate(()=>JSON.stringify(window.__info)));await p.close();}
await b.close();})();
