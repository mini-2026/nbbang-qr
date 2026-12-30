// N빵 기능 테스트: 이미 보낸 돈 · 계좌 접기 · 계좌 글 붙여 넣기 · 지난 정산
// 사용: node tests/features.js   (playwright 필요, 인터넷 안 씀)
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
const A=process.env.ASSETS||path.join(__dirname,'../android/assets');
let bad=0;const ok=(n,c,x)=>{if(!c)bad++;console.log((c?'✅ ':'❌ ')+n+(c?'':' → '+JSON.stringify(x)))};
(async()=>{const br=await chromium.launch();
const open=async(store={},o={})=>{const c=await br.newContext({viewport:{width:o.w||360,height:740},hasTouch:true,isMobile:true,permissions:['clipboard-read','clipboard-write'],serviceWorkers:'block'});
 await c.route('**/*',r=>{const u=new URL(r.request().url());if(u.host==='api.github.com')return o.tag?r.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:'application/json',body:JSON.stringify({tag_name:o.tag,assets:[]})}):r.abort();
  const f=path.join(A,u.pathname==='/nbbang-qr/app/'?'index.html':path.basename(u.pathname));return u.host==='mini-2026.github.io'&&fs.existsSync(f)?r.fulfill({status:200,contentType:f.endsWith('.js')?'text/javascript':'text/html; charset=utf-8',body:fs.readFileSync(f)}):r.abort()});
 if(o.app)await c.addInitScript(()=>{window.Android={copy(){},share(t){window.__s=t},scanReceipt(){},deleteReceipt(){}}});
 await c.addInitScript(s=>{if(sessionStorage.i)return;sessionStorage.i=1;for(const k in s)localStorage.setItem(k,JSON.stringify(s[k]))},store);
 const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>/Content Security/.test(m.text())&&p.errs.push(m.text()));
 await p.goto('https://mini-2026.github.io/nbbang-qr/app/');await p.waitForTimeout(400);return p};
const T=(p,s)=>p.locator(s).textContent(),W=(p,n=300)=>p.waitForTimeout(n),ls=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
const P=(id,name,acc='')=>({id,name,bank:'신한',acc,kakao:'',toss:''});
const M=(people,pays,x={})=>({'nbbang-multi':{people,pays,round:100,mode:'toss',sid:'7',...x}});
const multi=async p=>{await p.tap('[data-tab=multi]');await W(p)};
const xf=p=>p.evaluate(()=>[...document.querySelectorAll('#mXfers .xfer')].map(c=>c.querySelector('.xfer-head').textContent+' '+c.querySelector('.xfer-amt').textContent));
let p,x;
// 1 이미 보낸 돈
p=await open(M([P(1,'나','110-1'),P(2,'민수'),P(3,'지영')],[{name:'밥',amount:100000,payer:1}]));await multi(p);
ok('처음 2건',(x=await xf(p)).length===2&&x.every(t=>/33,400원/.test(t)),x);
await p.locator('.xfer [data-k]').first().tap();await W(p);x=await xf(p);ok('받은 줄만 빠짐',x.length===1&&/1\/2건/.test(await T(p,'#mXfers')),x);
await p.reload();await multi(p);ok('다시 열어도 유지',(await xf(p)).length===1&&await p.locator('.donelist button').count()===1);
await p.tap('#mAddPay');await p.locator('#mPays .amt').last().fill('30000');await W(p);x=await xf(p);ok('결제가 늘면 차액만',x.some(t=>/10,000원/.test(t))&&x.some(t=>/43,400원/.test(t)),x);
ok('바뀐 안내',/남은 돈만/.test(await T(p,'.donelist')));
await p.tap('#mShare');await W(p);x=await p.evaluate(()=>navigator.clipboard.readText());ok('공유 글에 이미 보낸 돈',/이미 보낸 돈\n· .*33,400원 ✓/.test(x)&&/남은 돈\n/.test(x),x);
while(await p.locator('.xfer [data-k]').count()){await p.locator('.xfer [data-k]').first().tap();await W(p,120)}ok('모두 받음',/모두 받았어요/.test(await T(p,'#mXfers'))&&!/보낼 돈 \d/.test(await T(p,'#mBal')),await T(p,'#mBal'));
await p.locator('.donelist button').first().tap();await W(p);ok('표시 취소',(await xf(p)).length>=1);
await p.tap('#mRestart');await W(p);ok('새로 시작하면 비움',await p.locator('.donelist').count()===0);await p.tap('.undo button');await W(p);ok('되돌리면 표시도',await p.locator('.donelist').count()===1);
p=await open({...M([P(1,'나'),P(2,'민수')],[{name:'밥',amount:20000,payer:1}]),'nbbang-mpaid':['7:민수>나|10000']});await multi(p);ok('예전 표시 옮김',/모두 받았어요/.test(await T(p,'#mXfers')),await T(p,'#mXfers'));
// 무작위: 아무 순서로 표시하고 결제를 바꿔도 남은 돈 합이 맞는지 (독립 계산)
p=await open(M([P(1,'가'),P(2,'나래'),P(3,'다'),P(4,'라'),P(5,'마')],[{name:'a',amount:71234,payer:1},{name:'b',amount:50001,payer:2,ex:[5]}],{round:1}));await multi(p);
let sd=7;const rnd=n=>(sd=(sd*1103515245+12345)&0x7fffffff)%n;let wrong=0;
for(let k=0;k<60;k++){const c=await p.locator('.xfer [data-k]').count();const before=await xf(p);
 if(c&&rnd(3)){const i=rnd(c);await p.evaluate(i=>document.querySelectorAll('.xfer [data-k]')[i].click(),i);await W(p,40);const a=await xf(p);if(JSON.stringify(before.filter((_,q)=>q!==i))!==JSON.stringify(a))wrong++}
 else{await p.locator('#mPays .amt').nth(rnd(2)).fill(String(1000+rnd(90000)));await W(p,40)}
 const r=await p.evaluate(()=>{const s=JSON.parse(localStorage.getItem('nbbang-multi'));const n={};s.people.forEach(q=>n[q.id]=0);s.pays.forEach(y=>{n[y.payer]+=y.amount;const w=s.people.filter(q=>!(y.ex||[]).includes(q.id));w.forEach(q=>n[q.id]-=y.amount/w.length)});(s.done||[]).forEach(d=>{n[d.f]+=d.e;n[d.t]-=d.e});const nm=o=>s.people.find(q=>q.name===o).id;
  document.querySelectorAll('#mXfers .xfer').forEach(c=>{const [f,t]=c.querySelector('.xfer-head').textContent.split(' → '),a=+c.querySelector('.xfer-amt').textContent.replace(/\D/g,'');n[nm(f)]+=a;n[nm(t)]-=a});return Math.max(...Object.values(n).map(Math.abs))});if(r>3)wrong++}
ok('무작위 60번: 남은 돈 정확 · 다른 줄 안 바뀜',!wrong,wrong);
// 2 계좌 접기
p=await open({nbbang:{bank:'신한',acc:'110-123-456789',holder:'홍길동',people:3,round:100},'nbbang-items':[{name:'밥',amount:30000}]});ok('접힘',await p.locator('#acctFull').isHidden()&&/신한 110-123-456789 · 홍길동/.test(await T(p,'#acctMiniT')));console.log('   QR 위치',Math.round((await p.locator('#qr').boundingBox()).y));
await p.tap('#acctOpen');ok('바꾸기로 펴짐',await p.locator('#acc').isVisible());await p.fill('#acc','');ok('비우는 중 안 접힘',await p.locator('#acc').isVisible()&&await p.locator('#acctClose').isHidden());
await p.fill('#acc','1234567890');await p.tap('#acctClose');ok('접기',await p.locator('#acctFull').isHidden());
p=await open();ok('처음엔 펴져 있음',await p.locator('#acc').isVisible());
p=await open(M([P(1,'나'),P(2,'민수')],[{name:'밥',amount:20000,payer:2}]));await multi(p);ok('여럿이 계좌 칸 접힘',await p.locator('#mPeople .more').first().isHidden());
await p.locator('.xfer .btn').tap();await W(p);ok('계좌 넣기 → 그 칸',await p.evaluate(()=>/^mp-acc-/.test(document.activeElement.id)&&document.activeElement.closest('.pcard').querySelector('input').value==='민수'));
await p.keyboard.insertText('카뱅 3333-01-1234567 김민수');await W(p);ok('붙이면 QR',await p.locator('.xfer .qr svg').count()===1&&(await ls(p,'nbbang-multi')).people[1].bank==='카카오뱅크');
// 3 계좌 글
p=await open();for(const [v,b,a,h] of [['카카오뱅크 3333-01-1234567 홍길동','카카오뱅크','3333-01-1234567','홍길동'],['홍길동 국민은행 123456-78-901234 30,000원','KB국민','123456-78-901234','홍길동'],['우리 110 123 456789','우리','110-123-456789',''],['토스뱅크 1000-1234-5678 (예금주 김하나)','토스뱅크','1000-1234-5678','김하나'],['농협 302-1234-5678-91 이영희님 010-1234-5678','NH농협','302-1234-5678-91','이영희'],['1002-123-456789 우리은행','우리','1002-123-456789',''],['새마을금고 1234-56-7890123','새마을','1234-56-7890123','']]){
 await p.selectOption('#bank','제주');await p.fill('#holder','');await p.fill('#acc',v);const g=[await p.inputValue('#bank'),await p.inputValue('#acc'),await p.inputValue('#holder')];ok(v,g.join()===[b,a,h].join(),g)}
await p.selectOption('#bank','제주');await p.fill('#acc','우리 정산 계좌 3333-01-1234567');ok('흔한 말은 은행으로 안 봄',await p.inputValue('#bank')==='제주'&&/은행이 맞는지/.test(await T(p,'#toast')));
await p.fill('#acc','110-12가');ok('글자만 섞이면 숫자만',await p.inputValue('#acc')==='110-12');
// 4 지난 정산
p=await open({nbbang:{bank:'신한',acc:'110-123-456789',people:3,round:10},'nbbang-items':[{name:'<img src=x onerror=alert(1)>',amount:30000},{name:'차',amount:3000}]});ok('처음엔 안 보임',await p.locator('#histBox').isHidden());
await p.locator('#paidChips button').first().tap();await p.tap('#restart');await W(p);ok('새로 시작하면 남음',/33,000원/.test(await T(p,'#histBox'))&&await p.locator('#histBox img').count()===0);
await p.fill('#items .amt','5000');await p.tap('#copy');await W(p);await p.tap('#copy');await W(p);ok('공유 두 번에 한 건',(await ls(p,'nbbang-history')).length===2);
await p.locator('.hist summary').last().tap();await p.locator('.hist details').last().locator('.btn').first().tap();await W(p);ok('다시 열기',await T(p,'#sum')==='33,000원'&&await p.inputValue('#people')==='3'&&/1\/2/.test(await T(p,'#paidCount')),[await T(p,'#sum'),await T(p,'#paidCount')]);
ok('하던 것도 남음',(await ls(p,'nbbang-history')).some(h=>h.total===5000));
await p.locator('.hist summary').first().tap();await p.locator('.hist details').first().locator('.btn').last().tap();await W(p);ok('지우기',(await ls(p,'nbbang-history')).length===1);await p.tap('.undo button');ok('지우기 되돌리기',(await ls(p,'nbbang-history')).length===2);
p=await open(M([P(1,'나'),P(2,'민수'),P(3,'지영')],[{name:'밥',amount:90000,payer:2,ex:[3]}]));await multi(p);await p.locator('.xfer [data-k]').first().tap();await W(p);const b0=await T(p,'#mBal');await p.tap('#mRestart');await W(p);await p.reload();await W(p);await p.locator('.hist summary').tap();await p.locator('.hist .btn').first().tap();await W(p);ok('여럿이 다시 열기',await T(p,'#mBal')===b0&&await p.locator('.donelist button').count()===1,await T(p,'#mBal'));
p=await open({'nbbang-history':[1,null,{k:'multi',id:'1',t:'x',d:{people:'z'},text:5},{k:'basic',id:'2',t:1,total:5,d:{items:[]}}]});await p.locator('.hist summary').first().tap();await p.locator('.hist .btn').first().tap();await W(p);ok('망가진 기록에도 안 죽음',!p.errs.length&&/열 수 없어요/.test(await T(p,'#toast')),p.errs);
p=await open();await p.tap('#demoBtn');await W(p);await p.tap('#restart');await W(p);ok('예시는 안 남음',await ls(p,'nbbang-history')===null);
for(const w of [320,360,430])for(const fs of [0,2]){p=await open({...M([P(1,'나','3333-01-1234567'),P(2,'김수한무거북이두루미')],[{name:'음식점',amount:3568000,payer:1}]),'nbbang-fs':fs,nbbang:{bank:'카카오뱅크',acc:'3333-01-1234567',holder:'김수한무거북이',people:2},'nbbang-items':[{name:'아주 긴 가게 이름 강남역점',amount:9568000}]},{w});await p.tap('#copy');await p.locator('.hist summary').tap();const c=()=>p.evaluate(()=>innerWidth);const a=await c();await multi(p);await p.locator('.xfer [data-k]').tap();await W(p,100);ok(`${w}px 글자${fs} 넘침 없음`,a===w&&await c()===w&&!p.errs.length,[a,p.errs]);await p.context().close()}
await br.close();console.log(bad?`실패 ${bad}`:'모두 통과');process.exit(bad?1:0)})().catch(e=>{console.log('❌ 멈춤',e.message.slice(0,300));process.exit(1)});
