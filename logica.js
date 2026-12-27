// Contas do app (metas, fila de treinos, progressão de carga, revisão de 4 semanas).
// Sem tela nem banco aqui: dá para testar com `node testes/logica.test.js`.
(function(raiz){
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const dnum=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)/864e5};
const addDias=(s,n)=>{const t=new Date((dnum(s)+n)*864e5);return t.getUTCFullYear()+'-'+pad(t.getUTCMonth()+1)+'-'+pad(t.getUTCDate())};
const diff=(a,b)=>Math.round(dnum(a)-dnum(b));
const dow=s=>new Date(dnum(s)*864e5).getUTCDay();
const media=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const passo=(v,p)=>Math.round(v/p)*p;

/* ---------- estratégias ---------- */
const ESTRATEGIAS={
 recomp:{n:'Recomposição',d:'Perder gordura e ganhar músculo com o peso quase estável.',kcal:.9,prot:1.8,fim:10,cardio:40,ref:4},
 gordura:{n:'Perder gordura',d:'Calorias mais baixas e mais cardio, mantendo a carga dos exercícios.',kcal:.8,prot:2,fim:15,cardio:45,ref:4},
 intensivo:{n:'Intensivo de 9 semanas',d:'Corte forte com prazo para acabar: esteira todo dia, 4 treinos pesados e pouco carboidrato.',kcal:.7,prot:2,fim:30,cardio:40,ref:4},
 massa:{n:'Ganhar massa',d:'Calorias acima do gasto, menos cardio e mais séries nos exercícios principais.',kcal:1.1,prot:1.8,fim:5,cardio:25,ref:5},
 saude:{n:'Saúde e condicionamento',d:'Manter o peso, ganhar fôlego e força geral.',kcal:1,prot:1.6,fim:10,cardio:40,ref:3}
};

/* ---------- ficha ----------
   pc = peso do corpo (carga opcional) · u = 'rep' ou 'seg' · inc = quanto subir de cada vez (kg) */
const ex=(id,n,min,max,desc,inc,dica,o)=>({id,n,min,max,desc,inc,dica,u:'rep',...o});
const FICHA=()=>[
 {k:'supA',n:'Superior A',t:'forca',ex:[
  ex('supino-halter','Supino reto com halteres',8,12,90,2,'Escápulas juntas no banco. Anote o peso de cada halter.'),
  ex('remada-baixa','Remada baixa no cabo',8,12,90,5,'Peito aberto, puxe o cotovelo para trás sem balançar o tronco.'),
  ex('desenvolvimento','Desenvolvimento com halteres',8,12,90,1,'Sentado, com encosto. Não force a lombar para subir.'),
  ex('puxada-frente','Puxada na frente',8,12,90,5,'Leve a barra até o alto do peito, descendo devagar na volta.'),
  ex('rosca-direta','Rosca com halteres',10,12,60,1,'Cotovelo parado ao lado do corpo.'),
  ex('triceps-corda','Tríceps na corda',10,12,60,2.5,'Estenda até o fim e abra a corda embaixo.')]},
 {k:'infA',n:'Inferior A',t:'forca',ex:[
  ex('leg-press','Leg press',8,12,120,10,'Desça até onde o quadril não descola do banco.'),
  ex('mesa-flexora','Mesa flexora',8,12,90,5,'Volte devagar, em 2 a 3 segundos.'),
  ex('cadeira-extensora','Cadeira extensora',10,12,60,5,'Segure 1 segundo com o joelho estendido.'),
  ex('panturrilha-pe','Panturrilha em pé',10,15,60,5,'Desça até alongar bem e pare 1 segundo em cima.'),
  ex('prancha','Prancha',20,45,60,0,'Barriga e glúteo firmes, sem deixar o quadril cair.',{u:'seg',pc:1})]},
 {k:'car1',n:'Cardio e mobilidade',t:'cardio',ex:[]},
 {k:'supB',n:'Superior B',t:'forca',ex:[
  ex('supino-inclinado','Supino inclinado com halteres',8,12,90,2,'Banco a 30 graus. Anote o peso de cada halter.'),
  ex('puxada-neutra','Puxada com pegada neutra',8,12,90,5,'Comece o movimento pelas costas, não pelo braço.'),
  ex('remada-maquina','Remada na máquina',8,12,90,5,'Peito apoiado no encosto o tempo todo.'),
  ex('elevacao-lateral','Elevação lateral',10,15,60,1,'Suba até a altura do ombro, sem impulso.'),
  ex('rosca-martelo','Rosca martelo',10,12,60,1,'Palmas viradas uma para a outra.'),
  ex('triceps-frances','Tríceps francês no cabo',10,12,60,2.5,'Cotovelos apontados para a frente, sem abrir.')]},
 {k:'infB',n:'Inferior B',t:'forca',ex:[
  ex('agachamento-halter','Agachamento com halter',8,12,120,2,'Halter junto ao peito, joelhos na direção dos pés.'),
  ex('terra-romeno','Terra romeno com halteres',8,12,90,2,'Quadril para trás e costas retas. Pare quando sentir a posterior alongar.'),
  ex('elevacao-quadril','Elevação de quadril',8,12,90,5,'Segure 1 segundo em cima, com o queixo baixo.'),
  ex('panturrilha-sentado','Panturrilha sentado',10,15,60,5,'Movimento completo, sem quicar.'),
  ex('abdominal','Abdominal',10,15,60,2,'Suba o tronco soltando o ar. Use carga só quando ficar fácil.',{pc:1})]},
 {k:'car2',n:'Cardio com ritmo',t:'cardio',ritmo:1,ex:[]}
];
/* ---------- fases ----------
   Perder 5 kg ou mais leva meses, então o plano sobe aos poucos. A musculação segura o músculo; o que cresce é o cardio.
   ritmo = em quais dias de cardio entram os trechos fortes (1 = só no "Cardio com ritmo", 2 = nos dois). */
const FASES={gordura:[
 {n:'Adaptação',de:1,ate:2,series:2,fim:10,cardio:30,ritmo:0,d:'Aprender os movimentos e achar as cargas. O corpo ainda está se acostumando.'},
 {n:'Base',de:3,ate:8,series:3,fim:15,cardio:40,ritmo:1,d:'Uma série a mais em tudo e mais cardio. Suba a carga sempre que o app sugerir.'},
 {n:'Ritmo',de:9,ate:16,series:3,fim:15,cardio:45,ritmo:1,d:'Cardio mais longo, com mais trechos fortes. O objetivo na musculação é seguir subindo ou, no mínimo, manter a carga.'},
 {n:'Reta final',de:17,ate:null,series:3,fim:15,cardio:50,ritmo:2,d:'Os dois dias de cardio têm trechos fortes. Manter as cargas agora é o que protege o músculo.'}],
 // contado do dia em que o intensivo começou; a semana 5 é leve porque o corte é mais forte
 intensivo:[
 {n:'Arranque',de:1,ate:1,series:2,fim:30,cardio:35,ritmo:0,d:'Achar as cargas e criar a rotina da esteira. O peso cai rápido nesta semana, mas boa parte é água.'},
 {n:'Força',de:2,ate:5,series:3,fim:35,cardio:40,ritmo:1,d:'Treino pesado: pare quando sobrarem 1 ou 2 repetições. É a carga alta que segura o músculo.'},
 {n:'Reta final',de:6,ate:null,series:3,fim:40,cardio:45,ritmo:2,d:'Esteira mais longa. Na musculação, o objetivo é manter as cargas até o fim.'}]};
const DIAS_INT=63,ESTEIRA_DOM=30;
const semanaLeve=(estr,sem)=>!!FASES[estr]&&(estr==='intensivo'?sem===5:sem%8===0);
function podeIntensivo(p,ultimo,hoje){
 if(p.idade<18)return 'O intensivo é só para maiores de 18 anos.';
 if(imcDe(p.peso,p.altura)<23)return 'Seu peso já está perto do ideal para um corte tão forte. Use Perder gordura.';
 if(ultimo&&diff(hoje,ultimo)<56)return `Depois de um intensivo, o corpo precisa de pelo menos 8 semanas em ritmo normal. Dá para repetir a partir de ${addDias(ultimo,56).split('-').reverse().join('/')}.`;
 return '';
}
// Estimativa do peso no fim do prazo: gasto do corpo + esteira − comida, mais a água que sai no começo.
// Devolve [cumprindo tudo, cumprindo uns 80%].
function projecao(p,kcal,desde,ate,hoje){
 let w=p.peso;const n=Math.max(0,diff(ate,hoje)),agua=clamp(1-diff(hoje,desde)/10,0,1);
 for(let i=0;i<n;i++)w-=((10*w+6.25*p.altura-5*p.idade+(p.sexo==='F'?-161:5))*(NIVEL[p.nivel]||NIVEL.sentado)+w*2.8-kcal)/7700;
 const perda=p.peso-w,r=v=>Math.round(v*2)/2;return [r(p.peso-perda-2.5*agua),r(p.peso-perda*.8-1.5*agua)];
}
function conferencia({dias,ss,ids,desde,hoje}){
 const n=diff(hoje,desde);if(n<13)return {falta:13-n};
 const m=(a,b)=>Object.entries(dias).filter(([d,x])=>x.peso>0&&d>=addDias(hoje,-a)&&d<=addDias(hoje,-b)).map(([,x])=>x.peso),p0=m(13,7),p1=m(6,0);
 if(p0.length<3||p1.length<3)return {ajuste:0,semDados:1,titulo:'Faltam pesagens',texto:'Pese-se pelo menos 3 vezes por semana para a conferência funcionar.'};
 const de=media(p0),para=media(p1),pct=(para-de)/de*100,v=[];
 for(const id of ids){const h=historico(ss,id).filter(x=>x.data>=desde&&melhor(x)>0);if(h.length>1)v.push((melhor(h[h.length-1])/Math.max(...h.slice(0,-1).map(melhor))-1)*100)}
 const o={de,para,pct,carga:v.length>2?media(v):null};
 if(o.carga!==null&&o.carga<-5)return {...o,ajuste:150,titulo:'As cargas caíram',texto:'É sinal de que falta energia e você pode estar perdendo músculo. Coma 150 kcal a mais por dia, de preferência antes do treino.'};
 if(pct<-1.6)return {...o,ajuste:150,titulo:'Descendo rápido demais',texto:'Você perdeu mais de 1,6% do peso em uma semana. Coma 150 kcal a mais por dia para proteger o músculo.'};
 if(pct>-.4)return {...o,ajuste:0,titulo:'Desceu pouco nesta semana',texto:'Não corte mais comida. Confira as porções, o que ficou fora do cardápio e os dias sem esteira. Sal e noites mal dormidas também seguram água.'};
 return {...o,ajuste:0,titulo:'No ritmo',texto:'O peso está descendo bem e as cargas estão firmes. Siga igual.'};
}
function faseDe(estr,sem){
 const fs=FASES[estr],e=ESTRATEGIAS[estr]||ESTRATEGIAS.recomp;
 if(!fs)return {series:sem<=2?2:3,fim:e.fim,cardio:e.cardio,ritmo:sem>=5?1:0};
 const i=fs.findIndex(f=>!f.ate||sem<=f.ate),f=fs[i],leve=semanaLeve(estr,sem);
 return {...f,i,total:fs.length,leve,...(leve?{series:2,cardio:f.cardio-10,ritmo:0}:{})};
}
const roteiroCardio=(t,estr,sem)=>{
 const f=faseDe(estr,sem),min=f.cardio;
 if(f.ritmo>=(t.ritmo?1:2)){const n=Math.max(4,Math.floor((min-10)/4));
  return {min,passos:['5 min leve para aquecer',`${n} vezes: 1 min forte e 3 min leve`,'5 min leve para soltar']}}
 return {min,passos:[`${min-5} min em ritmo de conversa: esteira inclinada, bicicleta ou elíptico`,'5 min de mobilidade: quadril, tornozelo e coluna']};
};

/* ---------- meta de peso ---------- */
const imcDe=(peso,altura)=>peso/(altura/100)**2;
// Ritmo saudável por semana, em fração do peso: 0,5% a 0,75% para perder; 0,2% a 0,4% para ganhar.
function previsao({peso,alvo,pesos,hoje}){
 const falta=alvo-peso;if(Math.abs(falta)<.05)return {chegou:1};
 const u=pesos.filter(p=>diff(hoje,p.d)<28&&p.d<=hoje);
 if(u.length>=8&&diff(u[u.length-1].d,u[0].d)>=18){ // já dá para usar o ritmo de verdade
  const x=u.map(p=>dnum(p.d)),y=u.map(p=>p.v),mx=media(x),my=media(y);
  const ritmo=x.reduce((s,v,i)=>s+(v-mx)*(y[i]-my),0)/x.reduce((s,v)=>s+(v-mx)**2,0)*7;
  if(ritmo*Math.sign(falta)<.1)return {parado:1,ritmo};
  const n=Math.ceil(falta/ritmo);return {real:1,ritmo,sem:[n,n],datas:[addDias(hoje,n*7),addDias(hoje,n*7)]};
 }
 const [r1,r2]=falta<0?[.0075,.005]:[.004,.002],k=Math.abs(Math.log(alvo/peso)),s=[Math.max(1,Math.round(k/r1)),Math.max(1,Math.round(k/r2))];
 return {sem:s,datas:s.map(n=>addDias(hoje,n*7))};
}
// Divide o caminho em 3 paradas, para ter um alvo mais perto.
const marcos=(de,alvo)=>[1,2,3].map(i=>i===3?alvo:Math.round((de+(alvo-de)*i/3)*2)/2);

/* ---------- metas ---------- */
const NIVEL={sentado:1.45,misto:1.55,ativo:1.7};
function metas(p,estr){
 const e=ESTRATEGIAS[estr]||ESTRATEGIAS.recomp,h=p.altura/100,imc=p.peso/(h*h),notas=[];
 const basal=10*p.peso+6.25*p.altura-5*p.idade+(p.sexo==='F'?-161:5);
 const gasto=basal*(NIVEL[p.nivel]||NIVEL.sentado);
 let f=e.kcal;
 if(f<1&&p.idade<18){f=1;notas.push('Abaixo de 18 anos o app não reduz calorias. Combine isso com um profissional.')}
 else if(f<1&&imc<20){f=1;notas.push('Seu peso já é baixo para a altura, então a meta mantém as calorias em vez de reduzir.')}
 const ref=Math.min(p.peso,27.5*h*h);
 if(ref<p.peso)notas.push(`Proteína calculada sobre ${Math.round(ref)} kg, um peso de referência para a sua altura.`);
 return {kcal:Math.max(kcalMin(p,estr),passo(gasto*f,50)),prot:passo(ref*e.prot,5),agua:clamp(passo(p.peso*35,100),1500,4000),basal:Math.round(basal),gasto:passo(gasto,10),notas};
}
const kcalMin=(p,estr)=>estr==='intensivo'?(p.sexo==='F'?1400:1800):p.sexo==='F'?1200:1500;

/* ---------- balança ----------
   Os campos em kg que são só peso × porcentagem, o peso sem gordura e o IMC saem sozinhos quando ficam em branco. */
const POR_PCT={gorduraKg:'gordura',esqKg:'esq',musculo:'muscPct',aguaKg:'aguaCorp'};
function balanca(x,altura){
 const o={...x},tem=v=>v!==undefined&&v!==null,d1=v=>Math.round(v*10)/10,calc={};
 if(tem(x.peso)){
  if(!tem(x.imc)&&altura)calc.imc=d1(x.peso/(altura/100)**2);
  for(const k in POR_PCT)if(!tem(x[k])&&tem(x[POR_PCT[k]]))calc[k]=d1(x.peso*x[POR_PCT[k]]/100);
  const g=x.gorduraKg??calc.gorduraKg;if(!tem(x.semGordura)&&tem(g)&&g<x.peso)calc.semGordura=d1(x.peso-g);
 }
 return {v:Object.assign(o,calc),calc};
}

/* ---------- alimentos ----------
   kcal e proteína por 100 g do alimento pronto. Fonte: TACO, 2ª ed., NEPA/Unicamp.
   est = não está na TACO nessa forma; valor médio de rótulo ou calculado do alimento cru.
   un = [gramas de uma unidade, singular, plural] · raro = no máximo uma vez por semana */
const GRUPOS={prot:'Carnes, peixes e ovos (almoço e jantar)',carb:'Acompanhamentos',leg:'Feijões',verd:'Verduras e legumes',cafe:'Pães e cereais (café e lanche)',lat:'Proteínas do café e do lanche',fruta:'Frutas',gord:'Gorduras boas'};
const al=(id,g,n,kcal,p,min,max,passo,o)=>({id,g,n,kcal,p,min,max,passo,...o});
const ALIMENTOS=[
 al('frango-peito','prot','Peito de frango grelhado',159,32,60,220,10,{c:1}),al('frango-sobrecoxa','prot','Sobrecoxa de frango sem pele',233,29.2,60,200,10),al('patinho','prot','Patinho grelhado',219,35.9,60,200,10,{c:1}),
 al('carne-moida','prot','Carne moída (acém)',212,26.7,60,200,10,{c:1}),al('lombo','prot','Lombo de porco assado',210,35.7,60,200,10),al('peixe','prot','Peixe branco assado (merluza)',122,26.6,80,250,10,{c:1}),
 al('atum','prot','Atum em lata',166,26.2,60,180,10),al('sardinha','prot','Sardinha em lata',285,15.9,60,130,10),al('figado','prot','Fígado bovino',225,29.9,80,120,10,{raro:1}),
 al('ovo-almoco','prot','Ovos',146,13.3,100,200,50,{un:[50,'ovo','ovos']}),al('tofu','prot','Tofu',64,6.6,100,300,10),
 al('arroz','carb','Arroz branco',128,2.5,50,300,10,{c:1}),al('arroz-integral','carb','Arroz integral',124,2.6,50,300,10),al('batata','carb','Batata cozida',52,1.2,100,400,10,{c:1}),al('batata-doce','carb','Batata-doce cozida',77,.6,80,350,10,{c:1}),
 al('mandioca','carb','Mandioca cozida',125,.6,50,300,10),al('macarrao','carb','Macarrão cozido',155,4.2,60,300,10,{c:1,est:1}),
 al('feijao','leg','Feijão carioca',76,4.8,50,200,10,{c:1}),al('feijao-preto','leg','Feijão preto',77,4.5,50,200,10),al('lentilha','leg','Lentilha',93,6.3,50,200,10),al('grao-de-bico','leg','Grão-de-bico cozido',150,8.9,40,150,10,{est:1}),
 al('alface','verd','Alface',11,1.3,40,40,10,{c:1}),al('tomate','verd','Tomate',15,1.1,80,80,10,{c:1}),al('cenoura','verd','Cenoura crua',34,1.3,60,60,10,{c:1}),al('brocolis','verd','Brócolis cozido',25,2.1,80,80,10,{c:1}),al('couve','verd','Couve refogada',90,1.7,50,50,10),
 al('abobrinha','verd','Abobrinha cozida',15,1.1,80,80,10),al('chuchu','verd','Chuchu cozido',19,.4,80,80,10),al('repolho','verd','Repolho cru',17,.9,60,60,10),al('beterraba','verd','Beterraba crua',49,1.9,50,50,10),al('pepino','verd','Pepino',10,.9,80,80,10),
 al('pao-frances','cafe','Pão francês',300,8,50,100,50,{c:1,un:[50,'pão','pães']}),al('pao-integral','cafe','Pão de forma integral',253,9.4,50,100,25,{c:1,un:[25,'fatia','fatias']}),al('tapioca','cafe','Tapioca (goma)',240,0,40,120,10,{c:1,est:1}),
 al('cuscuz','cafe','Cuscuz de milho',113,2.2,80,280,10),al('aveia','cafe','Aveia em flocos',394,13.9,20,80,10,{c:1}),
 al('ovo','lat','Ovos',146,13.3,50,150,50,{c:1,un:[50,'ovo','ovos']}),al('queijo-minas','lat','Queijo minas frescal',264,17.4,30,80,10,{c:1}),al('mucarela','lat','Muçarela',330,22.6,20,60,10,{est:1}),al('ricota','lat','Ricota',140,12.6,40,120,10),
 al('iogurte','lat','Iogurte natural',51,4.1,170,340,170,{c:1,un:[170,'pote','potes']}),al('iogurte-desnatado','lat','Iogurte natural desnatado',41,3.8,170,340,170,{un:[170,'pote','potes']}),al('leite','lat','Leite integral',61,3.2,200,400,100,{est:1,ml:1}),al('whey','lat','Whey protein',400,80,30,60,30,{est:1,un:[30,'dose','doses']}),
 al('banana','fruta','Banana prata',98,1.3,70,140,70,{c:1,un:[70,'unidade','unidades']}),al('maca','fruta','Maçã',56,.3,130,260,130,{c:1,un:[130,'unidade','unidades']}),al('laranja','fruta','Laranja',37,1,130,260,130,{c:1,un:[130,'unidade','unidades']}),al('mamao','fruta','Mamão papaia',40,.5,100,250,50,{c:1}),
 al('manga','fruta','Manga',51,.9,100,200,50),al('melancia','fruta','Melancia',33,.9,150,300,50),al('abacaxi','fruta','Abacaxi',48,.9,100,200,50),al('morango','fruta','Morango',30,.9,100,200,50),al('uva','fruta','Uva',53,.7,80,160,40),al('goiaba','fruta','Goiaba vermelha',54,1.1,130,260,130,{un:[130,'unidade','unidades']}),al('abacate','fruta','Abacate',96,1.2,50,150,50),
 al('azeite','gord','Azeite de oliva',884,0,5,15,5,{c:1,un:[5,'colher de chá','colheres de chá']}),al('amendoim','gord','Amendoim',544,27.2,10,40,10,{c:1}),al('castanha-caju','gord','Castanha-de-caju',570,18.5,10,40,10),al('castanha-para','gord','Castanha-do-pará',643,14.5,5,10,5,{un:[5,'unidade','unidades']})
];
const REFEICOES={cafe:'Café da manhã',lanche1:'Lanche da manhã',almoco:'Almoço',lanche:'Lanche da tarde',jantar:'Jantar'};
const PARTES={3:{cafe:.26,almoco:.4,jantar:.34},4:{cafe:.22,almoco:.34,lanche:.15,jantar:.29},5:{cafe:.2,lanche1:.1,almoco:.3,lanche:.14,jantar:.26}};
const OBRIG=['prot','carb','cafe','lat'];
// op.semCafe tira o café da manhã; op.lancheFruta deixa o lanche da tarde só com fruta
const obrig=op=>[...OBRIG.filter(g=>!(op.semCafe&&(g==='cafe'||(g==='lat'&&op.lancheFruta)))),...(op.lancheFruta?['fruta']:[])];
const faltaGrupo=(sel,op={})=>obrig(op).filter(g=>!ALIMENTOS.some(a=>a.g===g&&sel.includes(a.id)));
function divide(estr,op){
 const p={...PARTES[(ESTRATEGIAS[estr]||ESTRATEGIAS.recomp).ref]};
 if(op.semCafe)delete p.cafe;if(op.lancheFruta&&p.lanche)p.lanche=.06;
 const fixo=op.lancheFruta&&p.lanche?p.lanche:0,resto=Object.entries(p).reduce((t,[k,v])=>t+(fixo&&k==='lanche'?0:v),0);
 for(const k in p)if(!(fixo&&k==='lanche'))p[k]*=(1-fixo)/resto;
 return p;
}
function qtd(a,g){if(!a.un)return g+(a.ml?' ml':' g');const n=g/a.un[0];return `${n} ${n===1?a.un[1]:a.un[2]} (${g} g)`}
// A mesma semana vale o mês todo. Sai pronta das escolhas e das metas, então acompanha qualquer mudança de estratégia.
function cardapio(sel,meta,estr,mes,op={}){
 const falta=faltaGrupo(sel,op);if(falta.length)return {falta};
 const partes=divide(estr,op),giro=+mes.slice(5,7)+12*+mes.slice(0,4);
 const l={};for(const g in GRUPOS)l[g]=ALIMENTOS.filter(a=>a.g===g&&sel.includes(a.id));
 const raros=l.prot.filter(a=>a.raro),prot=l.prot.length>raros.length?l.prot.filter(a=>!a.raro):l.prot;
 const nozes=l.gord.filter(a=>a.id!=='azeite'),azeite=l.gord.find(a=>a.id==='azeite');
 const fraca=a=>a.p/a.kcal<.11,fortes=prot.filter(a=>!fraca(a)),tres=!partes.lanche,ovo=op.semCafe&&l.lat.find(a=>a.id==='ovo'); // ovo, tofu e sardinha ganham um reforço de proteína
 const pega=(x,i)=>x.length?x[(i+giro)%x.length]:null;
 const dias=[...Array(7)].map((_,d)=>{
  const it=[],usa=(ref,a)=>{if(a&&!it.some(x=>x.ref===ref&&x.a.id===a.id))it.push({ref,a})};
  for(const ref in partes){
   if(ref==='cafe'){usa(ref,pega(l.cafe,d));usa(ref,pega(l.lat,d));usa(ref,pega(l.fruta,d));if(tres){usa(ref,pega(l.lat,d+1));usa(ref,pega(nozes,d))}}
   if(ref==='lanche1'){usa(ref,pega(l.fruta,d+2));usa(ref,pega(nozes,d))}
   if(ref==='lanche'&&op.lancheFruta)usa(ref,pega(l.fruta,d+1));
   else if(ref==='lanche'){usa(ref,pega(l.lat,d+1));usa(ref,l.fruta.length?pega(l.fruta,d+1):null);if(meta.kcal>=1700&&estr!=='intensivo')usa(ref,pega(l.cafe,d+1))}
   if(ref==='almoco'||ref==='jantar'){
    const j=ref==='jantar'?1:0; // o jantar de hoje é o almoço de amanhã: dá para cozinhar uma vez só
    const pr=!j&&d===2&&raros.length&&prot!==l.prot?raros[giro%raros.length]:pega(prot,d+j);usa(ref,pr);if(fraca(pr))usa(ref,pega(fortes,d+j));if(ovo&&pr.id!=='ovo-almoco')usa(ref,ovo); // sem café, os ovos vão para o almoço e o jantar
    if(tres)usa(ref,pega(l.fruta,d+j+1));usa(ref,pega(l.carb,d+j));usa(ref,pega(l.leg,d+j));
    usa(ref,pega(l.verd,2*d+j));if(l.verd.length>2)usa(ref,pega(l.verd,2*d+j+2));if(estr==='intensivo'&&l.verd.length>4)usa(ref,pega(l.verd,2*d+j+4));usa(ref,azeite);
   }
  }
  acerta(it,meta,partes,estr);
  const ref=Object.keys(partes).map(k=>{const o=['cafe','prot','lat','carb','leg','verd','gord','fruta'],i=it.filter(x=>x.ref===k).sort((x,y)=>o.indexOf(x.a.g)-o.indexOf(y.a.g));return {k,n:REFEICOES[k],itens:i.map(x=>({id:x.a.id,n:x.a.n,g:x.g,q:qtd(x.a,x.g),est:x.a.est})),kcal:Math.round(i.reduce((s,x)=>s+x.g*x.a.kcal/100,0)),p:Math.round(i.reduce((s,x)=>s+x.g*x.a.p/100,0))}});
  return {ref,kcal:ref.reduce((s,x)=>s+x.kcal,0),p:ref.reduce((s,x)=>s+x.p,0)};
 });
 const pior=Math.min(...dias.map(d=>d.p)),kc=dias.map(d=>d.kcal);
 return {dias,avisos:[...(pior<meta.prot*.93?[`Em algum dia a proteína chega só a ${pior} g dos ${meta.prot} g. Marque mais fontes de proteína.`]:[]),
  ...(Math.min(...kc)<meta.kcal*.94||Math.max(...kc)>meta.kcal*1.06?['Com estes alimentos, algum dia fica longe da meta de calorias. Marque mais opções.']:[])]};
}
// Ajusta as quantidades aos poucos até chegar perto das metas, sem fugir de porções normais.
function acerta(it,meta,partes,estr){
 const f=meta.kcal/2200,fator=estr==='intensivo'?{prot:.5,carb:.15,leg:.25,lat:.6}:{prot:.25,carb:.45,leg:.4,lat:.4};
 for(const x of it){const a=x.a,m=a.min+(a.max-a.min)*(fator[a.g]||0)*f;x.alvo=clamp(a.min+Math.round((m-a.min)/a.passo)*a.passo,a.min,a.max);x.g=x.alvo}
 const custo=()=>{
  let k=0,p=0,c=0;const m={},mp={};for(const r in partes)m[r]=mp[r]=0;
  for(const x of it){const q=x.g*x.a.kcal/100;k+=q;p+=x.g*x.a.p/100;m[x.ref]+=q;mp[x.ref]+=x.g*x.a.p/100;c+=.4*((x.g-x.alvo)/x.alvo)**2}
  for(const r in m)c+=5*(m[r]/meta.kcal/partes[r]-1)**2+.6*(mp[r]/meta.prot/partes[r]-1)**2;
  return c+1500*(k/meta.kcal-1)**2+1500*Math.min(0,p/meta.prot-1)**2+600*Math.max(0,p/meta.prot-1.03)**2;
 };
 let c=custo();
 const tenta=ms=>{for(const [x,s] of ms){const n=x.g+s*x.a.passo;if(n<x.a.min||n>x.a.max)return null}for(const [x,s] of ms)x.g+=s*x.a.passo;const n=custo();for(const [x,s] of ms)x.g-=s*x.a.passo;return n};
 for(let v=0;v<300;v++){
  let b=null,bc=c-1e-6;const ve=ms=>{const n=tenta(ms);if(n!==null&&n<bc){bc=n;b=ms}};
  for(const x of it)for(const s of [1,-1])ve([[x,s]]);
  if(!b)for(const x of it)for(const y of it)if(x!==y)ve([[x,1],[y,-1]]);
  if(!b)break;for(const [x,s] of b)x.g+=s*x.a.passo;c=bc;
 }
}

/* ---------- treinos ---------- */
const feitas=ss=>ss.filter(s=>s.st==='feita');
const encerradas=ss=>ss.filter(s=>s.st==='feita'||s.st==='pulada');
// A vez é do treino parado há mais tempo; os nunca feitos seguem a ordem da ficha.
function fila(ficha,ss){
 const ult={};for(const s of encerradas(ss))ult[s.k]=Math.max(ult[s.k]||0,s.fim||1);
 return ficha.map((t,i)=>({t,i,u:ult[t.k]||0})).sort((a,b)=>a.u-b.u||a.i-b.i).map(o=>o.t);
}
function semanaTreino(ss,hoje){const d=feitas(ss).map(s=>s.data).sort()[0];return d?Math.max(1,Math.floor(diff(hoje,d)/7)+1):1}
const nSeries=(estr,sem,i)=>estr==='massa'&&sem>=7&&i<2?4:faseDe(estr,sem).series;
const segunda=d=>addDias(d,-((dow(d)+6)%7));
// Semana de segunda a domingo: o que foi feito e o que está previsto daqui para a frente.
function agenda(ficha,ss,hoje,descanso){
 const f=fila(ficha,ss),ini=segunda(hoje);let q=0;
 return [...Array(7)].map((_,i)=>{
  const d=addDias(ini,i),fe=feitas(ss).filter(s=>s.data===d),o={d,feitos:fe,descanso:descanso.includes(dow(d))};
  if(d>=hoje&&!fe.length&&!o.descanso&&f.length)o.prev=f[q++%f.length];
  return o;
 });
}

/* ---------- progressão de carga ---------- */
function historico(ss,id){
 return feitas(ss).filter(s=>s.ex).sort((a,b)=>a.fim-b.fim).flatMap(s=>{
  const e=s.ex.find(x=>x.id===id);if(!e)return [];
  const ok=e.s.filter(x=>x.ok&&x.r>0);return ok.length?[{data:s.data,plan:e.s.length,s:ok}]:[]});
}
const arred=(v,inc)=>inc>0?Math.max(inc,Math.round(v/inc)*inc):v;
function sugestao(ss,e,hoje){
 const h=historico(ss,e.id),u=h[h.length-1];
 if(!u)return {tipo:'novo',kg:null,r:e.min};
 const base=Math.max(...u.s.map(x=>x.kg||0)),menor=Math.min(...u.s.map(x=>x.r)),r=clamp(menor+1,e.min,e.max);
 const cheio=x=>x.s.length>=x.plan&&x.s.every(y=>(y.kg||0)===Math.max(...x.s.map(z=>z.kg||0))&&y.r>=e.max);
 const curto=x=>x.s.every(y=>y.r<e.min);
 if(base>0&&diff(hoje,u.data)>21)return {tipo:'volta',kg:arred(base*.9,e.inc),r:e.min,de:base};
 if(cheio(u)){
  if(base>0&&e.inc>0)return {tipo:'sobe',kg:base+e.inc,r:e.min,de:base};
  return {tipo:'dificil',kg:base||null,r:e.max};
 }
 const a=h[h.length-2];
 if(base>0&&e.inc>0&&a&&curto(u)&&curto(a)&&Math.max(...a.s.map(x=>x.kg||0))<=base){
  const novo=Math.min(base-e.inc,arred(base*.9,e.inc));
  if(novo>0)return {tipo:'desce',kg:novo,r:e.min,de:base};
 }
 return {tipo:'mantem',kg:base||null,r};
}
const forca=(kg,r)=>kg*(1+r/30);
const melhor=x=>Math.max(...x.s.map(y=>y.kg>0?forca(y.kg,y.r):0));

/* ---------- séries para os gráficos ---------- */
function mediaMovel(pts,n=7){return pts.map(p=>({d:p.d,v:media(pts.filter(q=>diff(p.d,q.d)>=0&&diff(p.d,q.d)<n).map(q=>q.v))}))}

/* ---------- revisão de 4 semanas ---------- */
function revisao({dias,medidas,ss,estr,desde,hoje,porSemana,ids}){
 const n=diff(hoje,desde),falta=Math.max(0,28-n);
 const naFaixa=(a,b)=>d=>d>=a&&d<=b;
 const pesos=(a,b)=>Object.entries(dias).filter(([d,x])=>x.peso>0&&naFaixa(a,b)(d)).map(([,x])=>x.peso);
 const p0=pesos(desde,addDias(desde,6)),p1=pesos(addDias(hoje,-6),hoje);
 const r={falta,peso:null,cintura:null,carga:null};
 r.presenca=feitas(ss).filter(s=>naFaixa(desde,hoje)(s.data)).length/Math.max(1,porSemana*(n+1)/7);
 if(n>=14&&p0.length>1&&p1.length>1){const a=media(p0),b=media(p1);r.peso={de:a,para:b,pct:(b-a)/a*100}}
 const cs=Object.entries(medidas).filter(([d,m])=>m.cintura>0&&naFaixa(addDias(desde,-7),hoje)(d)).sort(([a],[b])=>a<b?-1:1);
 if(cs.length>1&&diff(cs[cs.length-1][0],cs[0][0])>=10)r.cintura={de:cs[0][1].cintura,para:cs[cs.length-1][1].cintura};
 const v=[];
 for(const id of ids){const h=historico(ss,id).filter(x=>naFaixa(desde,hoje)(x.data)&&melhor(x)>0);if(h.length<2)continue;
  const meio=addDias(desde,Math.floor(n/2)),a=h.filter(x=>x.data<=meio),b=h.filter(x=>x.data>meio);
  if(a.length&&b.length)v.push((Math.max(...b.map(melhor))/Math.max(...a.map(melhor))-1)*100)}
 if(v.length>2)r.carga=media(v);
 return Object.assign(r,decidir(r,estr));
}
function decidir(r,estr){
 const m=(t,x)=>({ajuste:0,titulo:t,texto:x});
 if(!r.peso)return {...m('Faltam pesagens','Para comparar, preciso de pelo menos duas pesagens na primeira semana e duas nos últimos 7 dias.'),semDados:true};
 if(r.presenca<.6)return m('Primeiro, a frequência','Você fez menos de 60% dos treinos do período. Antes de mexer nas calorias, vale acertar os dias de treino.');
 const p=r.peso.pct,c=r.cintura?r.cintura.para-r.cintura.de:null;
 const mais=(t,x)=>({ajuste:150,titulo:t,texto:x}),menos=(t,x)=>({ajuste:-150,titulo:t,texto:x});
 if(estr==='massa'){
  if(p<.5)return mais('Comer um pouco mais','O peso quase não subiu. Mais 150 kcal por dia ajudam a ganhar massa.');
  if(p>2.5)return menos('Subindo rápido demais','O peso subiu mais do que o esperado para ganhar massa. Menos 150 kcal por dia seguram a gordura.');
  return m('Manter','O peso está subindo no ritmo certo.');
 }
 if(estr==='gordura'){
  if(p<-4)return mais('Descendo rápido demais','Você perdeu mais de 1% do peso por semana. Mais 150 kcal por dia ajudam a proteger o músculo.');
  if(p>-1&&!(c!==null&&c<=-1.5))return menos('Ajustar as calorias','Peso e cintura quase não desceram. Menos 150 kcal por dia devem retomar a queda.');
  return m('Manter','A queda está no ritmo certo.');
 }
 if(estr==='saude')return Math.abs(p)>3?m('Peso mudou bastante','Seu peso variou mais de 3% no período. Confira se era isso que você queria e, se não for, ajuste as metas.'):m('Manter','Peso estável e treinos em dia.');
 if(p<-3)return mais('Descendo rápido demais','Na recomposição o peso deve mudar pouco. Mais 150 kcal por dia ajudam a proteger o músculo.');
 if(p>1&&(c===null||c>=0))return menos('Ajustar as calorias',c===null?'O peso subiu mais de 1% e não há medida de cintura para comparar. Menos 150 kcal por dia corrigem o rumo.':'O peso subiu e a cintura não diminuiu. Menos 150 kcal por dia corrigem o rumo.');
 if(r.carga!==null&&r.carga<=0&&p<-1)return mais('Cargas paradas','O peso caiu e as cargas não subiram. Mais 150 kcal por dia dão energia para treinar melhor.');
 if(c!==null&&c<0&&r.carga>0)return m('Manter, está funcionando','A cintura diminuiu e as cargas subiram. É isso que a recomposição procura.');
 if(r.carga!==null&&r.carga<=0)return m('Manter as calorias e olhar o descanso','As cargas não subiram. Confira o sono, a proteína e se as últimas repetições estão difíceis de verdade.');
 return m('Manter','Nada pede mudança agora. Siga registrando peso e cintura.');
}

const SEL_INT=['frango-peito','arroz','batata','batata-doce','feijao','alface','tomate','cenoura','brocolis','repolho','pepino','aveia','pao-integral','ovo','iogurte','banana','maca','laranja','mamao','azeite'];
const L={DIAS_INT,ESTEIRA_DOM,SEL_INT,podeIntensivo,projecao,conferencia,FASES,faseDe,semanaLeve,imcDe,previsao,marcos,balanca,GRUPOS,ALIMENTOS,REFEICOES,PARTES,faltaGrupo,cardapio,pad,iso,dnum,addDias,diff,dow,media,clamp,segunda,ESTRATEGIAS,FICHA,roteiroCardio,metas,kcalMin,feitas,encerradas,fila,semanaTreino,nSeries,agenda,historico,sugestao,forca,melhor,mediaMovel,revisao,decidir};
if(typeof module!=='undefined')module.exports=L;else raiz.L=L;
})(typeof window!=='undefined'?window:globalThis);
