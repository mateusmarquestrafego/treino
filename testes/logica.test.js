const test=require('node:test'),a=require('node:assert/strict'),L=require('../logica.js');
const F=L.FICHA(),ks=x=>x.map(t=>t.k);let n=0;
const feita=(k,data,ex,st='feita')=>({k,data,st,fim:++n,ex:ex||[]});
const S=(id,...s)=>[{id,s:s.map(([kg,r,ok=1])=>({kg,r,ok}))}];
const sup=F[0].ex[0];

test('fila segue a ordem, guarda o treino que faltou e aceita troca',()=>{
 a.deepEqual(ks(L.fila(F,[])),['peiA','cosA','inf','peiB','cosB','car1']);
 const s=[feita('peiA','2026-12-21')];
 a.equal(L.fila(F,s)[0].k,'cosA');
 s.push(feita('cosB','2026-12-25'));                       // adiantou outro treino
 a.equal(L.fila(F,s)[0].k,'cosA');
 for(const k of ['cosA','inf','peiB','car1'])s.push(feita(k,'2026-12-26'));
 a.equal(L.fila(F,s)[0].k,'peiA');
 s.push(feita('peiA','2026-12-27',[],'pulada'));a.equal(L.fila(F,s)[0].k,'cosB');
 s.push({k:'cosB',data:'2026-12-27',st:'aberta'});a.equal(L.fila(F,s)[0].k,'cosB');
});
test('agenda da semana: segunda a domingo, com descanso',()=>{
 const g=L.agenda(F,[feita('peiA','2026-12-21')],'2026-12-23',[0]);
 a.equal(g[0].d,'2026-12-21');a.equal(g[0].feitos.length,1);a.equal(g[1].prev,undefined);
 a.deepEqual(g.slice(2).map(x=>x.prev?.k),['cosA','inf','peiB','cosB',undefined]);a.ok(g[6].descanso);
 a.equal(L.agenda(F,[],'2026-12-27',[0])[6].d,'2026-12-27');
});
test('séries: 2 nas duas primeiras semanas, depois 3',()=>{
 const s=[feita('peiA','2026-12-01')];
 a.equal(L.semanaTreino([],'2026-12-01'),1);a.equal(L.semanaTreino(s,'2026-12-14'),2);a.equal(L.semanaTreino(s,'2026-12-15'),3);
 a.deepEqual([1,2,3].map(w=>L.nSeries('recomp',w,0)),[2,2,3]);a.equal(L.nSeries('massa',7,0),4);
});
test('progressão de carga',()=>{
 const g=(...x)=>L.sugestao(x,sup,'2026-12-20');
 a.equal(g().tipo,'novo');
 a.deepEqual(g(feita('peiA','2026-12-14',S(sup.id,[20,12],[20,12]))),{tipo:'sobe',kg:22,r:8,de:20});
 a.equal(g(feita('peiA','2026-12-14',S(sup.id,[20,12],[20,11]))).tipo,'mantem');
 a.equal(g(feita('peiA','2026-12-14',S(sup.id,[20,12],[20,12,0]))).tipo,'mantem');   // deixou uma série por fazer
 a.equal(g(feita('peiA','2026-12-14',S(sup.id,[20,12],[18,12]))).tipo,'mantem');
 const c=d=>feita('peiA',d,S(sup.id,[20,6],[20,5]));
 a.equal(g(c('2026-12-14')).tipo,'mantem');
 a.deepEqual(g(c('2026-12-07'),c('2026-12-14')),{tipo:'desce',kg:18,r:8,de:20});
 a.equal(g(feita('peiA','2026-11-10',S(sup.id,[20,10]))).tipo,'volta');
 const pr=F[0].ex[5];a.equal(L.sugestao([feita('peiA','2026-12-14',S(pr.id,[null,45],[null,45]))],pr,'2026-12-20').tipo,'dificil');
});
test('metas',()=>{
 const m=L.metas({peso:85,altura:178,idade:26,sexo:'M',nivel:'sentado'},'recomp');
 // basal = 850+1112,5-130+5 = 1837,5 · gasto = 2664 · 90% = 2398
 a.equal(m.kcal,2400);a.equal(m.prot,155);a.equal(m.agua,3000);
 a.ok(L.metas({peso:85,altura:178,idade:26,sexo:'M',nivel:'sentado'},'massa').kcal>m.gasto);
 const j=L.metas({peso:60,altura:170,idade:16,sexo:'M',nivel:'sentado'},'gordura');a.equal(j.notas.length,1);a.ok(Math.abs(j.kcal-j.gasto)<=30);
 a.equal(L.metas({peso:45,altura:150,idade:60,sexo:'F',nivel:'sentado'},'gordura').kcal,1200);
});
test('revisão de 4 semanas',()=>{
 const desde='2026-11-01',hoje='2026-11-29';
 const mk=(p0,p1,c0,c1,k0,k1,vezes=6)=>{
  const dias={},medidas={'2026-11-01':{cintura:c0},'2026-11-28':{cintura:c1}},ss=[];
  for(let i=0;i<=28;i++){dias[L.addDias(desde,i)]={peso:p0+(p1-p0)*(i<7?0:i>21?1:.5)};
   if(i%7<vezes)ss.push(feita('peiA',L.addDias(desde,i),F[0].ex.slice(0,4).map(e=>({id:e.id,s:[{kg:i<=14?k0:k1,r:10,ok:1}]}))))}
  return {dias,medidas,ss,estr:'recomp',desde,hoje,porSemana:6,ids:F.flatMap(t=>t.ex.map(e=>e.id))}};
 let r=L.revisao(mk(85,84.6,92,90,20,22));a.equal(r.ajuste,0);a.match(r.titulo,/funcionando/);a.equal(r.falta,0);a.ok(Math.abs(r.carga-10)<.01);
 a.equal(L.revisao(mk(85,87,92,93,20,22)).ajuste,-150);
 a.equal(L.revisao(mk(85,81,92,90,20,22)).ajuste,150);
 a.equal(L.revisao({...mk(85,84.8,92,92,20,20),estr:'gordura'}).ajuste,-150);
 a.match(L.revisao(mk(85,87,92,93,20,22,2)).titulo,/frequência/);
 a.ok(L.revisao({...mk(85,85,92,92,20,20),dias:{}}).semDados);
});
test('média de 7 dias',()=>{a.deepEqual(L.mediaMovel([{d:'2026-12-01',v:80},{d:'2026-12-02',v:82},{d:'2026-12-09',v:84}]).map(x=>x.v),[80,81,84])});
test('ficha sem ids repetidos',()=>{const i=F.flatMap(t=>t.ex.map(e=>e.id));a.equal(new Set(i).size,i.length)});
test('ficha: prioridade no superior, perna 1 vez e abdômen em 3 dias',()=>{
 const dias=(...ids)=>F.filter(t=>t.ex.some(e=>ids.includes(e.id))).length,n=(...ids)=>F.flatMap(t=>t.ex).filter(e=>ids.includes(e.id)).length*3;
 a.equal(dias('leg-press','cadeira-extensora','terra-romeno','agachamento-halter'),1);a.equal(dias('prancha','abdominal','abdominal-infra'),3);
 a.equal(n('supino-halter','supino-inclinado','supino-maquina','crucifixo-maquina'),12);a.equal(n('puxada-frente','puxada-neutra','remada-baixa','remada-maquina','puxada-reta'),15);
 a.equal(F.filter(t=>t.t==='cardio').length,1);for(const t of F)a.ok(!L.ANTIGOS[t.k]&&(t.t==='cardio'||t.d));
});
test('intensivo: 4ª série só nos principais e musculação dentro de 1 hora',()=>{
 const n=(w,id)=>L.nSeries('intensivo',w,0,id);
 a.deepEqual([1,2,5,6].map(w=>n(w,'supino-halter')),[3,4,2,4]);a.deepEqual([1,2,5].map(w=>n(w,'leg-press')),[3,3,2]);a.equal(L.nSeries('gordura',4,0,'supino-halter'),3);
 for(const t of F.filter(t=>t.t==='forca'))for(const w of [1,2,3,4,6,9]){const m=L.minForca(t,'intensivo',w);a.ok(m>=43&&m<=60,`${t.n} ${w} ${m}`)}
});
test('início do plano: só datas possíveis, e 8 semanas certas até 28/02',()=>{
 const f=(d,h='2027-01-02')=>L.podeInicio(d,h,'2027-02-28');
 a.equal(f('2027-01-04'),'');a.equal(f('2027-01-02'),'');a.match(f('2027-01-01'),/hoje/);a.match(f('2027-02-10'),/30 dias/);a.match(f('2027-02-10','2027-02-01'),/4 semanas/);a.match(f(''),/Escolha/);
 a.equal(L.dow('2027-01-04'),1);a.equal(L.diff('2027-02-28','2027-01-04')+1,56);
});
test('balança: calcula o que falta e respeita o que foi digitado',()=>{
 const {v,calc}=L.balanca({peso:80,gordura:25,muscPct:70,musculo:55},178);
 a.equal(v.imc,25.2);a.equal(v.gorduraKg,20);a.equal(v.musculo,55);a.equal(calc.musculo,undefined);a.equal(v.aguaKg,undefined);a.equal(v.semGordura,60);
 a.equal(L.balanca({peso:80,gordura:25,gorduraKg:19},178).v.semGordura,61);a.equal(L.balanca({peso:80,gordura:25,semGordura:62},178).calc.semGordura,undefined);a.equal(L.balanca({peso:80},178).v.semGordura,undefined);
 a.deepEqual(L.balanca({gordura:25},178).calc,{});
});
test('cardápio: bate as metas em todas as estratégias, só com o que foi marcado',()=>{
 const comuns=L.ALIMENTOS.filter(x=>x.c).map(x=>x.id),todos=L.ALIMENTOS.map(x=>x.id),min=['frango-peito','arroz','pao-frances','ovo'];
 for(const [peso,sexo] of [[55,'F'],[70,'M'],[85,'M']])for(const e in L.ESTRATEGIAS)if(e!=='intensivo'||peso>80)for(const sel of [comuns,todos]){
  const m=L.metas({peso,sexo,altura:sexo==='F'?160:178,idade:30,nivel:'sentado'},e),t=Date.now(),c=L.cardapio(sel,m,e,'2026-12'),id=`${peso} ${e} ${sel.length}`;
  a.ok(Date.now()-t<1500,id+' lento '+(Date.now()-t));a.equal(c.dias.length,7);a.deepEqual(c.avisos,[],id+' '+JSON.stringify(m)+c.dias.map(d=>[d.kcal,d.p]).join(' '));
  for(const d of c.dias){a.equal(d.ref.length,L.ESTRATEGIAS[e].ref);for(const r of d.ref){a.ok(r.itens.length>1);for(const i of r.itens){const f=L.ALIMENTOS.find(x=>x.id===i.id);a.ok(sel.includes(i.id)&&i.g>=f.min&&i.g<=f.max)}}}
  a.ok(c.dias.flatMap(d=>d.ref).filter(r=>r.itens.some(i=>i.id==='figado')).length<=1);
 }
 a.deepEqual(L.cardapio(['arroz'],{kcal:2000,prot:120},'recomp','2026-12').falta,['prot','cafe','lat']);
 a.equal(L.cardapio(min,{kcal:2400,prot:155},'recomp','2026-12').dias.length,7);
 a.deepEqual(L.cardapio(comuns,{kcal:2400,prot:155},'recomp','2026-12'),L.cardapio(comuns,{kcal:2400,prot:155},'recomp','2026-12'));
});
test('fases para perder gordura: sobem aos poucos, com semana leve a cada 8',()=>{
 const f=s=>L.faseDe('gordura',s);
 a.deepEqual([1,2,3,8,9,16,17,40].map(s=>f(s).n),['Adaptação','Adaptação','Base','Base','Ritmo','Ritmo','Reta final','Reta final']);
 a.deepEqual([2,7,8,9,16,17,24].map(s=>[f(s).series,f(s).cardio]),[[2,30],[3,40],[2,30],[3,45],[2,35],[3,50],[2,40]]);
 a.ok(f(8).leve&&!f(9).leve);a.equal(L.nSeries('gordura',8,0),2);
 const c=(k,s)=>L.roteiroCardio(F.find(t=>t.k===k),'gordura',s).passos.length;
 a.deepEqual([c('car1',2),c('car1',3),c('car1',9),c('car1',17),c('car1',8)],[2,3,3,3,2]);
 a.equal(L.roteiroCardio(F[5],'recomp',5).passos.length,3);a.equal(L.roteiroCardio(F[5],'recomp',4).passos.length,2);
});
test('meta de peso: previsão e paradas',()=>{
 const h='2026-12-27',p=L.previsao({peso:79,alvo:68,pesos:[],hoje:h});
 a.deepEqual(p.sem,[20,30]);a.equal(p.datas[0],'2027-05-16');a.deepEqual(L.marcos(79,68),[75.5,71.5,68]);
 const ps=r=>[...Array(28)].map((_,i)=>({d:L.addDias(h,i-27),v:76-r*i/7}));
 const q=L.previsao({peso:74,alvo:68,pesos:ps(.5),hoje:h});a.ok(q.real&&Math.abs(q.ritmo+.5)<1e-6);a.equal(q.sem[0],12);
 a.ok(L.previsao({peso:76,alvo:68,pesos:ps(0),hoje:h}).parado);a.ok(L.previsao({peso:68,alvo:68,pesos:[],hoje:h}).chegou);
});
test('intensivo: calorias com piso, prazo, trava e conferência semanal',()=>{
 const p={peso:79,altura:178,idade:26,sexo:'M',nivel:'sentado'},h='2026-12-27',m=L.metas(p,'intensivo');
 a.equal(m.kcal,1800);a.equal(m.prot,160);a.equal(L.metas({...p,peso:70},'intensivo').kcal,1800);
 a.equal(L.addDias(h,L.DIAS_INT),'2027-02-28');
 a.equal(L.podeIntensivo(p,null,h),'');a.match(L.podeIntensivo({...p,idade:17},null,h),/18/);a.match(L.podeIntensivo({...p,peso:70},null,h),/Perder gordura/);a.match(L.podeIntensivo(p,'2026-12-01',h),/26\/01\/2027/);
 const j=L.projecao(p,1800,h,'2027-02-28',h);a.ok(j[0]>=68&&j[0]<=70&&j[1]>j[0]&&j[1]<=73,j.join());
 const c=L.cardapio(L.SEL_INT,m,'intensivo','2027-01');a.deepEqual(c.avisos,[]);
 const conf=(r,k1=20)=>{const dias={},ss=[];for(let i=0;i<=20;i++){dias[L.addDias(h,i)]={peso:78-r*i/7};if(i%3===0)ss.push(feita('peiA',L.addDias(h,i),F[0].ex.slice(0,4).map(e=>({id:e.id,s:[{kg:i>=18?k1:20,r:10,ok:1}]}))))}return L.conferencia({dias,ss,ids:F[0].ex.map(e=>e.id),desde:h,hoje:L.addDias(h,20)})};
 a.equal(conf(.9).titulo,'No ritmo');a.equal(conf(1.6).ajuste,150);a.equal(conf(.1).ajuste,0);a.match(conf(.1).titulo,/pouco/);a.match(conf(.9,16).titulo,/cargas/);
 a.equal(L.conferencia({dias:{},ss:[],ids:[],desde:h,hoje:L.addDias(h,5)}).falta,8);
 a.deepEqual([1,2,5,6,9].map(s=>[L.faseDe('intensivo',s).series,L.faseDe('intensivo',s).fim]),[[3,30],[3,35],[2,35],[3,40],[3,40]]);
});
test('cardápio sem café e com fruta no lanche',()=>{
 const m={kcal:1800,prot:160},op={semCafe:true,lancheFruta:true};
 for(let k=1;k<=12;k++){const c=L.cardapio(L.SEL_INT,m,'intensivo','2027-'+L.pad(k),op);a.deepEqual(c.avisos,[]);
  for(const d of c.dias){a.deepEqual(d.ref.map(r=>r.k),['almoco','lanche','jantar']);a.equal(d.ref[1].itens.length,1);a.ok(['banana','maca','laranja','mamao'].includes(d.ref[1].itens[0].id));a.ok(d.ref[0].itens.some(i=>i.id==='ovo'))}}
 a.deepEqual(L.faltaGrupo(['frango-peito','arroz','banana'],op),[]);a.deepEqual(L.faltaGrupo(['frango-peito','arroz'],op),['fruta']);
 a.equal(L.cardapio(L.SEL_INT,m,'intensivo','2027-01',{semCafe:true}).dias[0].ref.length,3);a.equal(L.cardapio(L.SEL_INT,m,'intensivo','2027-01',{lancheFruta:true}).dias[0].ref.length,4);
});
test('escrever o que comeu',()=>{
 const f=t=>{const r=L.lerComida(t);return r.itens.map(i=>i.id+':'+i.g).join(' ')+(r.nao.length?' ?'+r.nao.join('/'):'')};
 for(const id in L.TODOS)a.ok(L.NOMES[id],'sem nome: '+id);for(const id in L.NOMES)a.ok(L.TODOS[id],'sem alimento: '+id);
 const casos={
  'hoje vou comer 4 ovos, 2 concha de arroz e alface':'ovo:200 arroz:200 alface:40','4 ovos 2 conchas de arroz alface':'ovo:200 arroz:200 alface:40',
  'arroz 150g, frango 200 g':'arroz:150 frango-peito:200','frango 200g arroz 100g':'frango-peito:200 arroz:100','arroz: 2 conchas':'arroz:200','ovos 4':'ovo:200','200g de frango':'frango-peito:200','200 frango':'frango-peito:200',
  '1 concha e meia de arroz':'arroz:150','uma e meia concha de feijão':'feijao:135','1 pão e meio':'pao-frances:75','meia dúzia de ovos':'ovo:300','1,5 concha de arroz':'arroz:150','½ mamão':'mamao:150',
  '2 pães franceses com manteiga':'pao-frances:100 manteiga-zero:5','3 colheres de sopa de arroz':'arroz:75','2 colheres de arroz':'arroz:50','1 colher de servir de arroz':'arroz:50','1 colher de chá de azeite':'azeite:5',
  '2 filés de frango':'frango-peito:240','1 bife':'patinho:100','1 bife de fígado':'figado:100','3 ovos fritos':'ovo-seco:150 manteiga-zero:10','4 ovos fritos na manteiga, arroz':'ovo-seco:200 arroz:100 manteiga-zero:10','4 ovos fritos sem nada':'ovo-seco:200','4 ovos frito sem óleo nem manteiga e alface':'ovo-seco:200 alface:40','2 ovos fritos no óleo':'ovo-frito:100',
  '2 ovos na manteiga':'ovo:100 manteiga-zero:5','4 ovos fritos com 1 colher de chá de manteiga':'ovo-seco:200 manteiga-zero:5','2 ovos fritos na manteiga e pão com manteiga':'ovo-seco:100 pao-frances:50 manteiga-zero:10','2 ovos fritos no azeite':'ovo-seco:100 azeite:5','2 ovos fritos na água com sal':'ovo-seco:100','3 ovos mexidos na manteiga':'ovo:150 manteiga-zero:10','4 ovos cozidos':'ovo:200','frango na manteiga':'frango-peito:120 manteiga-zero:5','1 lata de atum':'atum:120','2 fatias de pão integral':'pao-integral:50','1 fatia de queijo minas':'queijo-minas:30',
  'café sem açúcar':'cafe:50','arroz sem feijão':'arroz:100','coca zero':'refri-zero:350','1 copo de leite desnatado':'leite-desnatado:200','batata doce cozida 300g':'batata-doce:300','2 fatias de pizza':'pizza:240','castanha do pará 2':'castanha-para:10',
  '5 folhas de alface':'alface:50','2 bananas, 1 maçã':'banana:140 maca:130','2 ovos e 2 ovos':'ovo:200','4 ovos, jiló':'ovo:200 ?jilo','':'','abc':' ?abc','duas bananas e seis ovos':'banana:140 ovo:300','omelete de 3 ovos com queijo':'ovo:150 mucarela:20','meia pizza':'pizza:480','pizza':'pizza:120','20 uvas':'uva:160','1 barra de chocolate':'chocolate:90','1 barrinha de cereal':'barra-cereal:22','1 kg de frango':'frango-peito:1000','2 ovos mexidos':'ovo:100','salada':'salada:100','brócolis':'brocolis:80','4 ovos fritos na manteiga comum':'ovo-seco:200 manteiga:10','2 ovos fritos na manteiga zero gordura e arroz':'ovo-seco:100 arroz:100 manteiga-zero:5','2 ovos fritos na manteiga 0 gordura':'ovo-seco:100 manteiga-zero:5','pão com manteiga com sal':'pao-frances:50 manteiga:5'};
 Object.assign(casos,{ // do jeito que o ditado do celular escreve
  'quatro ovos duas conchas de arroz e alface':'ovo:200 arroz:200 alface:40','hoje eu almocei um bife duas colheres de arroz e uma salada':'patinho:100 arroz:50 salada:100','duzentos gramas de peito de frango cento e cinquenta gramas de arroz':'frango-peito:200 arroz:150',
  'cento e vinte e cinco gramas de arroz e duas bananas':'arroz:125 banana:140','comi uma marmita com arroz feijão carne moída e farofa':'arroz:100 feijao:90 carne-moida:100 farofa:30','1 arroz, 1 feijão':'arroz:100 feijao:90','um prato de arroz feijão e frango':'arroz:150 feijao:90 frango-peito:120','1 prato de macarrão':'macarrao:250',
  'salada de alface com tomate':'alface:40 tomate:80','um hambúrguer com batata frita':'sanduiche:250 batata-frita:100','200g de hambúrguer':'hamburguer:200','uma coxinha e um pastel de carne':'coxinha:80 pastel:80','macarrão com carne moída um prato fundo':'macarrao:110 carne-moida:100','suco de manga e 1 maçã':'suco:300 maca:130','vinte uvas':'uva:160'});
 for(const k in casos)a.equal(f(k),casos[k],k);
 const r=L.lerComida('4 ovos, 2 concha de arroz e alface');a.equal(r.kcal,552);a.equal(r.itens[0].q,'4 ovos (200 g)');a.equal(r.itens[1].q,'2 conchas (200 g)');a.ok(r.itens[2].media);
 a.equal(L.lerComida('2 conchas de arroz',{arroz:240}).kcal,307);
 const p={peso:79,altura:178,idade:26,sexo:'M',nivel:'sentado'};a.equal(L.gastoDia(p),L.metas(p,'intensivo').gasto);a.equal(L.gastoDia(p,30)-L.gastoDia(p),160);
});
test('várias refeições na mesma frase',()=>{
 const f=t=>L.separaRefeicoes(t).map(x=>(x.r||'-')+': '+x.t).join(' / '),casos={
  'no almoço comi 4 ovos e 2 conchas de arroz e no jantar frango com salada':'almoco: comi 4 ovos e 2 conchas de arroz / jantar: frango com salada','4 ovos no almoço e frango com batata doce no jantar':'almoco: 4 ovos / jantar: frango com batata doce',
  'almocei arroz feijão e bife, à tarde comi uma banana e jantei 3 ovos mexidos':'almoco: arroz feijão e bife / lanche: comi uma banana / jantar: 3 ovos mexidos','comi 4 ovos no almoço e no jantar um filé de frango':'almoco: comi 4 ovos / jantar: um filé de frango',
  'Almoço: 200g de frango e arroz. Jantar: 2 ovos':'almoco: 200g de frango e arroz / jantar: 2 ovos','4 ovos e arroz':'-: 4 ovos e arroz','comi um lanche':'-: comi um lanche','4 ovos. jantei frango':'-: 4 ovos / jantar: frango','no almoço':'-: no almoço','uma maçã de tarde':'lanche: uma maçã','no lanche uma banana':'lanche: uma banana','':'-: '};
 for(const k in casos)a.equal(f(k),casos[k],k);
});
test('guia cobre toda a ficha e os desenhos existem',()=>{
 const fs=require('fs'),path=require('path'),r=path.join(__dirname,'..');global.window={};require('../guia.js');const G=window.GUIA;delete global.window;const sw=fs.readFileSync(path.join(r,'sw.js'),'utf8');
 for(const t of L.FICHA())for(const e of t.ex){const g=G[e.id];a.ok(g,e.id);a.ok(g.c.length>=3&&g.e.length>=2&&g.s&&g.m,e.id);g.l.forEach((_,i)=>{const f=`guia/${g.d||e.id}-${i+1}.webp`;a.ok(fs.existsSync(path.join(r,f)),f);a.ok(sw.includes(`'${f}'`),f)})}
});
