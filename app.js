(()=>{
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hoje=()=>L.iso(new Date());
const uid=p=>p+'_'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const fmt=(v,d=0)=>v===null||v===undefined||v===''?'':Number(v).toLocaleString('pt-BR',{maximumFractionDigits:d});
const MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],DIAS=['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
const dcurta=d=>+d.slice(8)+' '+MES[+d.slice(5,7)-1];
const dlonga=d=>d===hoje()?'Hoje':d===L.addDias(hoje(),-1)?'Ontem':DIAS[L.dow(d)]+', '+dcurta(d);
const mmss=s=>Math.floor(s/60)+':'+L.pad(Math.floor(s%60));
// "2.400" kcal é dois mil e quatrocentos; "82,4" ou "82.4" kg é decimal
function numero(txt,dec){
 let t=String(txt).trim().replace(/\s/g,'');if(!t)return null;
 t=dec?(t.includes(',')?t.replace(/\./g,'').replace(',','.'):t):t.replace(/[.,](?=\d{3}(\D|$))/g,'').replace(',','.');
 const n=Number(t);return Number.isFinite(n)?(dec?Math.round(n*100)/100:Math.round(n)):NaN;
}
// [chave, nome, unidade, mínimo, máximo, decimais], na ordem em que a balança mostra
const BAL=[['peso','Peso','kg',25,350,1],['imc','IMC','',8,90,1],['gordura','Gordura','%',2,75,1],['gorduraKg','Peso da gordura corporal','kg',.5,250,1],
 ['esq','Massa muscular esquelética','%',5,80,1],['esqKg','Peso do músculo esquelético','kg',3,150,1],['muscPct','Porcentagem de músculos','%',10,95,1],['musculo','Peso muscular','kg',5,200,1],
 ['visceral','V-gordura','',0,60,1],['aguaCorp','Água','%',15,85,1],['aguaKg','Peso da água','kg',5,200,1],['metab','Metabolismo','kcal/dia',500,6000,0],['obes','Grau de obesidade','%',-60,300,1],
 ['osso','Massa óssea','kg',.3,12,2],['protCorp','Proteína','%',2,40,1],['semGordura','Peso sem gordura','kg',10,300,1],['idadeCorp','Idade corporal','anos',5,120,0]];
const B1=Object.fromEntries(BAL.map(([k,n,u,min,max,dec])=>[k,{n,u,min,max,dec}]));
const MEDIDAS={cintura:'Cintura',braco:'Braço',peito:'Peito',coxa:'Coxa'};

/* ---------- preferências deste aparelho ---------- */
const LS='treino.v1',LSP='treino.prefs';
let prefs={tema:'auto',som:true,mov:true};
try{Object.assign(prefs,JSON.parse(localStorage.getItem(LSP)||'{}'))}catch(e){}
function aplicaPrefs(){const r=document.documentElement;if(prefs.tema==='auto')delete r.dataset.theme;else r.dataset.theme=prefs.tema;document.body.classList.toggle('calmo',!prefs.mov)}
function salvaPrefs(){try{localStorage.setItem(LSP,JSON.stringify(prefs))}catch(e){}aplicaPrefs()}

/* ---------- som ---------- */
let ac;
function som(k){
 if(!prefs.som)return;
 try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
  const N={toque:[[520,0,.05]],serie:[[392,0,.07],[587,.06,.1]],placa:[[180,0,.09],[1240,.01,.12]],fim:[[392,0,.12],[494,.11,.12],[587,.22,.12],[784,.33,.3]],desc:[[880,0,.12],[880,.2,.12],[1175,.4,.25]]}[k];
  for(const [f,t,d] of N){const o=ac.createOscillator(),g=ac.createGain(),a=ac.currentTime+t;o.type='triangle';o.frequency.value=f;g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(.16,a+.01);g.gain.exponentialRampToValueAtTime(.0001,a+d);o.connect(g).connect(ac.destination);o.start(a);o.stop(a+d+.03)}
 }catch(e){}
}

/* ---------- dados ----------
   R guarda tudo por id: d_DATA (dia), m_DATA (medida), s_… (sessão) e config.
   Cópia no aparelho + fila de envio (nuvem só quando config.js tiver nuvem:true). */
let R={},fora={},db=null,modo='local';
const CFG=window.TREINO_CONFIG||{};
try{const d=JSON.parse(localStorage.getItem(LS)||'null');if(d){R=d.R||{};fora=d.fora||{};
 // o campo já se chamou "Peso da gordura" (gordura2)
 for(const x of [...Object.values(R),...Object.values(fora).map(o=>o.d)])if(x&&x.gordura2!==undefined){x.semGordura??=x.gordura2;delete x.gordura2}}}catch(e){}
let avisouCheio=false;
function guarda(){try{localStorage.setItem(LS,JSON.stringify({R,fora}))}catch(e){if(!avisouCheio){avisouCheio=true;toast('Não consegui guardar neste aparelho. Faça um backup em Estratégia.')}}}
const TIPO=id=>id==='config'?'config':{d:'dia',m:'medida',s:'sessao'}[id[0]];
let envio;
function grava(id,d){R[id]=d;fora[id]={id,tipo:TIPO(id),d};guarda();clearTimeout(envio);envio=setTimeout(envia,700)}
function apaga(id){delete R[id];fora[id]={id,del:1};guarda();clearTimeout(envio);envio=setTimeout(envia,700)}
const semAcesso=e=>/jwt|auth|401|403/i.test((e?.code||'')+' '+(e?.message||'')+' '+(e?.status||''));
let enviando=false;
async function envia(){
 if(!db||enviando)return;enviando=true;
 try{
  for(const op of Object.values(fora)){
   const t=db.from('treino_registros'),r=op.del?await t.delete().eq('id',op.id):await t.upsert({id:op.id,tipo:op.tipo,dados:op.d,atualizado_em:new Date().toISOString()});
   if(r.error)throw r.error;
   if(fora[op.id]===op)delete fora[op.id];
  }
  modo='nuvem';guarda();
 }catch(e){if(semAcesso(e))pedeCodigo();else modo='offline'}
 enviando=false;topo();
}
// quem ainda tem a primeira divisão (superior/inferior) passa para a atual; só depois de ler a nuvem, para não gravar por cima de dado mais novo
// versão 2: os principais de peito e costas descansam 2 min; só muda quem ainda está no valor original (90 s)
function divisaoNova(){
 const f=conf().ficha;if(!f||conf().fichaV>=2)return;
 const nd=Object.fromEntries(L.FICHA().flatMap(t=>t.ex.map(e=>[e.id,e.desc])));
 salvaConf({fichaV:2,ficha:f.some(t=>t.k==='supA')?L.FICHA():f.map(t=>({...t,ex:t.ex.map(e=>e.desc===90&&nd[e.id]===120?{...e,desc:120}:e)}))});if(!$('dlg').open)pinta()}
async function puxa(){
 if(!db)return;await envia();if(modo==='offline')return;
 try{
  const n={};
  for(let i=0;;i+=1000){const r=await db.from('treino_registros').select('id,dados').order('id').range(i,i+999);if(r.error)throw r.error;for(const x of r.data)n[x.id]=x.dados;if(r.data.length<1000)break}
  for(const o of Object.values(fora))if(o.del)delete n[o.id];else n[o.id]=o.d;
  modo='nuvem';
  const mudou=JSON.stringify(Object.entries(n).sort())!==JSON.stringify(Object.entries(R).sort());
  if(mudou){R=n;guarda();if(!$('dlg').open)pinta();boasVindas()}
  divisaoNova();
 }catch(e){if(semAcesso(e))pedeCodigo();else modo='offline'}
 topo();
}
const conf=()=>R.config||{};
const salvaConf=x=>grava('config',{...conf(),...x});
const lista=p=>Object.entries(R).filter(([k])=>k.startsWith(p));
const porData=p=>Object.fromEntries(lista(p).map(([k,v])=>[k.slice(2),v]));
const sessoes=()=>lista('s_').map(([id,v])=>({...v,id}));
const dia=d=>R['d_'+d]||{};
const salvaDia=(d,x)=>{const n={...dia(d),...x};for(const k in n)if(n[k]===null||n[k]===undefined)delete n[k];if(Object.keys(n).length)grava('d_'+d,n);else apaga('d_'+d)};
const ficha=()=>conf().ficha||L.FICHA();
const descansoDias=()=>conf().descanso||[0];
const estr=()=>conf().estr||'recomp';
const meta=()=>({kcal:2000,prot:120,agua:2500,...conf().metas});
const aberta=()=>sessoes().find(s=>s.st==='aberta');
const soma=(d,k)=>(dia(d).comida||[]).reduce((a,x)=>a+(x[k]||0),0);
const bal=d=>L.balanca(dia(d),conf().perfil?.altura);
function pesoAtual(){const p=Object.entries(porData('d_')).filter(([,x])=>x.peso).sort(([a],[b])=>a<b?1:-1);if(!p.length)return conf().perfil?.peso;const u=p[0][0];return Math.round(L.media(p.filter(([d])=>L.diff(u,d)<7).map(([,x])=>x.peso))*10)/10}
// a água que você escolheu vale mesmo quando as metas são recalculadas
const mts=e=>{const m=L.metas(perfil(),e);if(conf().aguaFixa)m.agua=conf().aguaFixa;return m};
function perfil(){const p=conf().perfil||{};return {...p,idade:p.idade+Math.floor(L.diff(hoje(),p.em||hoje())/365.25),peso:pesoAtual()}}

/* ---------- tela: troca só o que mudou, sem perder foco nem toque ---------- */
function ajusta(a,b){
 if(a.nodeType!==b.nodeType||a.nodeName!==b.nodeName||a.dataset?.key!==b.dataset?.key){a.replaceWith(b);return}
 if(a.nodeType===3){if(a.data!==b.data)a.data=b.data;return}
 if(a.nodeType!==1)return;
 for(const {name} of [...a.attributes])if(!b.hasAttribute(name)&&!(a.nodeName==='DETAILS'&&name==='open'))a.removeAttribute(name);
 for(const {name,value} of [...b.attributes])if(a.getAttribute(name)!==value)a.setAttribute(name,value);
 const x=[...a.childNodes],y=[...b.childNodes];
 y.forEach((n,i)=>x[i]?ajusta(x[i],n):a.appendChild(n));
 x.slice(y.length).forEach(n=>n.remove());
 if(a.nodeName==='INPUT'){if(a.type==='checkbox')a.checked=b.hasAttribute('checked');else if(a!==document.activeElement)a.value=b.getAttribute('value')||''}
 if(a.nodeName==='SELECT')a.value=b.value;
}
function poe(el,html){const n=el.cloneNode(false);n.innerHTML=html;ajusta(el,n)}
const inp=(c,v,o={})=>`<input data-c="${c}" value="${esc(v)}" inputmode="${o.int?'numeric':'decimal'}" autocomplete="off" ${o.ph?`placeholder="${esc(o.ph)}"`:''} ${o.al?`aria-label="${esc(o.al)}"`:''}>`;

let vista='hoje',D=hoje(),ultHoje=hoje(),placas={};
const PLACAS=[
 {k:'treino',n:'Treino',c:'var(--verm)',h:92},{k:'agua',n:'Água',c:'#2f80d8',h:82},{k:'prot',n:'Proteína',c:'var(--amar)',h:72},
 {k:'refs',n:'Refeições',c:'#33a453',h:58},{k:'esteira',n:'Esteira',c:'#e07b1a',h:50},{k:'peso',n:'Pesagem',c:'var(--giz)',h:40}];
const intenso=()=>estr()==='intensivo',prazo=()=>conf().prazoInt||L.addDias(conf().desde,L.DIAS_INT);
// plano marcado para começar em um dia que ainda não chegou
const antes=d=>intenso()&&d<conf().desde;
const podeMudarInicio=()=>intenso()&&!sessoes().some(s=>s.data>=conf().desde);
const PL=()=>PLACAS.filter(p=>p.k!=='esteira'||intenso()&&!antes(D));
function ganhou(d){const x=dia(d),m=meta();return {treino:L.feitas(sessoes()).some(s=>s.data===d)||descansoDias().includes(L.dow(d)),agua:(x.agua||0)>=m.agua,prot:soma(d,'p')>=m.prot,refs:!!planoDia(d)?.ref.every(r=>comeu(d,r.k)),esteira:esteiraFeita(d)>=esteiraMeta(d),peso:!!x.peso}}
let placasDe='',abriu=1; // na primeira pintura as anilhas entram uma a uma
// disco ao lado do título: a mesma anilha da barra, cheia quando a meta foi batida
const disco=k=>`<i class="disco ${ganhou(D)[k]?'on':''}" style="--c:${PLACAS.find(p=>p.k===k).c}"></i>`;
function topo(){
 const g=ganhou(D),n=PL().filter(p=>g[p.k]).length,mesma=placasDe===D;
 const nova=p=>mesma&&g[p.k]&&!placas[p.k];
 if(PL().some(nova))som('placa');
 const pl=PL().map((p,i)=>`<div class="pl ${g[p.k]?'on':''} ${g[p.k]&&(abriu||nova(p)||placas[p.k]==='nova')?'nova':''}" style="--h:${p.h}px;--c:${p.c};--d:${abriu?i*70:0}ms"></div>`).join('');
 const est={local:'Só neste aparelho',nuvem:'Salvo na nuvem',offline:'Sem conexão'}[modo];
 poe($('topo'),`<div class="topo">${vista!=='hoje'?`<h1 class="nomeV">${VISTAS[vista]}</h1>`:`<div class="dia"><button data-a="dia" data-v="-1" aria-label="Dia anterior">‹</button><h1>${dlonga(D)}</h1><button data-a="dia" data-v="1" aria-label="Próximo dia" ${D>=hoje()?'disabled':''}>›</button></div>`}<span class="estado">${est}</span></div>
 ${vista==='hoje'?`<div class="barra" role="img" aria-label="Metas do dia: ${n} de ${PL().length}"><div class="lado e">${pl}</div><div class="pino num"><b>${n}</b><span>de ${PL().length}</span></div><div class="lado d">${pl}</div></div><div class="leg">${PL().map(p=>`<span class="${g[p.k]?'on':''}" style="--c:${p.c}"><i></i>${p.k==='treino'&&descansoDias().includes(L.dow(D))&&!L.feitas(sessoes()).some(s=>s.data===D)?'Descanso':p.n}</span>`).join('')}</div>`:''}`);
 const ant=placas;placas={};for(const p of PL())if(g[p.k])placas[p.k]=mesma&&(!ant[p.k]||ant[p.k]==='nova')?'nova':1;placasDe=D;if(abriu)setTimeout(()=>abriu=0,1200);
}
const IC={hoje:'<path d="M3 12h18M7 7v10M17 7v10M4.500 9v6M19.500 9v6"/>',treino:'<path d="M9 5h11M9 12h11M9 19h11M3.500 5l1 1 2-2M3.500 12l1 1 2-2M3.500 19l1 1 2-2"/>',cardapio:'<path d="M7 3v7a2.5 2.5 0 0 0 5 0V3M9.5 3v18M17 21v-7M17 14c-2 0-2.500-3-2.500-5.500S15.500 3 17 3z"/>',evolucao:'<path d="M4 4v16h16M7 15l4-5 3 3 5-7"/>',estrategia:'<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>'};
const VISTAS={hoje:'Hoje',treino:'Treino',cardapio:'Cardápio',evolucao:'Evolução',estrategia:'Estratégia'};
const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
function pinta(){
 if(!conf().perfil)return;
 topo();
 $('nav').style.setProperty('--n',Object.keys(VISTAS).indexOf(vista));
 poe($('nav'),'<i class="ind"></i>'+Object.entries(VISTAS).map(([k,n])=>`<a href="#${k}" ${vista===k?'aria-current="page"':''}>${svg(IC[k])}${n}</a>`).join(''));
 poe($('tela'),`<div data-key="${vista}">${{hoje:vHoje,treino:vTreino,cardapio:vCardapio,evolucao:vEvolucao,estrategia:vEstrategia}[vista]()}</div>`);
 if(vista==='evolucao')ligaGraficos();
 contaNumeros();
}

// números que mudam contam até o valor novo
const FC={l:v=>fmt(v/1000,2)||'0',n:v=>fmt(Math.round(v))};let ditos={},quadro=0;
const calmo=()=>document.documentElement.classList.contains('calmo')||document.body.classList.contains('calmo')||matchMedia('(prefers-reduced-motion:reduce)').matches;
const num=(id,v,f='n')=>`<span data-n="${id}" data-v="${v}" data-f="${f}">${FC[f](v)}</span>`;
function contaNumeros(){
 const m=[];for(const e of document.querySelectorAll('[data-n]')){const k=D+e.dataset.n,v=+e.dataset.v,a=ditos[k];ditos[k]=v;if(a!==undefined&&a!==v)m.push([e,a,v])}
 if(!m.length||calmo())return;cancelAnimationFrame(quadro);const t0=performance.now();
 const passo=t=>{const p=Math.min(1,(t-t0)/550),q=1-(1-p)**3;for(const [e,a,v] of m)if(+e.dataset.v===v)e.textContent=FC[e.dataset.f](p<1?a+(v-a)*q:v);if(p<1)quadro=requestAnimationFrame(passo)};quadro=requestAnimationFrame(passo);
}
const anel=(id,v,t,c,un)=>{const p=Math.min(1,t?v/t:0);return `<div class="anel" style="--c:${c}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="v" cx="60" cy="60" r="52" pathLength="100" style="stroke-dashoffset:${(100-p*100).toFixed(1)};opacity:${p?1:0}"/></svg><div class="num"><b>${num(id,v)}</b><span>de ${fmt(t)}<br>${un}</span></div></div>`};

/* ---------- Hoje ---------- */
const semanaN=()=>intenso()?Math.max(1,Math.floor(L.diff(hoje(),conf().desde)/7)+1):L.semanaTreino(sessoes(),hoje());
// Esteira do dia no intensivo: soma o que foi marcado em Hoje com os minutos anotados no treino.
const semanaD=d=>Math.max(1,Math.floor(L.diff(d,conf().desde)/7)+1);
const esteiraFeita=d=>(dia(d).esteira||0)+L.feitas(sessoes()).filter(s=>s.data===d).reduce((a,s)=>a+(s.min||0),0);
function esteiraMeta(d){
 if(descansoDias().includes(L.dow(d)))return L.ESTEIRA_DOM;
 const f=L.faseDe('intensivo',semanaD(d)),s=L.feitas(sessoes()).find(s=>s.data===d),t=s?ficha().find(t=>t.k===s.k):d===hoje()?L.fila(ficha(),sessoes())[0]:null;
 return t?.t==='cardio'?f.cardio:f.fim;
}
const REGRAS={acucar:'Sem açúcar: refrigerante, doce e suco adoçado',sal:'Pouco sal, sem embutido nem ultraprocessado'};
function cartaoIntenso(){
 if(!intenso()||antes(D))return '';
 const m=esteiraMeta(D),f=esteiraFeita(D),x=dia(D),folga=descansoDias().includes(L.dow(D));
 return `<div class="card pilha"><div class="cab"><h3>${disco('esteira')}Esteira</h3>${x.esteira?'<button class="b t m" data-a="esteira" data-v="0">Desfazer</button>':''}</div>
 <div class="val num">${num('est',f)} <small>de ${m} min</small></div><div class="lona">${bar(f,m,'#e07b1a')}</div>
 <p class="mut peq">${folga?'Hoje é só caminhada leve, sem inclinação.':'De manhã, inclinada e em ritmo de conversa. Beba água antes de começar.'}</p>
 <div class="lin">${f<m?`<button class="b" style="flex:1" data-a="esteira" data-v="${m-f}">Fiz ${m-f} min</button>${m-f>10?'<button class="b" style="flex:1" data-a="esteira" data-v="10">+10 min</button>':''}`:'<p>Esteira do dia feita.</p>'}</div></div>
 <div class="card"><div class="cab"><h3>Combinados do dia</h3></div>${Object.entries(REGRAS).map(([k,n])=>`<label class="lig" style="padding:6px 0"><span>${n}</span><input type="checkbox" data-c="regra:${k}" ${x.regras?.[k]?'checked':''}></label>`).join('')}</div>`;
}
// no intensivo a esteira é de manhã, em outro horário, e não entra no tempo do treino
function duracao(t){const w=semanaN();if(t.t==='cardio')return L.roteiroCardio(t,estr(),w).min;return Math.round((L.minForca(t,estr(),w)+(intenso()?0:L.faseDe(estr(),w).fim))/5)*5}
const faixaSeries=t=>{const n=t.ex.map((e,i)=>L.nSeries(estr(),semanaN(),i,e.id)),a=Math.min(...n),b=Math.max(...n);return a===b?`${a} séries cada`:`${a} ou ${b} séries cada`};
const resumo=t=>{return (L.semanaLeve(estr(),semanaN())?'Semana leve: ':'')+(t.t==='cardio'?'':`${t.d?t.d+'. ':''}${t.ex.length} exercícios, ${faixaSeries(t)}, `)+`cerca de ${duracao(t)} min`};
const curto=t=>t.t==='cardio'?'Cardio':t.k==='inf'?'Perna':t.n.replace(/^(Sup|Inf)erior /,'$1 ').slice(0,8);
const treinoDe=k=>ficha().find(t=>t.k===k)||{k,n:L.ANTIGOS[k]||'Treino'},nomeT=k=>treinoDe(k).n;
function semana(){
 return `<div class="sem">${L.agenda(ficha(),sessoes(),hoje(),descansoDias()).map(x=>{const f=x.feitos[0];
  const t=f?curto(treinoDe(f.k)):antes(x.d)?'–':x.descanso?'Folga':x.prev?curto(x.prev):'–';
  return `<div class="${f?'ok':''} ${x.d===hoje()?'hj':''}"><b>${DIAS[L.dow(x.d)]}</b>${esc(t)}</div>`}).join('')}</div>`;
}
function proxDia(){let i=1;while(descansoDias().includes(L.dow(L.addDias(hoje(),i))))i++;return i===1?'Amanhã':['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'][L.dow(L.addDias(hoje(),i))]}
const FIG={peiA:'crucifixo-maquina-1',cosA:'puxada-frente-2',inf:'cadeira-extensora-2',peiB:'supino-maquina-2',cosB:'rosca-martelo-2'};
const figura=t=>FIG[t?.k]?`<span class="des fig" aria-hidden="true" style="--i:url('guia/${FIG[t.k]}.webp')"></span>`:'<svg class="fig pulso" viewBox="0 0 200 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path pathLength="1" d="M4 58h44l12-22 18 50 20-78 18 66 10-16h70"/></svg>';
function cartaoTreino(){
 const ab=aberta(),fe=L.feitas(sessoes()).filter(s=>s.data===D),tk=k=>ficha().find(t=>t.k===k);
 const hero=(c,t,h)=>`<div class="hero ${c}">${t?figura(t):''}<div class="pilha">${h}</div></div>`;
 if(D!==hoje())return `<div class="card pilha todo">${hero(fe.length?'verm':'cinza',fe[0]&&tk(fe[0].k),`<h2>${fe.length?esc(fe.map(s=>nomeT(s.k)).join(' e ')):'Nenhum treino neste dia'}</h2>${fe.length?`<div class="lin">${fe.map(s=>`<button class="b" data-a="verSessao" data-v="${s.id}">Ver treino</button>`).join('')}</div>`:ab?'':'<div class="lin"><button class="b" data-a="trocar">Registrar um treino feito</button></div>'}`)}</div>`;
 const px=L.fila(ficha(),sessoes())[0],folga=descansoDias().includes(L.dow(D));
 let h,fora='';
 if(ab)h=hero('verm',tk(ab.k),`<div><p>Em andamento</p><h2>${esc(nomeT(ab.k))}</h2><p>Começou ${ab.data===hoje()?'às '+new Date(ab.ini).toTimeString().slice(0,5):dlonga(ab.data).toLowerCase()}</p></div><div class="lin"><a class="b g" style="text-decoration:none" href="#treino">Continuar treino</a></div>`);
 else if(!px)h=hero('cinza',null,'<h2>Sua ficha está vazia</h2><p>Adicione treinos em Estratégia.</p>');
 else if(fe.length){h=hero('feito',tk(fe[0].k),`<div><p>Concluído</p><h2>${esc(fe.map(s=>nomeT(s.k)).join(' e '))}</h2><p>O próximo é ${esc(px.n)}.</p></div><div class="lin"><button class="b" data-a="verSessao" data-v="${fe[fe.length-1].id}">Ver treino</button></div>`);fora=`<button class="b t" data-a="comecar" data-v="${px.k}">Adiantar o próximo</button>`}
 else if(antes(hoje())){const d=conf().desde,n=L.diff(d,hoje());h=hero('cinza',px,`<div><p>${n===1?'Amanhã':`Faltam ${n} dias`}</p><h2>Começa ${dlonga(d).toLowerCase()}</h2><p>O primeiro treino é ${esc(px.n)}.</p></div><div class="lin"><button class="b" data-a="verFicha" data-v="${px.k}">Ver o treino</button></div>`);fora='<button class="b t" data-a="inicio">Mudar início</button>'}
 else if(folga)h=hero('cinza',px,`<div><h2>Dia de descanso</h2><p>${proxDia()} é ${esc(px.n)}.</p></div><div class="lin"><button class="b" data-a="comecar" data-v="${px.k}">Treinar mesmo assim</button></div>`);
 else{h=hero('verm',px,`<div><h2>${esc(px.n)}</h2><p>${resumo(px)}</p></div><div class="lin"><button class="b g" data-a="comecar" data-v="${px.k}">Começar treino</button></div>`);fora=`<button class="b t" data-a="trocar">Trocar treino</button><button class="b t" data-a="pular" data-v="${px.k}">Pular este</button>`}
 return `<div class="card pilha todo">${h}${semana()}${fora?`<div class="lin">${fora}</div>`:''}</div>`;
}
function cartaoBal(){
 const {v,calc}=bal(D),t=BAL.filter(([k])=>v[k]!==undefined),u=Object.keys(porData('d_')).filter(d=>d<D&&dia(d).peso).sort().pop();
 const dl=v.peso&&u?v.peso-dia(u).peso:null;
 return `<div class="card pilha"><div class="cab"><h3>${disco('peso')}Balança</h3>${t.length?`<span class="mut peq">${t.length} de ${BAL.length} campos</span>`:''}</div>
 ${v.peso?`<div class="val num">${fmt(v.peso,1)} <small>kg</small></div>${dl!==null?`<p class="mut peq num">${Math.abs(dl)<.05?'Igual a':(dl>0?'+':'−')+fmt(Math.abs(dl),1)+' kg desde'} ${dcurta(u)}</p>`:''}`:`<p class="mut">${u?`Última pesagem: ${fmt(dia(u).peso,1)} kg, em ${dcurta(u)}.`:'Nenhuma pesagem ainda.'}</p>`}
 ${t.length>1?`<details><summary>Ver todos os dados</summary><ul class="linhas">${t.map(([k,n,un,,,dc])=>`<li><span>${n}${calc[k]!==undefined?' <span class="mut peq">calculado</span>':''}</span><b class="num">${fmt(v[k],dc)} ${un}</b></li>`).join('')}</ul></details>`:''}
 <button class="b ${v.peso?'':'p'}" data-a="pesar">${t.length?'Editar dados da balança':'Registrar balança'}</button></div>`;
}
/* ---------- alimentação ---------- */
const mesDe=d=>d.slice(0,7),MESES=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const nomeMes=m=>MESES[+m.slice(5)-1],selAl=()=>conf().alim?.sel||[],refOp=()=>conf().refOp||{};
let memo={};
function plano(d){ // cardápio do mês da data, refeito só quando algo muda
 if(!selAl().length)return null;const m=meta(),k=[selAl(),m.kcal,m.prot,estr(),mesDe(d),refOp().semCafe,refOp().lancheFruta].join('|');
 if(memo.k!==k)memo={k,c:L.cardapio(selAl(),m,estr(),mesDe(d),refOp())};return memo.c.dias?memo.c:null;
}
const planoDia=d=>plano(d)?.dias[(L.dow(d)+6)%7];
const comeu=(d,k)=>(dia(d).comida||[]).find(c=>c.r===k);
const comeuT=(c,v)=>c.some(x=>x.r===v&&x.t);
const itensTxt=r=>r.itens.map(i=>`${esc(i.n)}, ${i.q}`).join('<br>');
// Refeição escrita pela pessoa: guarda o texto (t) e as gramas corrigidas (aj); as calorias ficam em k e p.
const itensMeus=c=>L.lerComida(c.t,c.aj).itens.map(i=>`${esc(i.n)}, ${i.q}`).join('<br>');
function saldoTxt(){
 const kc=soma(D,'k');if(!kc)return '';
 const m=meta(),min=intenso()&&D>=conf().desde?esteiraFeita(D):0,g=L.gastoDia(perfil(),min),s=kc-g,hj=D===hoje(),falta=m.kcal-kc;
 const sal=v=>(v<0?'−':'+')+fmt(Math.abs(v))+' kcal';
 return `<div><ul class="linhas"><li><span>${hj?'Gasto até o fim do dia':'Gasto do dia'}${min?`<br><span class="mut peq">com ${min} min de esteira</span>`:''}</span><b class="num">${fmt(g)} kcal</b></li><li><span>${hj?'Comi até agora':'Comi'}</span><b class="num">${fmt(kc)} kcal</b></li><li><span>Saldo do dia</span><b class="num saldo">${sal(s)}</b></li></ul>
 <p class="mut peq">${falta>m.kcal*.05?(hj?`Ainda faltam ${fmt(falta)} kcal para a sua meta. Comendo tudo, o dia fecha em ${sal(m.kcal-g)}.`:`Ficou ${fmt(falta)} kcal abaixo da meta. Comer menos que ela não acelera a perda de gordura por muito tempo e custa músculo.`):falta<-m.kcal*.05?`Passou ${fmt(-falta)} kcal da meta.`:'Dentro da sua meta de calorias.'} O gasto é uma estimativa.</p></div>`;
}
let esc1=null; // refeição que está sendo escrita: {i: posição se for edição, aj, mexeu: escolheu a refeição à mão}
const noPlano=r=>!!r&&!!planoDia(D)?.ref.some(x=>x.k===r);
// O texto pode ter uma refeição ou o dia inteiro ("no almoço… e no jantar…").
function escPartes(f){return esc1.i===undefined?L.separaRefeicoes(f.t.value):[{r:null,t:f.t.value}]}
const linhaLida=i=>`<b>${esc(i.n)}</b><br><span class="mut peq num"><span data-q="${i.id}">${i.media?'porção média, '+i.q:i.q}</span>, <span data-kc="${i.id}">${fmt(i.kcal)}</span> kcal</span>`;
const naoSei=n=>n.length?`<p class="naosei">Não conheço: ${esc(n.join(', '))}. Tente outro nome ou some as calorias à mão.</p>`:'';
function escPrevia(){
 const f=document.querySelector('#dlg [data-f=escrevi]');if(!f)return;
 const ps=escPartes(f),sel=$('escR');if(sel)sel.hidden=ps.length>1;
 if(ps.length>1){
  esc1.aj={};esc1.base=null;const ls=ps.map(p=>({...p,l:L.lerComida(p.t)}));
  $('escP').innerHTML=ls.map(p=>`<div class="parte"><div class="cab"><h3>${p.r?L.REFEICOES[p.r]:'Outra refeição'}</h3><b class="num">${fmt(p.l.kcal)} kcal</b></div><ul class="linhas">${p.l.itens.map(i=>`<li><span>${linhaLida(i)}</span></li>`).join('')}</ul></div>`).join('')+naoSei([...new Set(ls.flatMap(p=>p.l.nao))])+'<p class="mut peq">Cada refeição é salva separada. Para corrigir as gramas, salve e toque em Mudar.</p><div id="escT"></div>';
  escTotal();return;
 }
 const p=ps[0];if(p.r&&!esc1.mexeu&&f.r.tagName==='SELECT')f.r.value=noPlano(p.r)?p.r:'';
 // mudou a quantidade no texto: a correção em gramas daquele item deixa de valer
 const base=Object.fromEntries(L.lerComida(p.t).itens.map(i=>[i.id,i.g]));if(esc1.base)for(const k in esc1.aj)if(base[k]!==esc1.base[k])delete esc1.aj[k];esc1.base=base;
 const r=L.lerComida(p.t,esc1.aj);
 $('escP').innerHTML=(r.itens.length?`<ul class="linhas">${r.itens.map(i=>`<li><span>${linhaLida(i)}</span><label class="gm"><input data-g="${i.id}" inputmode="numeric" autocomplete="off" value="${i.g}" aria-label="Quantidade de ${esc(i.n)}">${/ml\)?$/.test(i.q)?'ml':'g'}</label></li>`).join('')}</ul>`:'')+naoSei(r.nao)+'<div id="escT"></div>';escTotal();
}
function escTotal(){
 const f=document.querySelector('#dlg [data-f=escrevi]');if(!f||!$('escT'))return;
 const ps=escPartes(f),um=ps.length<2,ls=ps.map(p=>L.lerComida(p.t,um?esc1.aj:{})),k=ls.reduce((a,r)=>a+r.kcal,0),g=ls.reduce((a,r)=>a+r.p,0);
 if(um)for(const i of ls[0].itens){const c=document.querySelector(`#dlg [data-kc="${i.id}"]`),q=document.querySelector(`#dlg [data-q="${i.id}"]`);if(c)c.textContent=fmt(i.kcal);if(q)q.textContent=i.media?'porção média, '+i.q:i.q}
 if(!ls.some(r=>r.itens.length)){$('escT').innerHTML='';return}
 const rs=um?[f.r.value]:ps.map(p=>p.r);
 const sai=(dia(D).comida||[]).filter((c,i)=>i===esc1.i||(esc1.troca&&c.r&&rs.includes(c.r))).reduce((a,c)=>a+(c.k||0),0),tot=soma(D,'k')-sai+k,min=intenso()&&D>=conf().desde?esteiraFeita(D):0,sd=tot-L.gastoDia(perfil(),min);
 const ja=esc1.troca?[]:rs.filter(x=>x&&comeu(D,x)).map(x=>L.REFEICOES[x].toLowerCase());
 $('escT').innerHTML=`<div class="val num" style="margin-top:12px">${fmt(k)} <small>kcal, ${fmt(g)} g de proteína</small></div><p class="mut peq">O dia vai para ${fmt(tot)} de ${fmt(meta().kcal)} kcal, com saldo de ${sd<0?'−':'+'}${fmt(Math.abs(sd))} kcal.</p>${ja.length?`<p class="peq">Já existe registro de ${ja.join(' e ')}. Isto vai somar. Para corrigir o que já salvou, use Mudar.</p>`:''}`;
}
/* Ditado: o navegador transforma a fala em texto. No iPhone, o app na tela de início pode não deixar; aí vale o microfone do teclado. */
const Fala=window.SpeechRecognition||window.webkitSpeechRecognition;let ouvindo=null;
const MIC='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
function paraFala(){const o=ouvindo;ouvindo=null;if(o){clearTimeout(o.tm);try{o.rec.abort()}catch(e){}}botaoFala()}
function botaoFala(){const b=document.querySelector('#dlg [data-a=falar]');if(b){b.innerHTML=MIC+(ouvindo?'Ouvindo… toque para parar':'Falar');b.setAttribute('aria-pressed',!!ouvindo)}}
function falar(){
 const f=document.querySelector('#dlg [data-f=escrevi]');if(!f)return;
 if(ouvindo){const o=ouvindo;try{o.rec.stop()}catch(e){paraFala()}return}
 const aviso=m=>{f.querySelector('.erro').textContent=m},antes=f.t.value.trim(),rec=new Fala(),o={rec};
 const falhou=()=>{if(ouvindo!==o)return;paraFala();aviso('Não consegui ouvir por aqui. Toque no texto e use o microfone do teclado.');f.t.focus()};
 aviso('');rec.lang='pt-BR';rec.interimResults=true;rec.maxAlternatives=1;
 rec.onstart=()=>clearTimeout(o.tm);
 rec.onresult=e=>{if(ouvindo!==o)return;const t=[...e.results].map(r=>r[0].transcript).join(' ').trim();f.t.value=antes?`${antes}, ${t}`:t;escPrevia()};
 rec.onerror=e=>{if(e.error==='aborted')return;if(e.error==='no-speech'){paraFala();aviso('Não ouvi nada. Toque em Falar e tente de novo.');return}falhou()};
 rec.onend=()=>{if(ouvindo===o)paraFala()};
 ouvindo=o;botaoFala();o.tm=setTimeout(falhou,15000); // dá tempo de responder ao pedido do microfone
 try{rec.start()}catch(e){falhou()}
}
$('dlg').addEventListener('close',paraFala);
function dlgEscreve(v,i){ // v = refeição já escolhida; i = posição da refeição que está sendo mudada
 const c=i!==undefined?dia(D).comida[i]:null,pd=planoDia(D),refs=pd?pd.ref:[];esc1={i,aj:{...(c?.aj||{})},mexeu:!!v,troca:!!v||i!==undefined}; // troca: "Comi diferente" e "Mudar" substituem; no resto, refeição já registrada soma
 const h=new Date().getHours(),pela=h<10?'cafe':h<15?'almoco':h<18?'lanche':'jantar',r=c?c.r||'':v||(refs.some(x=>x.k===pela)&&!comeu(D,pela)?pela:'');
 abre(`<form class="pilha" data-f="escrevi"><h2>${c?'Mudar refeição':'O que você comeu?'}</h2><label>Fale ou escreva do seu jeito<textarea name="t" rows="3" placeholder="No almoço, 4 ovos, 2 conchas de arroz e alface">${esc(c?.t||'')}</textarea></label>
 ${Fala?`<button type="button" class="b fala" data-a="falar" aria-pressed="false">${MIC}Falar</button>`:'<p class="mut peq">Para falar, toque no texto e use o microfone do teclado.</p>'}
 ${refs.length?`<label id="escR">Refeição<select name="r">${refs.map(x=>`<option value="${x.k}" ${r===x.k?'selected':''}>${x.n}</option>`).join('')}<option value="" ${r?'':'selected'}>Fora do cardápio</option></select></label>`:'<input type="hidden" name="r" value="">'}
 <div id="escP"></div><p class="erro" role="alert"></p><p class="mut peq">Conte também óleo, azeite, molho e bebida. No ovo, diga se foi na manteiga ou sem nada. Se você pesou, corrija as gramas ao lado de cada item.</p>
 <div class="pe" style="margin-top:0"><button type="button" class="b" data-a="fecha">Cancelar</button><button class="b p">Salvar</button></div></form>`);
 document.querySelector('#dlg select[name=r]')?.addEventListener('change',()=>{esc1.mexeu=true;escTotal()});escPrevia();
}
// Aba Cardápio: o que já foi comido hoje, antes da sugestão do mês
function cartaoComiHoje(){
 const od=c=>(Object.values(L.REFEICOES).indexOf(c.n)+6)%6,l=(dia(D).comida||[]).map((c,i)=>({...c,i})).sort((a,b)=>od(a)-od(b)),m=meta(),kc=soma(D,'k'); // na ordem do dia; fora do cardápio por último
 return `<div class="card pilha"><div class="cab" style="margin:0"><h3>Comi hoje</h3><span class="mut peq num">${fmt(soma(D,'p'))} de ${fmt(m.prot)} g de proteína</span></div><div class="val num">${num('kcc',kc)} <small>de ${fmt(m.kcal)} kcal</small></div>${bar(kc,m.kcal,'#33a453')}
 <button class="b p g" data-a="escreve">${MIC}Falar ou escrever o que comi</button>
 ${l.length?`<ul class="linhas">${l.map(c=>`<li><span><b>${esc(c.n||L.REFEICOES[c.r]||'Fora do cardápio')}</b><br><span class="mut peq num">${fmt(c.k||0)} kcal, ${fmt(c.p||0)} g prot.</span></span>${c.t?`<button class="b t m" data-a="escreveMuda" data-v="${c.i}">Mudar</button>`:''}<button class="b t r m" data-a="comidaTira" data-v="${c.i}">Remover</button></li>`).join('')}</ul>`:'<p class="mut peq">Conte do seu jeito, até o dia inteiro de uma vez. O app calcula as calorias e mostra antes de salvar.</p>'}</div>`;
}
function cartaoComida(){
 const x=dia(D),m=meta(),kc=soma(D,'k'),pr=soma(D,'p'),pd=planoDia(D),ks=pd?pd.ref.map(r=>r.k):[],extra=(x.comida||[]).map((c,i)=>({...c,i})).filter(c=>!ks.includes(c.r));
 return `<div class="card pilha"><div class="cab"><h3>${disco('prot')}Alimentação</h3></div>
  <div class="duas">${anel('kc',kc,m.kcal,'#33a453','kcal')}${anel('pr',pr,m.prot,'var(--amar)','g de proteína')}</div>
  ${saldoTxt()}<button class="b" data-a="escreve">${MIC}Falar ou escrever o que comi</button>
  ${pd?`<ul class="linhas refs">${pd.ref.map(r=>{const c=comeu(D,r.k);return `<li><details><summary><span><b>${r.n}</b><br><span class="mut peq num">${fmt(c?c.k:r.kcal)} kcal, ${fmt(c?c.p:r.p)} g de proteína</span></span></summary><p class="peq" style="padding-bottom:8px">${c?.t?itensMeus(c):itensTxt(r)}</p><button class="b t m" data-a="${c?.t?'escreveMuda':'escreve'}" data-v="${c?.t?x.comida.indexOf(c):r.k}">${c?.t?'Mudar':'Comi diferente'}</button></details><button class="ck" data-a="comi" data-v="${r.k}" aria-pressed="${!!c}" aria-label="Comi: ${r.n}">${okS}</button></li>`}).join('')}</ul>`:`<p>Escolha os alimentos que você come e o app monta o cardápio do mês.</p><a class="b p" style="text-decoration:none" href="#cardapio">Montar cardápio</a>`}
  <details><summary>${pd?'Já sei as calorias':'Somar calorias à mão'}</summary><form class="lin" data-f="comida" style="align-items:flex-end;flex-wrap:nowrap"><label style="flex:1">Calorias<input name="k" inputmode="numeric" autocomplete="off"></label><label style="flex:1">Proteína (g)<input name="p" inputmode="numeric" autocomplete="off"></label><button class="b" style="min-height:48px">Somar</button></form></details>
  ${extra.length?`<ul class="linhas">${extra.map(c=>`<li><span class="num">${esc(c.n||'Fora do cardápio')}: ${fmt(c.k||0)} kcal, ${fmt(c.p||0)} g</span>${c.t?`<button class="b t m" data-a="escreveMuda" data-v="${c.i}">Mudar</button>`:''}<button class="b t r m" data-a="comidaTira" data-v="${c.i}">Remover</button></li>`).join('')}</ul>`:''}</div>`;
}
const bar=(v,t,c)=>`<div class="med"><i style="--w:${Math.min(100,v/t*100)}%;--c:${c}"></i></div>`;
let diaC=null,escolhe=null;
function vCardapio(){
 const mes=mesDe(hoje());
 if(escolhe||!plano(hoje())){
  const s=escolhe||(escolhe=new Set(selAl())),falta=L.faltaGrupo([...s],refOp());
  return `<div class="pilha"><p>Marque o que você come e consegue comprar. O app usa só estes alimentos.</p><div class="lin"><button class="b" data-a="alComuns">Marcar os mais comuns</button>${intenso()?'<button class="b" data-a="alIntenso">Marcar ovo, frango e salada</button>':''}${s.size?'<button class="b t" data-a="alLimpa">Desmarcar todos</button>':''}</div>
  ${Object.entries(L.GRUPOS).map(([g,n])=>{const l=L.ALIMENTOS.filter(a=>a.g===g),q=l.filter(a=>s.has(a.id)).length;return `<div class="card pilha"><div class="cab" style="margin:0"><h3>${n}</h3><span class="mut peq">${q?q+' marcado'+(q>1?'s':''):falta.includes(g)?'marque pelo menos 1':'opcional'}</span></div><div class="chips">${l.map(a=>`<button class="chip" data-a="al" data-v="${a.id}" aria-pressed="${s.has(a.id)}">${a.n}</button>`).join('')}</div></div>`}).join('')}
  <p class="mut peq">Com 2 ou 3 opções em cada grupo, a semana fica mais variada. Se você tem alergia, diabetes, doença renal ou outra condição de saúde, monte o cardápio com um nutricionista.</p>
  <div class="lin fixo"><button class="b p g" data-a="alSalva">Montar cardápio</button>${plano(hoje())?'<button class="b" style="min-height:54px" data-a="alCancela">Cancelar</button>':''}</div></div>`;
 }
 const c=plano(hoje()),i=diaC??(L.dow(hoje())+6)%7,d=c.dias[i],m=meta(),novoMes=conf().alim.mes!==mes;
 return `<div class="pilha">${novoMes?`<div class="card pilha"><h3>${nomeMes(mes)} começou</h3><p>Quer manter os mesmos alimentos neste mês?</p><div class="lin"><button class="b p" data-a="alMantem">Manter</button><button class="b" data-a="alEscolhe">Rever alimentos</button></div></div>`:''}
 ${cartaoComiHoje()}<div><h2>Sugestão de ${nomeMes(mes).toLowerCase()}</h2><p class="mut">${d.ref.length} refeições por dia, pela estratégia ${L.ESTRATEGIAS[estr()].n}. A mesma semana se repete até o fim do mês.</p></div>
 <div class="chips sete" role="group" aria-label="Dia da semana">${c.dias.map((_,j)=>`<button class="chip" data-a="diaC" data-v="${j}" aria-pressed="${j===i}">${DIAS[(j+1)%7]}</button>`).join('')}</div>
 ${c.avisos.map(a=>`<div class="card"><p>${a}</p></div>`).join('')}
 <div class="grade">${d.ref.map(r=>`<div class="card"><div class="cab"><h3>${r.n}</h3><span class="mut peq num">${fmt(r.kcal)} kcal, ${r.p} g prot.</span></div><ul class="linhas">${r.itens.map(x=>`<li><span>${x.n}${x.est?' *':''}</span><b class="num" style="text-align:right">${x.q}</b></li>`).join('')}</ul></div>`).join('')}</div>
 <div class="card"><ul class="linhas"><li><span>Calorias do dia</span><b class="num">${fmt(d.kcal)} de ${fmt(m.kcal)}</b></li><li><span>Proteína do dia</span><b class="num">${d.p} de ${m.prot} g</b></li></ul></div>
 <div class="card"><div class="cab" style="margin:0"><h3>Refeições</h3></div><label class="lig">Café da manhã<input type="checkbox" data-c="refop:semCafe" ${refOp().semCafe?'':'checked'}></label>${L.PARTES[L.ESTRATEGIAS[estr()].ref].lanche?`<label class="lig">Lanche da tarde só com fruta<input type="checkbox" data-c="refop:lancheFruta" ${refOp().lancheFruta?'checked':''}></label>`:''}<p class="mut peq">As calorias do dia continuam as mesmas e se dividem entre as outras refeições.</p></div>
 <button class="b" data-a="alEscolhe">Mudar alimentos</button>
 <p class="mut peq">${intenso()?'Salada de folhas é à vontade; o que pesa é o azeite. ':''}Pesos dos alimentos já prontos. Valores da tabela TACO (Unicamp)${d.ref.some(r=>r.itens.some(x=>x.est))?'. Os itens com * são estimativas: confira o rótulo do seu':''}. É uma estimativa geral e não substitui um nutricionista.</p></div>`;
}
function vHoje(){
 const m=meta(),ag=dia(D).agua||0;
 const um=Object.keys(porData('m_')).sort().pop(),falta=um?14-L.diff(hoje(),um):0;
 return `<div class="grade">${cartaoTreino()}
 ${cartaoIntenso()}
 <div class="card pilha tanque ${ag>=m.agua?'cheio':''}" style="--p:${Math.min(1,ag/m.agua).toFixed(3)}"><div class="onda" aria-hidden="true"><svg viewBox="0 0 1200 40" preserveAspectRatio="none"><path d="M0 20q75-20 150 0t150 0 150 0 150 0 150 0 150 0 150 0 150 0V40H0z"/></svg></div><div class="cab"><h3>${disco('agua')}Água</h3>${ag?'<button class="b t m" data-a="aguaDesfaz">Tirar último copo</button>':''}</div>
  <div class="val num">${num('agua',ag,'l')} <small>de ${fmt(m.agua/1000,1)} L</small></div>
  <div class="lin">${[200,300,500].map(v=>`<button class="b" style="flex:1" data-a="agua" data-v="${v}">+${v} ml</button>`).join('')}</div></div>
 ${cartaoBal()}
 ${cartaoComida()}
 <div class="card pilha"><div class="cab"><h3>Medidas do corpo</h3></div><p class="mut">${!um?'Nenhuma medida ainda. A cintura é a que mais ajuda a avaliar a recomposição.':falta>0?`Última em ${dcurta(um)}. A próxima é em ${falta} dia${falta>1?'s':''}.`:`Última em ${dcurta(um)}. Já dá para medir de novo.`}</p><button class="b" data-a="medir">Registrar medidas</button></div></div>`;
}

/* ---------- Treino ---------- */
const un=e=>e.u==='seg'?'s':'';
const serieTxt=x=>`${x.kg?fmt(x.kg,2)+' kg × ':''}${x.r}`;
const faixa=e=>`${e.min} a ${e.max} ${e.u==='seg'?'segundos':'repetições'}`;
function sugTxt(e,s){
 return {novo:e.pc?`Faça ${faixa(e)}.`:`Primeira vez: escolha uma carga em que ainda sobrem 2 ou 3 repetições.`,
  sobe:`Suba para ${fmt(s.kg,2)} kg. Você completou ${e.max} em todas as séries com ${fmt(s.de,2)} kg.`,
  desce:`Baixe para ${fmt(s.kg,2)} kg e volte a fazer pelo menos ${e.min}.`,
  volta:`Faz mais de 3 semanas. Volte com ${fmt(s.kg,2)} kg.`,
  dificil:`Você chegou a ${e.max} em todas as séries. Use uma variação mais difícil ou acrescente carga.`,
  mantem:`${s.kg?`Fique em ${fmt(s.kg,2)} kg e tente`:'Tente'} ${s.r}${e.u==='seg'?' segundos':' repetições'} ou mais.`}[s.tipo];
}
function nova(k,data){
 const t=ficha().find(t=>t.k===k),w=semanaN(),ss=sessoes(),id=uid('s');
 const s={k,data,ini:Date.now(),st:'aberta',min:null};
 if(data!==hoje())s.retro=1;
 if(t.t==='cardio'){s.t='cardio';s.passos=L.roteiroCardio(t,estr(),w).passos;s.alvo=L.roteiroCardio(t,estr(),w).min}
 else{s.alvo=L.faseDe(estr(),w).fim;s.ex=t.ex.map((e,i)=>{const g=L.sugestao(ss,e,data);return {...e,sug:g,s:Array.from({length:L.nSeries(estr(),w,i,e.id)},()=>({kg:g.kg,r:g.r,ok:0}))}})}
 grava(id,s);return id;
}
const okS='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
const semTxt=f=>f.ate?f.de===f.ate?`semana ${f.de}`:`semanas ${f.de} a ${f.ate}`:`da semana ${f.de} até ${intenso()?'o fim':'a meta'}`;
function cartaoFase(){
 const w=semanaN(),f=L.faseDe(estr(),w),fs=L.FASES[estr()];if(!fs)return '';
 const px=fs[f.i+1];
 return `<div class="card pilha"><div class="cab" style="margin:0"><h2>${f.n}</h2><span class="mut peq">${antes(hoje())?`Começa em ${dcurta(conf().desde)}`:`Fase ${f.i+1} de ${f.total}, semana ${w}`}</span></div>
 <div class="fases" aria-hidden="true">${fs.map((_,i)=>`<i class="${i<=f.i?'on':''}"></i>`).join('')}</div>
 <p>${f.leve?'Esta é uma semana leve: 2 séries, mesma carga e cardio mais curto, para o corpo recuperar.':f.d}</p>
 ${px?`<p class="mut peq">A próxima fase, ${px.n}, começa na semana ${px.de}.</p>`:''}
 <details><summary>Ver o plano completo</summary><ul class="linhas">${fs.map((x,i)=>`<li style="display:block"><b>${i+1}. ${x.n}</b> <span class="mut peq">${semTxt(x)}</span><br><span class="peq">${x.series} séries por exercício${intenso()&&x.de>1?' (4 nos principais de peito e costas)':''}, ${x.fim} min de ${intenso()?'esteira pela manhã nos dias de':'cardio no fim da'} musculação e ${x.cardio} min no dia de cardio${x.ritmo?', com trechos fortes':''}.</span></li>`).join('')}</ul><p class="mut peq">${intenso()?`A semana 5 é leve: 2 séries e mesma carga. No domingo, ${L.ESTEIRA_DOM} min de caminhada. O plano acaba em ${dcurta(prazo())} e o app volta sozinho ao ritmo normal.`:'A cada 8 semanas há uma semana leve.'}</p></details></div>`;
}
/* ---------- meta de peso ---------- */
const mesAno=d=>MESES[+d.slice(5,7)-1].toLowerCase()+' de '+d.slice(0,4);
const pesagens=()=>Object.entries(porData('d_')).filter(([,x])=>x.peso).map(([d,x])=>({d,v:x.peso})).sort((a,b)=>a.d<b.d?-1:1);
function prevTxt(alvo){
 const p=L.previsao({peso:pesoAtual(),alvo,pesos:pesagens(),hoje:hoje()});
 if(p.parado)return 'Nas últimas 4 semanas o peso não andou na direção da meta. Veja a revisão logo abaixo.';
 if(!p.sem)return '';
 if(p.real)return `No seu ritmo atual, de ${fmt(Math.abs(p.ritmo),1)} kg por semana, você chega por volta de ${mesAno(p.datas[0])}.`;
 const [a,b]=p.datas.map(mesAno);return `Em um ritmo saudável, leva de ${p.sem[0]} a ${p.sem[1]} semanas: ${a===b?`por volta de ${a}`:`entre ${a.slice(-4)===b.slice(-4)?a.slice(0,-8):a} e ${b}`}. Com 3 semanas de pesagens, a previsão passa a usar o seu ritmo real.`;
}
function projTxt(){
 const a=conf().alvo,pz=prazo(),n=L.diff(pz,hoje()),pr=L.previsao({peso:pesoAtual(),alvo:a.peso,pesos:pesagens(),hoje:hoje()});
 const [x,y]=pr.real||pr.parado?[1.1,.8].map(k=>Math.round((pesoAtual()+Math.min(0,pr.ritmo)*n/7*k)*2)/2):L.projecao(perfil(),meta().kcal,conf().desde,pz,antes(hoje())?conf().desde:hoje());
 return `<p><b>Prazo: ${dcurta(pz)}</b>, faltam ${n} dias.</p><p>${x<=a.peso?`${pr.real?'No seu ritmo atual':'Cumprindo tudo'}, dá para chegar a ${fmt(a.peso,1)} kg no prazo.`:`A estimativa para essa data é ficar entre ${fmt(x,1)} e ${fmt(y,1)} kg${pr.real?', pelo seu ritmo atual':', conforme o quanto você cumprir'}. O que faltar para ${fmt(a.peso,1)} vem depois, em ritmo normal.`}</p>`;
}
function vConferencia(){
 const c=L.conferencia({dias:porData('d_'),ss:sessoes(),ids:ficha().flatMap(t=>t.ex.map(e=>e.id)),desde:conf().desde,hoje:hoje()});
 const al='<p class="mut peq">Pare e procure um médico se sentir tontura, palpitação, desmaio ou fraqueza forte.</p>';
 if(c.falta)return `<div class="card pilha"><p>A primeira conferência é em <b>${c.falta} dia${c.falta>1?'s':''}</b>, porque no começo sai muita água e o número engana. Pese-se de manhã, pelo menos 3 vezes por semana.</p>${al}</div>`;
 const pode=c.ajuste&&L.diff(hoje(),conf().revDesde||conf().desde)>=7;
 return `<div class="card pilha"><h3>${c.titulo}</h3><p>${c.texto}</p>${c.semDados?'':`<ul class="linhas"><li><span>Peso médio, semana passada e esta</span><b class="num">${fmt(c.de,1)} para ${fmt(c.para,1)} kg</b></li><li><span>Cargas</span><b class="num">${c.carga===null?'sem dados':Math.abs(c.carga)<.5?'iguais':(c.carga>0?'+':'−')+fmt(Math.abs(c.carga),1)+'%'}</b></li></ul>`}
 ${pode?`<button class="b p" data-a="maisComida">Mudar para ${fmt(meta().kcal+150)} kcal</button>`:c.ajuste?`<p class="mut peq">As calorias já subiram em ${dcurta(conf().revDesde)}. Espere completar uma semana.</p>`:''}${al}</div>`;
}
// Passou do prazo: sai do corte forte sozinho.
function fimIntensivo(){
 if(!intenso()||hoje()<=prazo()||!conf().perfil)return;
 const pz=prazo(),a=conf().alvo,chegou=a&&pesoAtual()<=a.peso+.2,v=chegou?'recomp':'gordura',m=mts(v);
 salvaConf({estr:v,metas:soMetas(m),pesoMetas:pesoAtual(),desde:hoje(),revDesde:hoje(),fimInt:pz,prazoInt:null});pinta();
 abre(`<h2>O intensivo acabou</h2><p style="margin:8px 0">Você está com ${fmt(pesoAtual(),1)} kg${a?`. Começou com ${fmt(a.de,1)}`:''}. ${chegou?'Meta alcançada. Agora o plano é Recomposição, para manter o peso e ganhar músculo.':'Agora o plano é Perder gordura, em ritmo normal, até a meta.'}</p><p>Suas metas subiram. É normal o peso voltar 1 ou 2 kg nos primeiros dias, porque é água.</p>${metasTxt(m)}<div class="pe"><button class="b p" data-a="fecha">Entendi</button></div>`);
}
function cartaoMeta(){
 const a=conf().alvo,p=pesoAtual();
 if(!a)return `<div class="card pilha"><p>Defina onde quer chegar. O app sugere a estratégia, calcula o prazo e acompanha o caminho.</p><button class="b p" data-a="metaPeso">Definir meta de peso</button></div>`;
 const perde=a.peso<a.de,falta=perde?p-a.peso:a.peso-p,feito=perde?a.de-p:p-a.de,mc=L.marcos(a.de,a.peso),px=mc.find(m=>perde?p>m:p<m);
 if(falta<.05)return `<div class="card pilha"><h2>Você chegou a ${fmt(a.peso,1)} kg</h2><p>Agora o trabalho é manter. Em Mudar estratégia, a Recomposição sobe as calorias para perto do seu gasto e mantém o treino.</p><button class="b" data-a="metaPeso">Definir outra meta</button></div>`;
 return `<div class="card pilha"><div class="val num">${fmt(p,1)} <small>kg, faltam ${fmt(falta,1)} kg para ${fmt(a.peso,1)}</small></div>${bar(Math.max(0,feito),Math.abs(a.de-a.peso),'var(--verm)')}
 <ul class="linhas"><li><span>${a.em>hoje()?'Começa':'Começou'} em ${dcurta(a.em)}</span><b class="num">${fmt(a.de,1)} kg</b></li><li><span>${perde?'Já perdeu':'Já ganhou'}</span><b class="num">${fmt(Math.max(0,feito),1)} kg</b></li>${px!==a.peso?`<li><span>Próxima parada</span><b class="num">${fmt(px,1)} kg</b></li>`:''}</ul>
 ${intenso()?projTxt():`<p>${prevTxt(a.peso)}</p>`}
 ${!intenso()&&conf().pesoMetas&&Math.abs(conf().pesoMetas-p)>=3?`<p>Seu peso mudou ${fmt(Math.abs(conf().pesoMetas-p),1)} kg desde o último cálculo das metas.</p><button class="b p" data-a="recalc">Recalcular calorias e proteína</button>`:''}
 <button class="b" data-a="metaPeso">Mudar meta</button></div>`;
}
/* ---------- guia dos exercícios ---------- */
const GUIA=window.GUIA||{},LARGOS=new Set(['leg-press','mesa-flexora','remada-baixa','remada-maquina','elevacao-quadril','abdominal','abdominal-infra','crucifixo-inverso']);
const desenho=(k,n,alt)=>`<span class="des" role="img" aria-label="${esc(alt)}" style="--i:url('guia/${GUIA[k].d||k}-${n}.webp')"></span>`;
const listaT=a=>a.map(x=>`<li>${esc(x)}</li>`).join('');
function dlgGuia(k,nome){
 const g=GUIA[k];if(!g)return;const t=ficha().find(t=>t.ex.some(e=>e.id===k)),i=t?t.ex.findIndex(e=>e.id===k):-1,e=t?.ex[i],com=t?t.ex.filter(x=>GUIA[x.id]):[],p=com.findIndex(x=>x.id===k),n=nome||e?.n||'';
 abre(`<div class="pilha guia"><div><h2>${esc(n)}</h2><p class="mut">${esc(g.m)}</p></div>
 ${g.l.length?`<div class="cena ${g.l.length===1?'uma':LARGOS.has(k)?'larga':''}">${g.l.map((l,j)=>`<figure>${desenho(k,j+1,`${n}: ${l}`)}<figcaption>${g.l.length>1?`${j+1}. `:''}${esc(l)}</figcaption></figure>`).join('')}</div>`:''}${g.o?`<p class="mut peq">${esc(g.o)}</p>`:''}
 ${e?`<p class="peq">Na sua ficha: ${faixa(e)}, com ${mmss(e.desc)} de descanso.</p>`:''}
 <div><h3>Como fazer</h3><ol>${listaT(g.c)}</ol></div><div><h3>Evite</h3><ul>${listaT(g.e)}</ul></div><div><h3>Onde você deve sentir</h3><p>${esc(g.s)}</p></div></div>
 <div class="pe">${!aberta()&&com.length>1?`<button class="b" data-a="guia" data-v="${com[(p+1)%com.length].id}">Próximo</button>`:''}<button class="b p" data-a="fecha">Entendi</button></div>`);
}
function dlgMusculo(){
 const m=meta(),refs=planoDia(hoje())?.ref.length,kg=pesoAtual()*.01;
 const x=[['Mantenha a carga','É o ponto mais importante. O peso alto avisa o corpo que o músculo ainda é necessário. Se o cansaço apertar, faça uma série a menos, mas não troque por halteres leves.'],
 ['Pare perto do limite','Termine cada série quando sobrarem 1 ou 2 repetições. Ir até falhar em tudo só atrasa a recuperação.'],
 [`Coma ${fmt(m.prot)} g de proteína por dia`,`${refs&&refs<4?'Como você faz poucas refeições, capriche no almoço e no jantar: é neles que entra quase toda a proteína. ':''}Frango, ovo, carne magra, peixe e iogurte resolvem.`],
 [`Não coma menos que ${fmt(m.kcal)} kcal`,'Cortar mais que isso acelera a balança, mas a parte extra vem do músculo e da energia para treinar.'],
 [`Perca até ${fmt(kg,1)} kg por semana`,'Esse é cerca de 1% do seu peso. Na primeira semana cai mais por causa da água. Depois disso, mais rápido que o limite é sinal de alerta.'],
 intenso()?['Esteira de manhã, musculação em outro horário','Separadas, você chega com mais força na musculação. Mantenha a esteira em ritmo de conversa e beba água antes. Se sentir tontura, pare e coma uma fruta.']:['Musculação antes, cardio depois','Assim você usa a força onde ela importa. O cardio fica em ritmo de conversa, para não roubar a recuperação.'],
 ['Dê 48 horas para cada músculo','A ficha já alterna peito, costas e perna. Se pular a ordem, não treine o mesmo músculo em dias seguidos.'],
 ['Durma de 7 a 9 horas','É dormindo que o músculo se recupera. Pouco sono aumenta a fome e derruba a força.']];
 abre(`<div class="pilha guia"><h2>Como não perder músculo</h2><p>Comendo menos, o corpo pode usar gordura ou músculo como energia. Estes pontos fazem ele escolher a gordura.</p><ol class="regras">${x.map(([a,b])=>`<li><b>${esc(a)}</b><p>${esc(b)}</p></li>`).join('')}</ol>
 <div><h3>Sinais de que algo está errado</h3><ul>${listaT(['As cargas caem em dois treinos seguidos do mesmo tipo.','O peso desce rápido por duas semanas seguidas.','Você sente fraqueza, tontura ou cansaço que não passa com descanso.'])}</ul><p style="margin-top:8px">${intenso()?'A conferência da semana, em Estratégia, compara seu peso e suas cargas e avisa quando for hora de comer mais.':'Se acontecer, coma um pouco mais por uma semana e veja se a força volta.'} Com tontura ou fraqueza forte, pare e procure um médico.</p></div></div><div class="pe"><button class="b p" data-a="fecha">Entendi</button></div>`);
}
function cartaoGuia(){
 const ts=ficha().map(t=>({n:t.n,ex:t.ex.filter(e=>GUIA[e.id])})).filter(t=>t.ex.length);
 return `<h2 class="titulo">Como fazer cada exercício</h2><button class="destaque" data-a="musculo"><b>Como não perder músculo</b><span>Carga, proteína, descanso e os sinais de alerta</span></button>
 <div class="card">${ts.map((t,i)=>`<details ${i?'':'open'} data-key="g${i}"><summary>${esc(t.n)}</summary><div class="gal">${t.ex.map(e=>`<button data-a="guia" data-v="${e.id}">${desenho(e.id,GUIA[e.id].l.length,'')}<span>${esc(e.n)}</span></button>`).join('')}</div></details>`).join('')}
 <details data-key="gc"><summary>Esteira</summary><button class="b" style="margin:4px 0 10px" data-a="guia" data-v="esteira">Como fazer a esteira</button></details>
 <p class="mut peq">Desenhos: <a href="https://github.com/everkinetic/data" target="_blank" rel="noopener">Everkinetic</a>. Prancha: utkb, em <a href="https://wger.de" target="_blank" rel="noopener">wger.de</a>. Licença <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br" target="_blank" rel="noopener">CC BY-SA 4.0</a>, com cores e tamanho adaptados.</p></div>`;
}
function vTreino(){
 const s=aberta();
 if(!s){
  const f=L.fila(ficha(),sessoes()),h=sessoes().filter(x=>x.st!=='aberta').sort((a,b)=>b.fim-a.fim);
  return `${cartaoFase()}<h2 class="titulo">Sua fila de treinos</h2><div class="card"><ul class="linhas">${f.map((t,i)=>`<li><button class="b t" style="padding-left:0;text-align:left;display:block" data-a="verFicha" data-v="${t.k}"><b>${esc(t.n)}</b></button><span class="mut peq" style="flex:1;text-align:right">${duracao(t)} min</span><button class="b m ${i?'':'p'}" data-a="comecar" data-v="${t.k}">Começar</button></li>`).join('')||'<li>A ficha está vazia. Adicione treinos em Estratégia.</li>'}</ul></div>
  ${cartaoGuia()}
  <h2 class="titulo">Últimos treinos</h2><div class="card">${h.length?`<ul class="linhas">${h.slice(0,20).map(x=>`<li><span><b>${esc(nomeT(x.k))}</b><br><span class="mut peq">${dlonga(x.data)}${x.st==='pulada'?', pulado':x.dur?`, ${x.dur} min`:''}</span></span><button class="b m" data-a="verSessao" data-v="${x.id}">Ver</button></li>`).join('')}</ul>`:'<p class="mut">Os treinos concluídos aparecem aqui.</p>'}</div>`;
 }
 const feito=(s.ex||[]).flatMap(e=>e.s).filter(x=>x.ok).length,tot=(s.ex||[]).flatMap(e=>e.s).length;
 return `<div class="pilha"><div class="prog"><div class="cab" style="margin:0"><h2>${esc(nomeT(s.k))}</h2><span class="num mut" id="crono"></span></div>${s.ex?bar(feito,tot,'var(--verm)'):''}</div>
 ${s.ex?`<p class="mut">${feito} de ${tot} séries feitas${s.retro||s.data!==hoje()?`, treino de ${dlonga(s.data).toLowerCase()}`:''}</p>
 <p class="mut peq">Aqueça 5 min e faça uma série leve antes do primeiro exercício.</p>
 <div class="grade">${s.ex.map((e,i)=>{const u=L.historico(sessoes(),e.id).pop();
  return `<div class="card exe ${e.s.length&&e.s.every(x=>x.ok)?'fim':''}" data-key="${e.id}"><div class="exc">${GUIA[e.id]?`<button class="mini" data-a="guia" data-v="${e.id}" aria-label="Como fazer: ${esc(e.n)}">${desenho(e.id,GUIA[e.id].l.length,'')}<span>Como fazer</span></button>`:''}<h3>${esc(e.n)}</h3></div><p class="sug">${sugTxt(e,e.sug)}</p>${e.dica?`<p class="dica mut peq">${esc(e.dica)}</p>`:''}
  ${u?`<p class="mut peq num">Última vez, ${dcurta(u.data)}: ${u.s.map(serieTxt).join(', ')}${un(e)}</p>`:''}
  <p class="mut peq">${faixa(e)}, ${mmss(e.desc)} de descanso</p><div class="ser h"><span></span><span>${e.pc?'kg (opcional)':'kg'}</span><span>${e.u==='seg'?'Segundos':'Repetições'}</span><span></span></div>
  ${e.s.map((x,j)=>`<div class="ser ${x.ok?'ok':''}"><b class="mut">${j+1}</b>${inp(`ser:${i}:${j}:kg`,fmt(x.kg,2),{al:`Carga da série ${j+1}, ${e.n}`})}${inp(`ser:${i}:${j}:r`,x.r??'',{int:1,al:`${e.u==='seg'?'Segundos':'Repetições'} da série ${j+1}, ${e.n}`})}<button class="ck" data-a="serie" data-v="${i}:${j}" aria-pressed="${!!x.ok}" aria-label="Série ${j+1} de ${esc(e.n)} feita">${okS}</button></div>`).join('')}
  <div class="lin" style="margin-top:6px"><button class="b t m" data-a="serMais" data-v="${i}">Mais uma série</button>${e.s.length>1&&!e.s[e.s.length-1].ok?`<button class="b t m" data-a="serMenos" data-v="${i}">Menos uma</button>`:''}</div></div>`}).join('')}
 </div>${intenso()?'':`<div class="card pilha"><h3>Cardio no fim</h3><p class="mut">${s.alvo} min em ritmo leve.</p><label>Minutos feitos${inp('cardio',s.min??'',{int:1,ph:String(s.alvo)})}</label></div>`}`
 :`<div class="card pilha"><ol style="margin:0;padding-left:20px">${s.passos.map(p=>`<li style="padding:5px 0">${p}</li>`).join('')}</ol><label>Minutos feitos${inp('cardio',s.min??'',{int:1,ph:String(s.alvo)})}</label></div>`}
 <div class="lin"><button class="b p g" data-a="concluir">Concluir treino</button></div><button class="b t r" data-a="descartar">Descartar este treino</button></div>`;
}
let fimDesc=0,tocou=true,trava=null;
let descTot=1;
function descanso(s){descTot=s;fimDesc=Date.now()+s*1000;tocou=false;tique()}
function tique(){
 const r=(fimDesc-Date.now())/1000,on=r>0;
 $('desca').hidden=!on;$('toast').classList.toggle('alto',on);$('tela').classList.toggle('desc',on);if(on){$('descaT').textContent=mmss(Math.ceil(r));descTot=Math.max(descTot,r);$('desca').style.setProperty('--r',(r/descTot).toFixed(3))}
 if(!on&&!tocou){tocou=true;if(r>-5){som('desc');navigator.vibrate?.([200,100,200])}}
 const s=aberta(),c=$('crono');if(s&&c)c.textContent=s.retro||Date.now()-s.ini>144e5?'':mmss((Date.now()-s.ini)/1000);
}
async function tela(){ // mantém a tela acesa durante o treino
 try{if(aberta()&&document.visibilityState==='visible'){if(!trava||trava.released)trava=await navigator.wakeLock?.request('screen')}else{await trava?.release();trava=null}}catch(e){}
}
function festa(){
 const c=['var(--verm)','#2f80d8','var(--amar)','#33a453'],h=[92,78,64,50],l=c.map((x,i)=>`<div class="pl on nova" style="--h:${h[i]}px;--c:${x};--d:${150+i*130}ms"></div>`).join('');
 return `<div class="festa" aria-hidden="true">${[...Array(26)].map((_,i)=>`<i style="--x:${(i*37%100)}%;--c:${c[i%4]};--d:${500+i*41%500}ms;--g:${(i*83%360)}deg;--v:${1100+i*67%800}ms"></i>`).join('')}<div class="barra"><div class="lado e">${l}</div><div class="pino"></div><div class="lado d">${l}</div></div></div>`;
}
function concluir(certo){
 const s=aberta(),ok=(s.ex||[]).flatMap(e=>e.s).filter(x=>x.ok).length,tot=(s.ex||[]).flatMap(e=>e.s).length;
 if(s.ex?!ok:!s.min){toast(s.ex?'Marque pelo menos uma série feita.':'Anote quantos minutos você fez.');return}
 if(ok<tot&&!certo){abre(`<h2>Concluir mesmo assim?</h2><p style="margin-top:10px">Faltam ${tot-ok} das ${tot} séries. As que não foram marcadas não contam na evolução.</p><div class="pe"><button class="b" data-a="fecha">Voltar ao treino</button><button class="b p" data-a="concluirJa">Concluir</button></div>`);return}
 const {id,...d}=s,velho=s.data<hoje(),dur=Math.round((Date.now()-s.ini)/6e4);
 Object.assign(d,{st:'feita',fim:velho?new Date(s.data+'T20:00:00').getTime():Date.now()});if(!s.retro&&dur<=240)d.dur=Math.max(1,dur);
 grava(id,d);fimDesc=0;tocou=true;tela();
 const vol=(s.ex||[]).flatMap(e=>e.s).reduce((a,x)=>a+(x.ok?(x.kg||0)*(x.r||0):0),0);
 const sobe=(s.ex||[]).map(e=>[e,L.sugestao(sessoes(),e,hoje())]).filter(([e,g])=>g.tipo==='sobe'&&e.s.some(x=>x.ok));
 D=velho?s.data:hoje();location.hash='hoje';pinta();som('fim');
 abre(`${festa()}<h2>${esc(nomeT(s.k))} concluído</h2><div class="duas" style="margin:16px 0">${d.dur?`<div class="val num">${d.dur} <small>min</small></div>`:''}${s.ex?`<div class="val num">${ok} <small>séries</small></div>`:`<div class="val num">${s.min} <small>min de cardio</small></div>`}</div>${vol?`<p>Você levantou ${fmt(vol)} kg no total, somando todas as séries.</p>`:''}
 ${sobe.length?`<h3 style="margin:16px 0 4px">Na próxima, suba a carga</h3><ul class="linhas">${sobe.map(([e,g])=>`<li><span>${esc(e.n)}</span><b class="num" style="white-space:nowrap">${fmt(g.de,2)} para ${fmt(g.kg,2)} kg</b></li>`).join('')}</ul>`:''}<div class="pe"><button class="b p" data-a="fecha">Fechar</button></div>`);
}

/* ---------- Evolução ---------- */
let per=90,exSel='',balSel='imc',GR={};
const PER=[[30,'30 dias'],[90,'3 meses'],[365,'1 ano'],[0,'Tudo']];
function serie(p,k){const de=per?L.addDias(hoje(),-per+1):'0';return Object.entries(porData(p)).map(([d,x])=>[d,p==='d_'?bal(d).v:x]).filter(([d,x])=>Number.isFinite(x[k])&&d>=de).map(([d,x])=>({d,v:x[k]})).sort((a,b)=>a.d<b.d?-1:1)}
function cartaoG(id,tit,pts,u,o={}){
 if(!pts.length)return '';
 GR[id]={pts,u,tit,med:o.media?L.mediaMovel(o.todos||pts).filter(x=>x.d>=pts[0].d):null};
 const a=(GR[id].med||pts),v=a[a.length-1].v,dl=v-a[0].v;
 return `<div class="card pilha ${o.todo?'todo':''}" data-key="g-${id}"><div class="cab" style="margin:0"><h3>${esc(tit)}</h3>${pts.length>1?`<span class="mut peq num">${Math.abs(dl)<.05?'sem mudança':`${dl>0?'+':'−'}${fmt(Math.abs(dl),1)} ${u}`} no período</span>`:''}</div>
 ${pts.length>1?`${o.media?'<div class="legg"><span><i></i>Média de 7 dias</span><span><i class="c"></i>Pesagens</span></div>':''}<div class="gr" data-g="${id}"></div>`:`<div class="val num">${fmt(v,1)} <small>${u}</small></div><p class="mut peq">Com mais um registro, o gráfico aparece aqui.</p>`}
 <details><summary>Ver em tabela</summary><div class="tab"><table><tr><th>Data</th><th>${esc(tit)}${u?` (${u})`:''}</th>${o.media?'<th>Média 7 dias</th>':''}</tr>${pts.map((p,i)=>[p,GR[id].med?.[i]]).reverse().map(([p,m])=>`<tr class="num"><td>${dcurta(p.d)} ${p.d.slice(0,4)}</td><td>${fmt(p.v,1)}</td>${o.media?`<td>${fmt(m?.v,1)}</td>`:''}</tr>`).join('')}</table></div></details></div>`;
}
function escala(a,b){if(b-a<1e-9){a-=1;b+=1}const br=(b-a)/3,p=10**Math.floor(Math.log10(br)),s=[1,2,5,10].map(x=>x*p).find(x=>x>=br),r=[];for(let v=Math.floor(a/s)*s;;v+=s){r.push(+v.toFixed(6));if(v>=b-1e-9)break}return r}
function ligaGraficos(){
 document.querySelectorAll('[data-g]').forEach(el=>{
  const g=GR[el.dataset.g];if(!g)return;
  const W=Math.max(240,el.clientWidth),H=190,vs=g.pts.map(p=>p.v),tk=escala(Math.min(...vs),Math.max(...vs)),lo=tk[0],hi=tk[tk.length-1];
  const ln=g.med||g.pts,fv=fmt(ln[ln.length-1].v,1),e=Math.max(...tk.map(t=>fmt(t,1).length))*7+8,dr=fv.length*8+14,x0=L.dnum(g.pts[0].d),x1=L.dnum(g.pts[g.pts.length-1].d);
  const X=d=>e+(L.dnum(d)-x0)/(x1-x0||1)*(W-e-dr),Y=v=>12+(hi-v)/(hi-lo)*(H-40);
  g.X=X;g.Y=Y;g.W=W;
  const ds=[g.pts[0].d,...(W>300&&x1-x0>7?[L.addDias(g.pts[0].d,Math.round((x1-x0)/2))]:[]),g.pts[g.pts.length-1].d],u=ln[ln.length-1];
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" height="${H}" tabindex="0" role="img" aria-label="${esc(g.tit)}: de ${fmt(ln[0].v,1)} para ${fv} ${g.u}. Use as setas para ver cada dia.">
  ${tk.map(t=>`<line class="gl" x1="${e}" x2="${W-dr}" y1="${Y(t)}" y2="${Y(t)}"/><text x="${e-7}" y="${Y(t)+4}" text-anchor="end">${fmt(t,1)}</text>`).join('')}
  ${ds.map((d,i)=>`<text x="${X(d)}" y="${H-6}" text-anchor="${i===0?'start':i===ds.length-1?'end':'middle'}">${dcurta(d)}</text>`).join('')}
  ${g.med?g.pts.map(p=>`<circle class="cru" cx="${X(p.d)}" cy="${Y(p.v)}" r="3.500"/>`).join(''):''}
  <polyline class="ln" points="${ln.map(p=>X(p.d).toFixed(1)+','+Y(p.v).toFixed(1)).join(' ')}"/><circle class="pt" cx="${X(u.d)}" cy="${Y(u.v)}" r="5"/><text class="fimv" x="${X(u.d)+10}" y="${Y(u.v)+5}">${fv}</text>
  <g class="mov" hidden><line class="mira" y1="8" y2="${H-26}"/><circle class="pt" r="5"/></g></svg><div class="tip" hidden></div>`;
 });
}
function mira(el,i){
 const g=GR[el.dataset.g],ln=g.med||g.pts;i=L.clamp(i,0,g.pts.length-1);g.i=i;const p=ln[i],x=g.X(p.d),m=el.querySelector('.mov'),t=el.querySelector('.tip');
 m.removeAttribute('hidden');m.firstElementChild.setAttribute('x1',x);m.firstElementChild.setAttribute('x2',x);m.lastElementChild.setAttribute('cx',x);m.lastElementChild.setAttribute('cy',g.Y(p.v));
 t.hidden=false;t.replaceChildren();const b=document.createElement('b');b.textContent=`${fmt(p.v,1)} ${g.u}`;t.append(b,g.med?`Pesagem: ${fmt(g.pts[i].v,1)} ${g.u}, ${dcurta(p.d)}`:dcurta(p.d));
 t.style.left=L.clamp(x-t.offsetWidth/2,0,g.W-t.offsetWidth)+'px';
}
const some=el=>{el.querySelector('.mov')?.setAttribute('hidden','');const t=el.querySelector('.tip');if(t)t.hidden=true};
document.addEventListener('pointermove',e=>{const el=e.target.closest?.('[data-g]');document.querySelectorAll('[data-g]').forEach(x=>{if(x!==el&&!x.contains(document.activeElement))some(x)});if(!el)return;const g=GR[el.dataset.g],x=e.clientX-el.getBoundingClientRect().left;let m=0;g.pts.forEach((p,i)=>{if(Math.abs(g.X(p.d)-x)<Math.abs(g.X(g.pts[m].d)-x))m=i});mira(el,m)});
document.addEventListener('focusin',e=>{const el=e.target.closest?.('[data-g]');if(el)mira(el,GR[el.dataset.g].i??1e9)});
document.addEventListener('focusout',e=>{const el=e.target.closest?.('[data-g]');if(el)some(el)});
document.addEventListener('keydown',e=>{const el=e.target.closest?.('[data-g]');if(el&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();mira(el,(GR[el.dataset.g].i??0)+(e.key==='ArrowLeft'?-1:1))}});

function vEvolucao(){
 GR={};const m=meta(),dias=porData('d_'),ult=[...Array(7)].map((_,i)=>dias[L.addDias(hoje(),-i)]||{});
 const md=f=>L.media(ult.map(f).filter(v=>v>0)),s28=L.feitas(sessoes()).filter(s=>L.diff(hoje(),s.data)<28).length,alvo=(7-descansoDias().length)*4;
 const hab=[['Água',fmt(md(x=>x.agua)/1000,1),'L',m.agua/1000],['Proteína',fmt(md(x=>(x.comida||[]).reduce((a,c)=>a+(c.p||0),0))),'g',m.prot],['Calorias',fmt(md(x=>(x.comida||[]).reduce((a,c)=>a+(c.k||0),0))),'kcal',m.kcal]];
 const ids=new Map();for(const s of L.feitas(sessoes()).sort((a,b)=>a.fim-b.fim))for(const e of s.ex||[])if(e.s.some(x=>x.ok&&x.kg))ids.set(e.id,e.n);
 if(!ids.has(exSel))exSel=ids.keys().next().value||'';
 const de=per?L.addDias(hoje(),-per+1):'0',cg=exSel?L.historico(sessoes(),exSel).filter(h=>h.data>=de).map(h=>({d:h.data,v:Math.max(...h.s.map(x=>x.kg||0))})).filter(p=>p.v):[];
 const todos=Object.entries(dias).filter(([,x])=>x.peso).map(([d,x])=>({d,v:x.peso})).sort((a,b)=>a.d<b.d?-1:1);
 const corpo=cartaoG('peso','Peso',serie('d_','peso'),'kg',{media:1,todo:1,todos})+['gordura','musculo','visceral'].map(k=>cartaoG(k,B1[k].n,serie('d_',k),B1[k].u)).join('');
 const outros=BAL.filter(([k])=>!['peso','gordura','musculo','visceral'].includes(k)&&serie('d_',k).length);if(outros.length&&!outros.some(([k])=>k===balSel))balSel=outros[0][0];
 const outro=outros.length?`<div class="pilha" style="margin-top:12px"><label>Outro dado da balança<select data-c="balSel">${outros.map(([k,n,u])=>`<option value="${k}" ${k===balSel?'selected':''}>${n}${u?` (${u})`:''}</option>`).join('')}</select></label>${cartaoG('outro',B1[balSel].n,serie('d_',balSel),B1[balSel].u)}</div>`:'';
 const med=Object.entries(MEDIDAS).map(([k,n])=>cartaoG(k,n,serie('m_',k),'cm')).join('');
 return `<div class="chips" role="group" aria-label="Período">${PER.map(([k,n])=>`<button class="chip" data-a="per" data-v="${k}" aria-pressed="${per===k}">${n}</button>`).join('')}</div>
 <h2 class="titulo">Corpo</h2>${corpo?`<div class="grade">${corpo}</div>${outro}`:'<div class="card"><p>Nenhuma pesagem neste período. Registre o peso em Hoje e o gráfico aparece aqui.</p></div>'}
 <h2 class="titulo">Medidas</h2>${med?`<div class="grade">${med}</div>`:'<div class="card pilha"><p>Nenhuma medida neste período.</p><button class="b" data-a="medir">Registrar medidas</button></div>'}
 <h2 class="titulo">Cargas</h2>${ids.size?`<div class="pilha"><label>Exercício<select data-c="exSel">${[...ids].map(([k,n])=>`<option value="${esc(k)}" ${k===exSel?'selected':''}>${esc(n)}</option>`).join('')}</select></label>${cartaoG('carga','Maior carga do treino',cg,'kg')||'<div class="card"><p>Este exercício não foi feito no período escolhido.</p></div>'}</div>`:'<div class="card"><p>Conclua um treino com carga anotada para acompanhar cada exercício.</p></div>'}
 <h2 class="titulo">Hábitos</h2><div class="card pilha"><p><b>${s28} de ${alvo} treinos</b> nas últimas 4 semanas.</p><div class="tab" style="max-height:none"><table><tr><th>Média dos últimos 7 dias</th><th>Você</th><th>Meta</th></tr>${hab.map(([n,v,u,t])=>`<tr class="num"><td>${n}</td><td>${v&&v!=='0'?`<b>${v} ${u}</b>`:'sem registro'}</td><td>${fmt(t,1)} ${u}</td></tr>`).join('')}</table></div><p class="mut peq">Só entram na média os dias com registro.</p></div>`;
}

/* ---------- Estratégia ---------- */
const rev=()=>L.revisao({dias:porData('d_'),medidas:porData('m_'),ss:sessoes(),estr:estr(),desde:conf().revDesde||conf().desde,hoje:hoje(),porSemana:7-descansoDias().length,ids:ficha().flatMap(t=>t.ex.map(e=>e.id))});
const kcalNova=a=>Math.max(L.kcalMin(conf().perfil,estr()),meta().kcal+a);
function vRevisao(){
 const r=rev();
 if(r.falta)return `<div class="card"><p>A próxima revisão é em <b>${r.falta} dia${r.falta>1?'s':''}</b>. Ela compara peso, cintura e cargas e sugere manter ou ajustar as calorias.</p></div>`;
 const l=(n,o,u,d)=>`<li><span>${n}</span><b class="num">${o?`${fmt(o.de,d)} para ${fmt(o.para,d)} ${u}`:'sem dados'}</b></li>`;
 const muda=r.ajuste&&kcalNova(r.ajuste)!==meta().kcal;
 return `<div class="card pilha"><h3>${r.titulo}</h3><p>${r.texto}</p><ul class="linhas">${l('Peso médio',r.peso,'kg',1)}${l('Cintura',r.cintura,'cm',1)}<li><span>Força nos exercícios</span><b class="num">${r.carga===null?'sem dados':(r.carga>=0?'+':'−')+fmt(Math.abs(r.carga),1)+'%'}</b></li><li><span>Treinos feitos</span><b class="num">${Math.round(Math.min(1,r.presenca)*100)}%</b></li></ul>
 ${r.ajuste&&!muda?'<p class="mut peq">Sua meta já está no mínimo que o app aceita. Para baixar mais, fale com um nutricionista.</p>':''}
 ${r.semDados?'':`<div class="lin">${muda?`<button class="b p" data-a="revAplica" data-v="${r.ajuste}">Mudar para ${fmt(kcalNova(r.ajuste))} kcal</button>`:''}<button class="b" data-a="revMantem">Manter por mais 4 semanas</button></div>`}</div>`;
}
function vEstrategia(){
 const m=meta(),e=L.ESTRATEGIAS[estr()],c=conf(),p=perfil();
 const nm=(k,n,d)=>`<label>${n}${inp('meta:'+k,fmt(m[k],d),{int:!d})}</label>`;
 const tg=(k,n)=>`<label class="lig">${n}<input type="checkbox" data-c="pref:${k}" ${prefs[k]?'checked':''}></label>`;
 return `<h2 class="titulo">Meta de peso</h2>${cartaoMeta()}<h2 class="titulo">Estratégia atual</h2><div class="card pilha"><h2>${e.n}</h2><p>${e.d}</p><p class="mut">${antes(hoje())?`Começa em ${dcurta(c.desde)}. Na semana 1, são `:`Desde ${dcurta(c.desde)}. Semana ${semanaN()} de treino, `}${L.nSeries(estr(),semanaN(),9)} séries por exercício${L.nSeries(estr(),semanaN(),0,'supino-halter')>L.nSeries(estr(),semanaN(),9)?' e 4 nos principais de peito e costas':''}.</p><div class="lin"><button class="b" data-a="mudaEstr">Mudar estratégia</button>${podeMudarInicio()?'<button class="b" data-a="inicio">Mudar início</button>':''}</div></div>
 ${intenso()?`<h2 class="titulo">Conferência da semana</h2>${vConferencia()}`:`<h2 class="titulo">Revisão de 4 semanas</h2>${vRevisao()}`}
 <h2 class="titulo">Metas do dia</h2><div class="card pilha"><div class="campos">${nm('kcal','Calorias')}${nm('prot','Proteína (g)')}${nm('agua','Água (ml)')}</div><button class="b" data-a="recalc">Recalcular pelo peso atual</button><p class="mut peq">São estimativas gerais e não substituem um nutricionista ou médico.</p></div>
 <h2 class="titulo">Ficha</h2><div class="card pilha"><ul class="linhas">${ficha().map(t=>`<li><span><b>${esc(t.n)}</b><br><span class="mut peq">${t.t==='cardio'?'Cardio':(t.d?t.d+'. ':'')+t.ex.length+' exercícios'}</span></span>${t.t==='cardio'?'':`<button class="b m" data-a="editaT" data-v="${t.k}">Editar</button>`}</li>`).join('')}</ul>
  <div><p class="mut peq" style="margin-bottom:6px">Dias de descanso</p><div class="chips">${[1,2,3,4,5,6,0].map(d=>`<button class="chip" style="padding:6px 10px" data-a="folga" data-v="${d}" aria-pressed="${descansoDias().includes(d)}">${DIAS[d]}</button>`).join('')}</div></div></div>
 <h2 class="titulo">Seus dados</h2><div class="card pilha"><p>${p.idade} anos, ${fmt(p.altura)} cm, ${fmt(p.peso,1)} kg</p><button class="b" data-a="editaP">Editar dados</button></div>
 <h2 class="titulo">App</h2><div class="card">${tg('som','Sons')}${tg('mov','Animações')}<label>Tema<select data-c="tema">${[['auto','Igual ao celular'],['light','Claro'],['dark','Escuro']].map(([k,n])=>`<option value="${k}" ${prefs.tema===k?'selected':''}>${n}</option>`).join('')}</select></label>
 <div class="lin" style="margin-top:14px"><button class="b" data-a="exporta">Salvar backup</button><button class="b" data-a="importa">Abrir backup</button><button class="b t r" data-a="zera">Apagar tudo</button></div></div>`;
}
const EX=e=>`<label>Nome<input name="n" value="${esc(e.n)}" required maxlength="60"></label><div class="campos" style="margin-top:10px"><label>Mínimo<input name="min" inputmode="numeric" value="${e.min}"></label><label>Máximo<input name="max" inputmode="numeric" value="${e.max}"></label><label>Contar em<select name="u"><option value="rep">repetições</option><option value="seg" ${e.u==='seg'?'selected':''}>segundos</option></select></label><label>Descanso (s)<input name="desc" inputmode="numeric" value="${e.desc}"></label><label>Subir carga de (kg)<input name="inc" inputmode="decimal" value="${fmt(e.inc,2)}"></label></div><label class="lig" style="margin-top:8px">Peso do corpo (carga opcional)<input type="checkbox" name="pc" ${e.pc?'checked':''}></label><label>Dica<input name="dica" value="${esc(e.dica||'')}" maxlength="140"></label>`;
function dlgTreino(k){const t=ficha().find(t=>t.k===k);
 abre(`<h2>${esc(t.n)}</h2><ul class="linhas" style="margin-top:8px">${t.ex.map((e,i)=>`<li><button class="b t" style="padding-left:0;text-align:left;flex:1;justify-content:flex-start" data-a="editaE" data-v="${k}:${i}">${esc(e.n)}</button><button class="b m" data-a="sobeE" data-v="${k}:${i}" ${i?'':'disabled'} aria-label="Subir ${esc(e.n)}">↑</button><button class="b m r" data-a="tiraE" data-v="${k}:${i}" aria-label="Remover ${esc(e.n)}">✕</button></li>`).join('')}</ul><div class="pe"><button class="b" data-a="editaE" data-v="${k}:novo">Adicionar exercício</button><button class="b p" data-a="fecha">Pronto</button></div><button class="b t" data-a="fichaPadrao" data-v="${k}">Voltar este treino ao original</button>`)}
const salvaFicha=(k,f)=>salvaConf({ficha:ficha().map(t=>t.k===k?{...t,ex:f([...t.ex])}:t)});
function formPerfil(p,novo){return `<div class="campos"><label>Altura (cm)<input name="altura" inputmode="numeric" value="${p.altura||''}"></label><label>Idade<input name="idade" inputmode="numeric" value="${p.idade||''}"></label>${novo?'<label>Peso (kg)<input name="peso" inputmode="decimal"></label>':''}<label>Sexo<select name="sexo"><option value="" ${p.sexo?'':'selected'}>Escolha</option><option value="M" ${p.sexo==='M'?'selected':''}>Masculino</option><option value="F" ${p.sexo==='F'?'selected':''}>Feminino</option></select></label></div><label style="margin-top:12px">Seu dia, fora o treino<select name="nivel"><option value="sentado">Quase todo sentado</option><option value="misto" ${p.nivel==='misto'?'selected':''}>Metade em pé ou andando</option><option value="ativo" ${p.nivel==='ativo'?'selected':''}>Quase todo em pé ou carregando peso</option></select></label>`}
function lePerfil(f){
 let a=numero(f.altura.value,1);if(a>0&&a<3)a=Math.round(a*100);const i=numero(f.idade.value,0),w=f.peso?numero(f.peso.value,1):null;
 if(!(a>=120&&a<=230))return 'Confira a altura, em centímetros. Exemplo: 175.';if(!(i>=12&&i<=100))return 'Confira a idade.';
 if(f.peso&&!(w>=25&&w<=350))return 'Confira o peso, em quilos. Exemplo: 82,4.';if(!f.sexo.value)return 'Escolha o sexo. A conta de calorias usa essa informação.';
 return {altura:a,idade:i,sexo:f.sexo.value,nivel:f.nivel.value,em:hoje(),...(w?{peso:w}:{peso:conf().perfil?.peso})};
}
const metasTxt=m=>`<ul class="linhas">${[['Calorias',fmt(m.kcal)+' kcal'],['Proteína',fmt(m.prot)+' g'],['Água',fmt(m.agua/1000,1)+' L']].map(([a,b])=>`<li><span>${a}</span><b class="num">${b}</b></li>`).join('')}</ul>${m.notas.map(n=>`<p class="mut peq" style="margin-top:8px">${n}</p>`).join('')}`;
const soMetas=({kcal,prot,agua})=>({kcal,prot,agua});
function boasVindas(){
 fimIntensivo();const v=!conf().perfil;$('boas').hidden=!v;$('nav').hidden=v;if(!v){if(!$('tela').firstChild)pinta();return}
 if($('boas').firstChild)return;
 $('boas').innerHTML=`<form class="pilha" data-f="inicio"><h1>Vamos montar suas metas</h1><p>A estratégia começa em recomposição: perder gordura e ganhar músculo com o peso quase estável. Dá para mudar depois.</p>${formPerfil({},1)}<p class="erro" role="alert"></p><button class="b p g" style="width:100%">Calcular metas</button><p class="mut peq">Se você tem alguma condição de saúde ou está há muito tempo parado, faça um check-up antes de começar.</p></form>`;
}

/* ---------- janela e avisos ---------- */
function abre(h){const d=$('dlg');d.innerHTML=h;if(!d.open)d.showModal();d.scrollTop=0}
const fecha=()=>{if($('dlg').open)$('dlg').close()};
$('dlg').addEventListener('click',e=>{if(e.target===$('dlg')){const r=$('dlg').getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)fecha()}});
let tT,volta;
function toast(m,v){$('tMsg').textContent=m;volta=v;$('tUndo').hidden=!v;$('toast').hidden=false;clearTimeout(tT);tT=setTimeout(()=>$('toast').hidden=true,v?6000:3500)}
$('tUndo').onclick=()=>{$('toast').hidden=true;volta?.();pinta()};

/* ---------- ações ---------- */
function leBal(f,erro){
 const o={};
 for(const [k,n,,min,max,dc] of BAL){const t=f[k].value.replace(/[−–]/g,'-').trim();if(!t)continue;const v=numero(t,dc);
  if(!(v>=min&&v<=max)){if(erro){erro(`Confira ${n}. O valor precisa ficar entre ${fmt(min,1)} e ${fmt(max,1)}.`);f[k].focus();return null}continue}o[k]=v}
 return o;
}
function previa(){const f=document.querySelector('[data-f=balanca]');if(!f)return;const {calc}=L.balanca(leBal(f),conf().perfil?.altura);for(const [k,,,,,dc] of BAL)f[k].placeholder=calc[k]!==undefined?fmt(calc[k],dc):''}
document.addEventListener('input',e=>{const el=e.target;
 if(el.form?.dataset.f==='escrevi'){
  if(el.name==='t')escPrevia();
  else if(el.dataset.g){const n=numero(el.value,0);if(n===null||!(n>=0&&n<=5000))delete esc1.aj[el.dataset.g];else esc1.aj[el.dataset.g]=n;escTotal()}
  else escTotal();return}
 if(e.target.form?.dataset.f==='balanca')previa()});
document.addEventListener('keydown',e=>{const f=e.target.form;if(e.key!=='Enter'||f?.dataset.f!=='balanca'||e.target.nodeName!=='INPUT')return;const i=BAL.findIndex(([k])=>k===e.target.name);if(i<BAL.length-1){e.preventDefault();f[BAL[i+1][0]].focus()}});
const mudaS=f=>{const {id,...s}=structuredClone(aberta());f(s);grava(id,s)};
const A={
 fecha,
 dia(v){const n=L.addDias(D,+v);if(n<=hoje())D=n;if(vista!=='hoje')location.hash='hoje'},
 agua(v){const x=dia(D);salvaDia(D,{agua:(x.agua||0)+ +v,copos:[...(x.copos||[]),+v]});som('toque')},
 aguaDesfaz(){const x=dia(D),c=[...(x.copos||[])],u=c.pop()||x.agua;salvaDia(D,{agua:Math.max(0,x.agua-u)||null,copos:c.length?c:null})},
 guia(v){dlgGuia(v,v==='esteira'?'Esteira inclinada':'')},
 musculo(){dlgMusculo()},
 escreve(v){dlgEscreve(v)},falar,
 escreveMuda(v){dlgEscreve(null,+v)},
 comi(v){const d=D,c=dia(d).comida||[],r=planoDia(d).ref.find(r=>r.k===v);if(comeu(d,v)){const n=c.filter(x=>x.r!==v);salvaDia(d,{comida:n.length?n:null});if(comeuT(c,v))toast('Refeição desmarcada.',()=>salvaDia(d,{comida:c}))}else{salvaDia(d,{comida:[...c,{r:v,n:r.n,k:r.kcal,p:r.p}]});som('serie')}},
 pesar(){const x=dia(D);abre(`<form data-f="balanca"><h2>Balança, ${dlonga(D).toLowerCase()}</h2><p class="mut" style="margin:8px 0 12px">Preencha o que a sua balança mostrar. Os valores em cinza são calculados pelo app e valem se você deixar o campo em branco.</p><div class="campos b17">${BAL.map(([k,n,u,,,dc])=>`<label><span>${n}${u?` (${u})`:''}</span><input name="${k}" inputmode="${k==='obes'?'text':dc?'decimal':'numeric'}" enterkeyhint="next" autocomplete="off" value="${fmt(x[k],dc)}"></label>`).join('')}</div><p class="erro" role="alert"></p><div class="pe"><button type="button" class="b" data-a="fecha">Cancelar</button><button class="b p">Salvar</button></div></form>`);previa()},
 al(v){escolhe.has(v)?escolhe.delete(v):escolhe.add(v)},alComuns(){for(const a of L.ALIMENTOS)if(a.c)escolhe.add(a.id)},alLimpa(){escolhe.clear()},
 alEscolhe(){escolhe=new Set(selAl());scrollTo(0,0)},alCancela(){escolhe=null;scrollTo(0,0)},
 alSalva(){const f=L.faltaGrupo([...escolhe],refOp());if(f.length){toast(`Falta marcar: ${f.map(g=>L.GRUPOS[g].replace(/ \(.*/,'').toLowerCase()).join('; ')}.`);return}salvaConf({alim:{sel:[...escolhe],mes:mesDe(hoje())}});escolhe=null;diaC=null;scrollTo(0,0);som('fim')},
 alMantem(){salvaConf({alim:{...conf().alim,mes:mesDe(hoje())}})},diaC(v){diaC=+v},
 comidaTira(v){const x=dia(D),d=D,c=x.comida.filter((_,i)=>i!=v);salvaDia(d,{comida:c.length?c:null});toast('Removido.',()=>salvaDia(d,{comida:x.comida}))},
 comecar(v){if(aberta()){location.hash='treino';return}fecha();nova(v,vista==='hoje'?D:hoje());location.hash='treino';som('toque');tela();scrollTo(0,0)},
 trocar(){abre(`<h2>${D===hoje()?'Qual treino você quer fazer?':'Qual treino você fez?'}</h2><div style="margin-top:14px">${L.fila(ficha(),sessoes()).map(t=>`<button class="opc" data-a="comecar" data-v="${t.k}"><b>${esc(t.n)}</b><span>${resumo(t)}</span></button>`).join('')}</div>${D===hoje()?'<p class="mut peq" style="margin-top:12px">O treino que ficou para trás continua na fila.</p>':''}`)},
 pular(v){const id=uid('s');grava(id,{k:v,data:hoje(),st:'pulada',fim:Date.now()});toast(nomeT(v)+' pulado.',()=>apaga(id))},
 serie(v){
  const [i,j]=v.split(':').map(Number),s=aberta(),e=s.ex[i],x=e.s[j];
  if(!x.ok){if(!e.pc&&!x.kg){toast('Anote a carga desta série antes de marcar.');document.querySelector(`[data-c="ser:${i}:${j}:kg"]`)?.focus();return}if(!x.r){toast('Anote quantas você fez.');document.querySelector(`[data-c="ser:${i}:${j}:r"]`)?.focus();return}}
  mudaS(s=>{s.ex[i].s[j].ok=x.ok?0:1});
  $('toast').hidden=true;
  if(!x.ok){som('serie');navigator.vibrate?.(30);if(aberta().ex.some(e=>e.s.some(x=>!x.ok))&&!s.retro)descanso(e.desc)}
 },
 serMais(i){mudaS(s=>{const e=s.ex[i],u=e.s[e.s.length-1];e.s.push({kg:u?.kg??null,r:u?.r??e.min,ok:0})})},
 serMenos(i){mudaS(s=>{s.ex[i].s.pop()})},
 descMais(){fimDesc+=3e4;tique()},descFim(){fimDesc=0;tocou=true;tique()},
 concluir(){concluir()},concluirJa(){fecha();concluir(true)},
 descartar(){const {id,...s}=aberta();apaga(id);fimDesc=0;tocou=true;tela();toast('Treino descartado.',()=>{grava(id,s);tela()})},
 verSessao(v){const s=R[v];if(!s)return;abre(`<h2>${esc(nomeT(s.k))}</h2><p class="mut">${dlonga(s.data)}${s.dur?`, ${s.dur} min`:''}</p>${s.st==='pulada'?'<p style="margin-top:12px">Este treino foi pulado.</p>':''}<ul class="linhas" style="margin-top:8px">${(s.ex||[]).map(e=>{const o=e.s.filter(x=>x.ok);return `<li><span>${esc(e.n)}</span><b class="num" style="text-align:right;white-space:normal">${o.length?o.map(serieTxt).join(', ')+un(e):'não fez'}</b></li>`}).join('')}${s.min?`<li><span>Cardio</span><b>${s.min} min</b></li>`:''}</ul><div class="pe"><button class="b r" data-a="apagaS" data-v="${v}">Apagar</button><button class="b p" data-a="fecha">Fechar</button></div>`)},
 apagaS(v){const s=R[v];apaga(v);fecha();toast('Treino apagado.',()=>grava(v,s))},
 verFicha(v){const t=ficha().find(t=>t.k===v),w=semanaN();abre(`<h2>${esc(t.n)}</h2>${t.t==='cardio'?`<ol style="padding-left:20px">${L.roteiroCardio(t,estr(),w).passos.map(p=>`<li style="padding:5px 0">${p}</li>`).join('')}</ol>`:`<ul class="linhas" style="margin-top:8px">${t.ex.map((e,i)=>{const g=L.sugestao(sessoes(),e,hoje());return `<li><span><b>${esc(e.n)}</b><br><span class="mut peq">${L.nSeries(estr(),w,i,e.id)} séries de ${faixa(e)}, ${mmss(e.desc)} de descanso</span></span><b class="num">${g.kg?fmt(g.kg,2)+' kg':''}</b></li>`}).join('')}</ul>`}<div class="pe"><button class="b" data-a="fecha">Fechar</button><button class="b p" data-a="comecar" data-v="${v}">Começar</button></div>`)},
 medir(){const x=porData('m_'),de=D,a=x[de]||{},u=Object.keys(x).filter(d=>d<de).sort().pop();abre(`<form data-f="medidas"><h2>Medidas, ${dlonga(de).toLowerCase()}</h2><p class="mut" style="margin:8px 0 12px">Meça sempre do mesmo lado, relaxado e, de preferência, de manhã. Cintura na altura do umbigo.</p><div class="campos">${Object.entries(MEDIDAS).map(([k,n])=>`<label>${n} (cm)<input name="${k}" inputmode="decimal" autocomplete="off" value="${fmt(a[k],1)}" placeholder="${u?fmt(x[u][k],1):''}"></label>`).join('')}</div><p class="erro" role="alert"></p><div class="pe"><button type="button" class="b" data-a="fecha">Cancelar</button><button class="b p">Salvar</button></div></form>`)},
 per(v){per=+v},
 metaPeso(){abre(`<form data-f="alvo"><h2>Meta de peso</h2><p class="mut" style="margin:8px 0 12px">Hoje você está com ${fmt(pesoAtual(),1)} kg.</p><label>Quero chegar a (kg)<input name="alvo" inputmode="decimal" autocomplete="off" value="${fmt(conf().alvo?.peso,1)}"></label><p class="erro" role="alert"></p><div class="pe"><button type="button" class="b" data-a="fecha">Cancelar</button><button class="b p">Continuar</button></div></form>`)},
 mudaEstr(){abre(`<h2>Mudar estratégia</h2><div style="margin-top:14px">${Object.entries(L.ESTRATEGIAS).map(([k,e])=>`<button class="opc" data-a="estrVer" data-v="${k}" aria-pressed="${k===estr()}"><b>${e.n}</b><span>${e.d}</span></button>`).join('')}</div><div class="pe"><button class="b" data-a="fecha">Cancelar</button></div>`)},
 estrVer(v){const e=L.ESTRATEGIAS[v],nao=v==='intensivo'&&!intenso()?L.podeIntensivo(perfil(),conf().fimInt,hoje()):'',m=mts(v);
  if(nao){abre(`<h2>${e.n}</h2><p style="margin-top:10px">${nao}</p><div class="pe"><button class="b p" data-a="mudaEstr">Voltar</button></div>`);return}
  const fim=L.addDias(hoje(),L.DIAS_INT),pj=v==='intensivo'?L.projecao(perfil(),m.kcal,hoje(),fim,hoje()):null;
  abre(`<h2>${e.n}</h2>${pj?`<p style="margin:8px 0">Vai até ${dcurta(fim)}. A estimativa é terminar entre ${fmt(pj[0],1)} e ${fmt(pj[1],1)} kg, conforme o quanto você cumprir.</p><p style="margin:8px 0">São 5 treinos de musculação por semana, esteira todo dia e cardápio com base em ovo, frango e salada. Depois do prazo, o app volta sozinho ao ritmo normal.</p>`:`<p style="margin:8px 0">Suas metas passam a ser estas, e a revisão de 4 semanas recomeça hoje. O cardápio passa a ter ${e.ref} refeições por dia. ${L.FASES[v]?`O treino passa a ter ${L.FASES[v].length} fases, com o cardio subindo aos poucos.`:`O cardio fica em ${e.fim} min no fim da musculação e ${e.cardio} min nos dias de cardio.`}</p>`}${metasTxt(m)}${pj?'<p class="peq" style="margin-top:10px">Faça um check-up antes de começar. Pare e procure um médico se sentir tontura, palpitação, desmaio ou fraqueza forte. Não faça se você tem doença cardíaca, renal, diabetes ou histórico de transtorno alimentar.</p>':''}<div class="pe"><button class="b" data-a="mudaEstr">Voltar</button><button class="b p" data-a="estrOk" data-v="${v}">Usar ${pj?'o intensivo':'esta'}</button></div>`)},
 inicio(){abre(`<form data-f="comeco"><h2>Quando você vai começar?</h2><p class="mut" style="margin:8px 0 12px">A semana 1 conta a partir desse dia. O prazo continua em ${dcurta(prazo())}.</p><label>Dia do início<input type="date" name="dia" min="${hoje()}" value="${conf().desde<hoje()?hoje():conf().desde}"></label><p class="erro" role="alert"></p><div class="pe"><button type="button" class="b" data-a="fecha">Cancelar</button><button class="b p">Salvar</button></div></form>`)},
 estrOk(v){const saiu=intenso()&&v!=='intensivo'?{fimInt:hoje()}:{};salvaConf({...saiu,...(v==='intensivo'&&!selAl().length?{alim:{sel:L.SEL_INT,mes:mesDe(hoje())}}:{}),estr:v,metas:soMetas(mts(v)),pesoMetas:pesoAtual(),desde:hoje(),revDesde:hoje(),prazoInt:null});fecha();toast('Estratégia atualizada.')},
 recalc(){const m=mts(estr());abre(`<h2>Metas para ${fmt(perfil().peso,1)} kg</h2>${metasTxt(m)}<div class="pe"><button class="b" data-a="fecha">Cancelar</button><button class="b p" data-a="recalcOk">Usar estas metas</button></div>`)},
 recalcOk(){salvaConf({metas:soMetas(mts(estr())),pesoMetas:pesoAtual()});fecha();toast('Metas atualizadas.')},
 maisComida(){salvaConf({metas:{...meta(),kcal:meta().kcal+150},revDesde:hoje()});toast('Calorias ajustadas. O cardápio já mudou.')},
 esteira(v){const x=dia(D);salvaDia(D,{esteira:+v?(x.esteira||0)+ +v:null});som('serie')},
 alIntenso(){escolhe=new Set(L.SEL_INT)},
 revAplica(v){salvaConf({metas:{...meta(),kcal:kcalNova(+v)},revDesde:hoje()});toast('Calorias ajustadas. Próxima revisão em 4 semanas.')},
 revMantem(){salvaConf({revDesde:hoje()});toast('Metas mantidas. Próxima revisão em 4 semanas.')},
 folga(v){v=+v;const d=descansoDias(),n=d.includes(v)?d.filter(x=>x!==v):[...d,v];if(n.length>6){toast('Deixe pelo menos um dia de treino.');return}salvaConf({descanso:n})},
 editaT:dlgTreino,
 editaE(v){const [k,i]=v.split(':'),e=i==='novo'?{n:'',min:8,max:12,desc:90,inc:2,u:'rep'}:ficha().find(t=>t.k===k).ex[i];abre(`<form data-f="exercicio" data-v="${v}"><h2>${i==='novo'?'Novo exercício':'Editar exercício'}</h2><div style="margin-top:12px">${EX(e)}</div><p class="erro" role="alert"></p><div class="pe"><button type="button" class="b" data-a="editaT" data-v="${k}">Voltar</button><button class="b p">Salvar</button></div></form>`)},
 sobeE(v){const [k,i]=v.split(':');salvaFicha(k,x=>{const [e]=x.splice(+i,1);x.splice(i-1,0,e);return x});dlgTreino(k)},
 tiraE(v){const [k,i]=v.split(':'),a=ficha();if(a.find(t=>t.k===k).ex.length<2){abre(`<h2>Deixe pelo menos um exercício</h2><p style="margin-top:10px">Adicione outro antes de remover este.</p><div class="pe"><button class="b p" data-a="editaT" data-v="${k}">Voltar</button></div>`);return}salvaFicha(k,x=>{x.splice(+i,1);return x});fecha();toast('Exercício removido.',()=>salvaConf({ficha:a}))},
 fichaPadrao(k){const a=ficha();salvaConf({ficha:a.map(t=>t.k===k?L.FICHA().find(x=>x.k===k):t)});fecha();toast('Treino original de volta.',()=>salvaConf({ficha:a}))},
 editaP(){abre(`<form data-f="perfil"><h2>Seus dados</h2><div style="margin-top:12px">${formPerfil(perfil())}</div><p class="erro" role="alert"></p><div class="pe"><button type="button" class="b" data-a="fecha">Cancelar</button><button class="b p">Salvar</button></div></form>`)},
 exporta(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({app:'treino',em:new Date().toISOString(),R})],{type:'application/json'}));a.download=`treino-backup-${hoje()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)},
 importa(){$('arq').click()},
 zera(){abre(`<h2>Apagar todos os registros?</h2><p style="margin-top:10px">Peso, água, medidas, treinos e metas serão apagados${CFG.nuvem?' também da nuvem':' deste aparelho'}. Não dá para desfazer. Se quiser guardar, salve um backup antes.</p><div class="pe"><button class="b" data-a="fecha">Cancelar</button><button class="b r" data-a="zeraJa">Apagar tudo</button></div>`)},
 zeraJa(){for(const id of Object.keys(R))fora[id]={id,del:1};R={};guarda();envia();fecha();D=hoje();placas={};location.hash='hoje';$('tela').replaceChildren();$('boas').replaceChildren();boasVindas()}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b||b.disabled)return;A[b.dataset.a]?.(b.dataset.v);pinta()});
document.addEventListener('change',e=>{
 const c=e.target.dataset?.c;if(!c)return;const [t,k,j,f]=c.split(':'),el=e.target;
 const le=(dec,min,max)=>{const n=numero(el.value,dec);if(n===null)return null;if(!(n>=min&&n<=max)){toast(`Confira o valor. Ele precisa ficar entre ${fmt(min,1)} e ${fmt(max,1)}.`);el.value='';return undefined}return n};
 let n;
 if(t==='ser'){n=f==='kg'?le(1,0,999):le(0,0,999);if(n!==undefined)mudaS(s=>{const v=s.ex[k].s,a=v[j][f];v[j][f]=n;if(f==='kg')for(let q=+j+1;q<v.length;q++)if(!v[q].ok&&(v[q].kg===a||!v[q].kg))v[q].kg=n})}
 else if(t==='cardio'){n=le(0,0,300);if(n!==undefined)mudaS(s=>{s.min=n})}
 else if(t==='meta'){const lim={kcal:[L.kcalMin(conf().perfil,estr()),6000],prot:[30,400],agua:[500,6000]}[k];n=le(0,...lim);if(n)salvaConf({metas:{...meta(),[k]:n},...(k==='agua'?{aguaFixa:n}:{})})}
 else if(t==='refop'){const op={...refOp(),[k]:(k==='semCafe')!==el.checked},f=L.faltaGrupo(selAl(),op);if(f.length)toast(`Antes, marque em Mudar alimentos: ${f.map(g=>L.GRUPOS[g].toLowerCase()).join('; ')}.`);else salvaConf({refOp:op})}
 else if(t==='regra')salvaDia(D,{regras:{...dia(D).regras,[k]:el.checked?1:0}});
 else if(t==='pref'){prefs[k]=el.checked;salvaPrefs()}
 else if(t==='tema'){prefs.tema=el.value;salvaPrefs()}
 else if(t==='exSel')exSel=el.value;
 else if(t==='balSel')balSel=el.value;
 // sem foco no campo, para mostrar o valor já formatado (82.4 vira 82,4)
 setTimeout(pinta);
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset?.c)e.target.blur()});
document.addEventListener('submit',e=>{
 const f=e.target,k=f.dataset.f;if(!k)return;e.preventDefault();const er=m=>{f.querySelector('.erro').textContent=m};
 if(k==='comida'){const a=numero(f.k.value,0),p=numero(f.p.value,0);if((a===null&&p===null)||(a!==null&&!(a>=0&&a<=6000))||(p!==null&&!(p>=0&&p<=400))){toast('Digite calorias, proteína ou as duas.');return}salvaDia(D,{comida:[...(dia(D).comida||[]),{k:a||0,p:p||0}]});f.reset();document.activeElement?.blur();som('toque')}
 if(k==='escrevi'){const ps=escPartes(f),um=ps.length<2,ls=ps.map(p=>({...p,l:L.lerComida(p.t,um?esc1.aj:{})})).filter(p=>p.l.itens.length);
  if(!ls.length){er('Diga pelo menos um alimento. Exemplo: 4 ovos e 2 conchas de arroz.');return}
  const novos=ls.map(p=>{const ids=p.l.itens.map(i=>i.id),aj=um?Object.fromEntries(Object.entries(esc1.aj).filter(([q])=>ids.includes(q))):{},rf=um?f.r.value:noPlano(p.r)?p.r:'',t=p.t.trim().slice(0,400),soma1=rf&&!esc1.troca&&comeu(D,rf);
   return {...(rf&&!soma1?{r:rf}:{}),n:rf?L.REFEICOES[rf]:p.r&&!esc1.mexeu?L.REFEICOES[p.r]:t.length>60?t.slice(0,57)+'…':t,k:p.l.kcal,p:p.l.p,t,...(Object.keys(aj).length?{aj}:{})}});
  const rs=novos.map(c=>c.r).filter(Boolean),nao=[...new Set(ls.flatMap(p=>p.l.nao))],lista=(dia(D).comida||[]).filter((c,i)=>i!==esc1.i&&!rs.includes(c.r));
  salvaDia(D,{comida:[...lista,...novos]});fecha();som('serie');toast(nao.length?`Salvo sem contar: ${nao.join(', ')}.`:um?'Refeição salva.':`${novos.length} refeições salvas.`)}
 if(k==='balanca'){const o=leBal(f,er);if(!o)return;if(!Object.keys(o).length&&!BAL.some(([q])=>dia(D)[q]!==undefined)){er('Preencha pelo menos um campo.');return}salvaDia(D,Object.fromEntries(BAL.map(([q])=>[q,o[q]??null])));fecha();toast('Dados da balança salvos.')}
 if(k==='comeco'){const d=f.dia.value,pz=prazo(),e=L.podeInicio(d,hoje(),pz),a=conf().alvo;if(e){er(e);return}
  salvaConf({desde:d,revDesde:d,prazoInt:pz,...(a?{alvo:{...a,em:d}}:{})});fecha();toast(`Início marcado para ${dcurta(d)}.`)}
 if(k==='alvo'){const v=numero(f.alvo.value,1),p=pesoAtual(),min=Math.ceil(18.5*(perfil().altura/100)**2*2)/2;
  if(!(v>=25&&v<=350)){er('Digite o peso em quilos. Exemplo: 68.');return}
  if(v<p&&v<min){er(`Para a sua altura, abaixo de ${fmt(min,1)} kg já é baixo peso. Escolha um valor a partir daí.`);return}
  if(Math.abs(v-p)<.5){er('Essa meta é quase o seu peso de hoje.');return}
  salvaConf({alvo:{peso:v,de:p,em:hoje()}});
  const s=v<p?'gordura':'massa',e=L.ESTRATEGIAS[s],mt=mts(s);
  if(estr()===s){fecha();toast('Meta de peso salva.')}
  else abre(`<h2>De ${fmt(p,1)} para ${fmt(v,1)} kg</h2><p style="margin:8px 0">${prevTxt(v)}</p><p style="margin:8px 0">Para essa meta, a estratégia indicada é <b>${e.n}</b>, com estas metas por dia:</p>${metasTxt(mt)}<div class="pe"><button class="b" data-a="fecha">Manter ${L.ESTRATEGIAS[estr()].n}</button><button class="b p" data-a="estrOk" data-v="${s}">Usar ${e.n}</button></div>`)}
 if(k==='medidas'){const o={};for(const q in MEDIDAS){const v=numero(f[q].value,1);if(v===null)continue;if(!(v>=15&&v<=250)){er(`Confira ${MEDIDAS[q].toLowerCase()}, em centímetros.`);return}o[q]=v}if(Object.keys(o).length)grava('m_'+D,o);else if(R['m_'+D])apaga('m_'+D);else{er('Preencha pelo menos uma medida.');return}fecha();toast('Medidas salvas.')}
 if(k==='perfil'){const p=lePerfil(f);if(typeof p==='string'){er(p);return}salvaConf({perfil:p});fecha();toast('Dados salvos. Para mudar as metas, toque em Recalcular.')}
 if(k==='inicio'){const p=lePerfil(f);if(typeof p==='string'){er(p);return}const m=L.metas(p,'recomp');salvaConf({perfil:p,estr:'recomp',metas:soMetas(m),desde:hoje(),ficha:L.FICHA(),fichaV:2,descanso:[0]});salvaDia(hoje(),{peso:p.peso});boasVindas();scrollTo(0,0);abre(`<h2>Suas metas do dia</h2>${metasTxt(m)}<p class="mut peq" style="margin-top:10px">Você pode ajustar cada uma em Estratégia.</p><div class="pe"><button class="b p" data-a="fecha">Ver meu dia</button></div>`)}
 if(k==='exercicio'){const [t,i]=f.dataset.v.split(':'),min=numero(f.min.value,0),max=numero(f.max.value,0),desc=numero(f.desc.value,0),inc=numero(f.inc.value||'0',1);
  if(!f.n.value.trim()){er('Dê um nome ao exercício.');return}if(!(min>=1&&max>min&&max<=600)){er('O máximo precisa ser maior que o mínimo.');return}if(!(desc>=0&&desc<=600)||!(inc>=0&&inc<=50)){er('Confira o descanso e o aumento de carga.');return}
  const n={n:f.n.value.trim(),min,max,desc,inc,u:f.u.value,pc:f.pc.checked?1:0,dica:f.dica.value.trim()};salvaFicha(t,x=>{if(i==='novo')x.push({id:uid('e'),...n});else x[i]={...x[i],...n};return x});dlgTreino(t)}
 pinta();
});
$('arq').addEventListener('change',async e=>{
 const a=e.target.files[0];e.target.value='';if(!a)return;
 try{const d=JSON.parse(await a.text()),ok=d.app==='treino'&&d.R?.config?.perfil&&Object.entries(d.R).every(([k,v])=>/^(config|[dms]_[\w-]+)$/.test(k)&&v&&typeof v==='object');if(!ok)throw 0;
  if(!confirm('Trocar os registros atuais pelos do backup?'))return;
  for(const id of Object.keys(R))if(!d.R[id])fora[id]={id,del:1};for(const [id,v] of Object.entries(d.R))fora[id]={id,tipo:TIPO(id),d:v};R=d.R;guarda();envia();boasVindas();pinta();toast('Backup aberto.')}
 catch(x){toast('Este arquivo não é um backup deste app.')}
});

/* ---------- navegação e nuvem ---------- */
function rota(){
 const v=location.hash.slice(1),k=Object.keys(VISTAS),n=VISTAS[v]?v:'hoje';
 if(n!==vista&&document.startViewTransition&&!calmo()&&!$('dlg').open&&conf().perfil&&document.visibilityState==='visible'){document.documentElement.dataset.vai=k.indexOf(n)>k.indexOf(vista)?'d':'e';const t=document.startViewTransition(()=>vaiPara(n));t.ready.catch(()=>{});t.finished.catch(()=>{})}
 else vaiPara(n)}
function vaiPara(n){if(n!=='hoje')D=hoje();if(n!=='cardapio')escolhe=null;if(n!==vista){vista=n;scrollTo(0,0)}pinta()}
addEventListener('hashchange',rota);
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if(vista==='evolucao')ligaGraficos()},150)});
function pedeCodigo(){$('login').hidden=false}
$('lForm').addEventListener('submit',async e=>{
 e.preventDefault();$('lBtn').disabled=true;$('lErr').textContent='';
 const r=await db.auth.signInWithPassword({email:CFG.email,password:$('lCode').value}).catch(error=>({error}));$('lBtn').disabled=false;
 if(r.error){$('lErr').textContent=r.error.code==='invalid_credentials'?'Código incorreto.':'Não deu para entrar. Confira a internet e tente de novo.';return}
 $('lCode').value='';$('login').hidden=true;await puxa();boasVindas();
});
function virou(){if(ultHoje!==hoje()){if(D===ultHoje)D=hoje();ultHoje=hoje();fimIntensivo();pinta()}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;virou();tela();if($('login').hidden)puxa()});
addEventListener('online',()=>puxa());
setInterval(tique,500);setInterval(virou,30000);
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});

aplicaPrefs();rota();
(async()=>{
 if(!CFG.nuvem){divisaoNova();boasVindas();navigator.storage?.persist?.();return}
 if(!window.supabase){modo='offline';boasVindas();topo();return}
 db=window.supabase.createClient(CFG.url,CFG.anon,{auth:{persistSession:true,autoRefreshToken:true}});
 const {data}=await db.auth.getSession();
 if(!data.session){pedeCodigo();return}
 await puxa();boasVindas();
})();
})();
