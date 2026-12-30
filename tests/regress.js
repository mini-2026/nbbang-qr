// N빵 회귀 테스트: 테스터 회의(2026-12-30)에서 나온 문제가 다시 생기지 않는지 화면에서 확인
// 사용: node tests/regress.js   (playwright 필요, 인터넷 안 씀)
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
const T=(p,s)=>p.locator(s).textContent(),W=(p,n=350)=>p.waitForTimeout(n),ls=(p,k)=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),k);
const P=(id,name,acc='')=>({id,name,bank:'신한',acc,kakao:'',toss:''});
const M=(people,pays,x={})=>({'nbbang-tab':undefined,'nbbang-multi':{people,pays,round:1,mode:'toss',sid:'7',...x}});
const multi=async p=>{await p.tap('[data-tab=multi]');await W(p)};
let p;
// 1 내 계좌가 남에게
for(const [nm,want] of [['민수',''],['나','333-22-1'],['','333-22-1']]){p=await open({nbbang:{bank:'카카오뱅크',acc:'333-22-1'},...M([P(1,nm),P(2,'지영')],[{name:'밥',amount:30000,payer:1}])});await multi(p);const v=await p.locator('#mPeople input.num').first().inputValue();ok(`첫 사람 '${nm}' 계좌 = '${want}'`,v===want,v)}
// 2 모임 불러오기
const G=[{name:'g',people:[P(0,'가'),P(0,'나래'),P(0,'다')]}];
p=await open({...M([P(1,'가'),P(2,'나래','110-1'),P(3,'다')],[{name:'밥',amount:60000,payer:2,ex:[3]}]),'nbbang-groups':G});await multi(p);const b0=await T(p,'#mXfers'),bb=await T(p,'#mBal');
await p.tap('#mGroups button:not(.x)');await W(p);ok('모임을 불러와도 정산 그대로',await T(p,'#mBal')===bb&&await T(p,'#mXfers')===b0,await T(p,'#mBal'));
await p.tap('.undo button');await W(p);ok('모임 불러오기 되돌리기',await T(p,'#mBal')===bb);
p=await open({...M([P(1,'가'),P(2,'라')],[{name:'밥',amount:60000,payer:2}]),'nbbang-groups':G});await multi(p);await p.tap('#mGroups button:not(.x)');await W(p);ok('못 이은 결제 알림',/결제 1건은/.test(await T(p,'.undo')));
await p.tap('.undo button');await W(p);ok('되돌리면 라가 받음',/→ 라/.test(await T(p,'#mXfers')),await T(p,'#mXfers'));
// 3 모임 저장
p=await open(M([P(1,''),P(2,'민수'),P(3,'지영')],[]));await multi(p);await p.tap('#mSaveGroup');await W(p);let g=await ls(p,'nbbang-groups');ok("모임 저장에 '나' 포함",g[0].people.length===3&&g[0].people[0].name==='나',g);
const N=a=>({name:a.slice(0,3).join('·')+` 외 ${a.length-3}명`,people:a.map(n=>P(0,n))});
p=await open({...M([...'가나다마'].map((n,i)=>P(i+1,n)),[]),'nbbang-groups':[N([...'가나다라'])]});await multi(p);await p.tap('#mSaveGroup');await p.tap('#mSaveGroup');await W(p);g=await ls(p,'nbbang-groups');ok('앞 3명이 같은 모임 따로 저장',g.length===2&&g[0].name!==g[1].name,g.map(x=>x.name));
p=await open({...M([P(1,'새'),P(2,'이')],[]),'nbbang-groups':Array.from({length:10},(_,i)=>({name:'m'+i,people:[P(0,'x'+i),P(0,'y')]}))});await multi(p);await p.tap('#mSaveGroup');await W(p);g=await ls(p,'nbbang-groups');ok('11번째 모임은 지우지 않고 알림',g.length===10&&g[9].name==='m9'&&/10개/.test(await T(p,'#toast')));
// 4 계산식 뒤 버튼 (가운데 터치)
for(const v of ['3만','10000*3','30000'])for(const [sel,chk] of [['#plus',q=>q.inputValue('#people').then(x=>x==='3')],['#addItem',q=>q.locator('#items li').count().then(x=>x===2)],['#round [data-v="10"]',q=>q.getAttribute('#round [data-v="10"]','aria-pressed').then(x=>x==='true')]]){
 p=await open();await p.tap('#items .amt');await p.keyboard.type(v);await p.locator(sel).scrollIntoViewIfNeeded();await W(p,100);const b=await p.locator(sel).boundingBox();await p.mouse.move(b.x+b.width/2,b.y+b.height*.75);await p.mouse.down();await W(p,80);await p.mouse.up();await W(p,500);ok(`${v} → ${sel} 한 번에`,await chk(p)&&await T(p,'#sum')==='30,000원',await T(p,'#sum'))}
p=await open();await p.tap('#items .amt');await p.keyboard.type('30000');await p.locator('#paidChips button').scrollIntoViewIfNeeded();{const b=await p.locator('#paidChips button').boundingBox();await p.mouse.move(b.x+9,b.y+20);await p.mouse.down();await W(p,80);await p.mouse.up();await W(p)}ok('금액 뒤 받은 돈 체크 한 번에',/1\/1|모두/.test(await T(p,'#paidCount')),await T(p,'#paidCount'));
ok('다시 그려도 포커스 유지',await p.evaluate(()=>document.activeElement.closest('#paidChips')!=null));
// 5 받은 돈 체크 남음
await p.reload();await W(p);ok('다시 열어도 체크 유지',/모두/.test(await T(p,'#paidCount')));
await p.tap('#restart');await W(p);await p.tap('.undo button');await W(p);ok('새로 시작 되돌리면 체크도',/모두/.test(await T(p,'#paidCount')));
await p.tap('#restart');await W(p);await p.fill('#items .amt','30000');await W(p);ok('새 정산은 0명부터',/0\/1/.test(await T(p,'#paidCount')),await T(p,'#paidCount'));
p=await open({nbbang:{people:2,round:100},'nbbang-items':[{name:'밥',amount:30000}],'nbbang-paid':{k:'30000|2|15000',on:[1]}});ok('예전 버전 체크 이어짐',/모두/.test(await T(p,'#paidCount')));
// 6 같은 이름
p=await open(M([P(1,'나'),P(2,'민수'),P(3,'민수')],[{name:'밥',amount:30000,payer:1}]));await multi(p);await p.locator('#mXfers [data-k]').first().tap();await W(p);ok('같은 이름 따로 표시',/1\/2건/.test(await T(p,'#mXfers')));
// 7 되돌리기
p=await open(M([P(1,'가'),P(2,'나래'),P(3,'다')],[{name:'밥',amount:9000,payer:2,ex:[3]},{name:'차',amount:3000,payer:1}]));await multi(p);const t0=await T(p,'#mBal');
await p.locator('#mPays .del').first().tap();await W(p);await p.tap('#mAddPay');await p.locator('#mPays .amt').last().fill('55000');await W(p);await p.tap('.undo button');await W(p);ok('결제 되돌려도 새 입력 유지',await T(p,'#mSum')==='67,000원',await T(p,'#mSum'));
await p.locator('#mPays .del').last().tap();await W(p);await p.locator('#mPeople .del').nth(1).tap();await W(p);await p.tap('.undo button');await W(p);ok('사람 되돌리기',await T(p,'#mBal')===t0,await T(p,'#mBal'));
await p.tap('#mRestart');await W(p);await p.locator('#mPays .amt').fill('1000');await p.tap('.undo button');await W(p);ok('새로 시작 되돌리기 + 새 입력',await T(p,'#mSum')==='13,000원');
p=await open({'nbbang-items':[{name:'a',amount:1000},{name:'b',amount:2000}]});await p.locator('#items .del').first().tap();await p.tap('#addItem');await p.locator('#items .amt').last().fill('55000');await p.tap('.undo button');await W(p);ok('혼자 되돌리기',await T(p,'#sum')==='58,000원');
// 8 인원
p=await open({'nbbang-items':[{name:'a',amount:100000}]});await p.fill('#people','2.5');ok('2.5는 2명',/÷ 2명/.test(await T(p,'#calc')));await p.locator('#people').blur();ok('칸도 2',await p.inputValue('#people')==='2');await p.fill('#people','999');await p.tap('#plus');ok('999 넘지 않음',await p.inputValue('#people')==='999');await p.fill('#people','0');await p.locator('#people').blur();ok('0은 1',await p.inputValue('#people')==='1');
// 9 공유
p=await open();await p.tap('#copy');ok('0원 공유 막음',/금액을 먼저/.test(await T(p,'#toast')));{const b=await p.locator('#toast').boundingBox();ok('안내가 화면 안',b.y>=0&&b.y<200,b)}
await p.fill('#items .amt','10000');await p.tap('#copy');await W(p,200);ok('계좌 없음 알림',/받을 계좌/.test(await T(p,'#toast')),await T(p,'#toast'));
await multi(p);await p.tap('#mShare');ok('여럿이 0원 막음',/먼저/.test(await T(p,'#toast')));await p.locator('#mPays .amt').first().fill('10000');await W(p);await p.tap('#mShare');await W(p,200);ok('여럿이 계좌 없음 알림',/비어 있어요: 나/.test(await T(p,'#toast')),await T(p,'#toast'));
// 10 저장 실패 알림
p=await open();await p.evaluate(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='nbbang-items')throw new Error('q');return o.call(this,k,v)}});await p.fill('#items .amt','777');await W(p,900);ok('저장 실패 알림이 보임',await p.locator('#lsFail').count()===1);
// 11 앱 새 버전
p=await open({},{app:1,tag:'v9.0.0'});await W(p,1800);ok('앱: 새 버전 노란 표시',await p.evaluate(()=>appVer.classList.contains('vnew')));await p.tap('#appVer');await W(p);ok('앱: 확인 버튼 있음',await p.locator('[data-chk]').count()===1);
p=await open({},{app:1});for(const [v,w] of [['1.2099',true],['1.300',true],['1.200',false],['1.58',false],['1.9912',true]]){await p.evaluate(v=>AppInfo.native(v),v);ok(`폰이 보낸 ${v} → ${w}`,await p.evaluate(()=>appVer.classList.contains('vnew'))===w)}
// 12 예시·망가진 값·링크
p=await open();await p.tap('#demoBtn');await W(p);await p.locator('#paidChips button').first().tap();ok('예시에서 받았어요 표시',/1\//.test(await T(p,'#paidCount')));ok('예시는 저장 안 됨',await ls(p,'nbbang-paid')===null&&!/고깃집/.test(JSON.stringify(await ls(p,'nbbang-multi'))));
p=await open({nbbang:{bank:'신한',acc:'123-456',holder:'가'.repeat(3000),kakao:'https://qr.kakaopay.com/'+'a'.repeat(3000),mode:'text',people:2},'nbbang-items':[{name:'a',amount:1000}],'nbbang-paid':{k:'1000|2|500'}});ok('긴 값에도 QR 나옴',await p.locator('#qr svg[role=img]').count()===1&&!p.errs.length,p.errs);
await p.tap('#mode [data-v=kakao]');await p.fill('#kakao','여기로 https://qr.kakaopay.com/Ab1 보내줘');ok('카카오 링크만 남김',await p.inputValue('#kakao')==='https://qr.kakaopay.com/Ab1');
p=await open();for(const [v,w] of [['₩１２,０００','12,000원'],['50000-5000','45,000원'],['1만5천','15,000원']]){await p.fill('#items .amt',v);ok(`${v}`,await T(p,'#sum')===w,await T(p,'#sum'))}
// 13 화면 넘침
for(const w of [320,360,390,430])for(const fs of [0,1,2]){p=await open({...M([P(1,'나','3333-01-1234567'),P(2,'김수한무거북이')],[{name:'음식점',amount:3568000,payer:1}]),'nbbang-fs':fs,'nbbang-items':[{name:'음식점',amount:3568000}]},{w});
 const chk=()=>p.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,innerWidth]);const a=await chk();await multi(p);const b=await chk();await p.locator('#mPays .del').tap();await W(p,100);const u=await p.locator('.undo button').boundingBox();ok(`${w}px 글자${fs} 넘침 없음`,a[0]<=0&&b[0]<=0&&a[1]===w&&b[1]===w&&u.height<=60&&!p.errs.length,[a,b,u,p.errs]);await p.context().close()}
await br.close();console.log(bad?`실패 ${bad}`:'모두 통과');process.exit(bad?1:0)})().catch(e=>{console.log('❌ 멈춤',e.message.slice(0,300));process.exit(1)});
