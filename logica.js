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
 intensivo:{n:'Intensivo com prazo',d:'Corte forte com prazo para acabar: esteira todo dia, 5 treinos de musculação e pouco carboidrato.',kcal:.7,prot:2,fim:30,cardio:40,ref:4},
 massa:{n:'Ganhar massa',d:'Calorias acima do gasto, menos cardio e mais séries nos exercícios principais.',kcal:1.1,prot:1.8,fim:5,cardio:25,ref:5},
 saude:{n:'Saúde e condicionamento',d:'Manter o peso, ganhar fôlego e força geral.',kcal:1,prot:1.6,fim:10,cardio:40,ref:3}
};

/* ---------- ficha ----------
   pc = peso do corpo (carga opcional) · u = 'rep' ou 'seg' · inc = quanto subir de cada vez (kg) */
const ex=(id,n,min,max,desc,inc,dica,o)=>({id,n,min,max,desc,inc,dica,u:'rep',...o});
// Prioridade no superior (4 dias). Perna 1 vez por semana, para manter. A ordem é a da semana, de segunda a sábado.
const FICHA=()=>[
 {k:'peiA',n:'Peito A',d:'Peito, ombro, tríceps e abdômen',t:'forca',ex:[
  ex('supino-halter','Supino reto com halteres',8,12,120,2,'Escápulas juntas no banco. Anote o peso de cada halter.'),
  ex('crucifixo-maquina','Crucifixo na máquina',10,15,60,5,'Feche apertando o peito e segure 1 segundo.'),
  ex('desenvolvimento','Desenvolvimento com halteres',8,12,90,1,'Sentado, com encosto. Não force a lombar para subir.'),
  ex('elevacao-lateral','Elevação lateral',10,15,60,1,'Suba até a altura do ombro, sem impulso.'),
  ex('triceps-corda','Tríceps na corda',10,12,60,2.5,'Estenda até o fim e abra a corda embaixo.'),
  ex('prancha','Prancha',20,45,60,0,'Barriga e glúteo firmes, sem deixar o quadril cair.',{u:'seg',pc:1})]},
 {k:'cosA',n:'Costas A',d:'Costas e bíceps',t:'forca',ex:[
  ex('puxada-frente','Puxada na frente',8,12,120,5,'Leve a barra até o alto do peito, descendo devagar na volta.'),
  ex('remada-baixa','Remada baixa no cabo',8,12,120,5,'Peito aberto, puxe o cotovelo para trás sem balançar o tronco.'),
  ex('crucifixo-inverso','Crucifixo inverso no banco',10,15,60,1,'Carga leve. Abra os braços sem jogar o tronco.'),
  ex('rosca-direta','Rosca com halteres',10,12,60,1,'Cotovelo parado ao lado do corpo.'),
  ex('rosca-scott','Rosca scott na máquina',10,12,60,2.5,'Braço apoiado o tempo todo. Não solte o peso embaixo.')]},
 {k:'inf',n:'Inferior',d:'Pernas, glúteo e abdômen',t:'forca',ex:[
  ex('leg-press','Leg press',8,12,120,10,'Desça até onde o quadril não descola do banco.'),
  ex('terra-romeno','Terra romeno com halteres',8,12,90,2,'Quadril para trás e costas retas. Pare quando sentir a posterior alongar.'),
  ex('cadeira-extensora','Cadeira extensora',10,12,60,5,'Segure 1 segundo com o joelho estendido.'),
  ex('mesa-flexora','Mesa flexora',8,12,90,5,'Volte devagar, em 2 a 3 segundos.'),
  ex('elevacao-quadril','Elevação de quadril',8,12,90,5,'Segure 1 segundo em cima, com o queixo baixo.'),
  ex('panturrilha-pe','Panturrilha em pé',10,15,60,5,'Desça até alongar bem e pare 1 segundo em cima.'),
  ex('abdominal','Abdominal',10,15,60,2,'Suba o tronco soltando o ar. Use carga só quando ficar fácil.',{pc:1})]},
 {k:'peiB',n:'Peito B',d:'Peito, ombro e tríceps',t:'forca',ex:[
  ex('supino-inclinado','Supino inclinado com halteres',8,12,120,2,'Banco a 30 graus. Anote o peso de cada halter.'),
  ex('supino-maquina','Supino na máquina',8,12,120,5,'Alças na linha do meio do peito. Volte devagar.'),
  ex('desenvolvimento-maquina','Desenvolvimento na máquina',8,12,90,5,'Costas no encosto. Suba sem travar os cotovelos.'),
  ex('lateral-cabo','Elevação lateral no cabo',10,15,60,1,'Um braço de cada vez, até a altura do ombro.'),
  ex('triceps-frances','Tríceps francês no cabo',10,12,60,2.5,'Cotovelos apontados para a frente, sem abrir.')]},
 {k:'cosB',n:'Costas B',d:'Costas, bíceps e abdômen',t:'forca',ex:[
  ex('puxada-neutra','Puxada com pegada neutra',8,12,120,5,'Comece o movimento pelas costas, não pelo braço.'),
  ex('remada-maquina','Remada na máquina',8,12,120,5,'Peito apoiado no encosto o tempo todo.'),
  ex('puxada-reta','Puxada com braços retos',10,15,60,2.5,'Braços quase esticados. Leve a barra até as coxas usando as costas.'),
  ex('rosca-martelo','Rosca martelo',10,12,60,1,'Palmas viradas uma para a outra.'),
  ex('abdominal-infra','Abdominal infra',10,15,60,0,'Suba o quadril com a barriga, sem dar impulso com as pernas.',{pc:1})]},
 {k:'car1',n:'Cardio e mobilidade',t:'cardio',ritmo:1,ex:[]}
];
// nomes dos treinos da primeira divisão, para o histórico continuar legível
const ANTIGOS={supA:'Superior A',infA:'Inferior A',supB:'Superior B',infB:'Inferior B',car2:'Cardio com ritmo'};
/* ---------- fases ----------
   Perder 5 kg ou mais leva meses, então o plano sobe aos poucos. A musculação segura o músculo; o que cresce é o cardio.
   ritmo = quando entram os trechos fortes (1 = no treino de cardio marcado com ritmo, 2 = em qualquer cardio). */
const FASES={gordura:[
 {n:'Adaptação',de:1,ate:2,series:2,fim:10,cardio:30,ritmo:0,d:'Aprender os movimentos e achar as cargas. O corpo ainda está se acostumando.'},
 {n:'Base',de:3,ate:8,series:3,fim:15,cardio:40,ritmo:1,d:'Uma série a mais em tudo e mais cardio. Suba a carga sempre que o app sugerir.'},
 {n:'Ritmo',de:9,ate:16,series:3,fim:15,cardio:45,ritmo:1,d:'Cardio mais longo, com mais trechos fortes. O objetivo na musculação é seguir subindo ou, no mínimo, manter a carga.'},
 {n:'Reta final',de:17,ate:null,series:3,fim:15,cardio:50,ritmo:2,d:'O dia de cardio segue com trechos fortes. Manter as cargas agora é o que protege o músculo.'}],
 // contado do dia em que o intensivo começou; a semana 5 é leve porque o corte é mais forte
 intensivo:[
 {n:'Arranque',de:1,ate:1,series:3,fim:30,cardio:35,ritmo:0,d:'Achar as cargas, parando com 2 ou 3 repetições de sobra, e criar a rotina da esteira. O peso cai rápido nesta semana, mas boa parte é água.'},
 {n:'Força',de:2,ate:5,series:3,fim:35,cardio:40,ritmo:1,d:'Treino pesado: pare quando sobrarem 1 ou 2 repetições. É a carga alta que segura o músculo.'},
 {n:'Reta final',de:6,ate:null,series:3,fim:40,cardio:45,ritmo:2,d:'Esteira mais longa. Na musculação, o objetivo é manter as cargas até o fim.'}]};
const DIAS_INT=63,ESTEIRA_DOM=30;
// O início pode mudar enquanto nenhum treino foi feito: de hoje a 30 dias, deixando pelo menos 4 semanas até o prazo.
function podeInicio(d,hoje,prazo){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(d||''))return 'Escolha o dia em que você vai começar.';
 if(d<hoje)return 'Escolha hoje ou um dia que ainda vai chegar.';
 if(d>addDias(hoje,30))return 'Escolha um dia nos próximos 30 dias.';
 return diff(prazo,d)<27?`Assim sobram menos de 4 semanas até o prazo. Escolha um dia mais cedo.`:'';
}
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
  return {min,passos:['5 min leve para aquecer',`${n} vezes: 1 min forte e 3 min leve`,'5 min leve e depois mobilidade de quadril, tornozelo e coluna']}}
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
// No intensivo, os exercícios principais de peito e costas ganham uma 4ª série a partir da semana 2 (menos na semana leve).
const PRINCIPAIS=new Set(['supino-halter','supino-inclinado','supino-maquina','puxada-frente','remada-baixa','puxada-neutra','remada-maquina']);
const nSeries=(estr,sem,i,id)=>estr==='massa'&&sem>=7&&i<2||estr==='intensivo'&&sem>=2&&!semanaLeve(estr,sem)&&PRINCIPAIS.has(id)?4:faseDe(estr,sem).series;
// Minutos de musculação: 45 s por série, o descanso, 45 s para trocar de aparelho e 8 min de aquecimento.
const AQUECE=8,minForca=(t,estr,sem)=>(t.ex||[]).reduce((a,e,i)=>a+nSeries(estr,sem,i,e.id)*(45+e.desc)+45,0)/60+AQUECE;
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

/* ---------- escrever o que comeu ----------
   "4 ovos, 2 conchas de arroz e alface" vira alimentos, gramas e calorias.
   Extras: comidas que não entram no cardápio, mas a pessoa pode comer. Mesma fonte (TACO); est = média de rótulo. */
const exx=(id,g,n,kcal,p,u,o)=>({id,g,n,kcal,p,u,...o});
const EXTRAS=[
 exx('ovo-frito','prot','Ovo frito no óleo',240,15.6,50),exx('ovo-seco','prot','Ovo frito, sem a gordura',146,13.3,50),exx('clara','prot','Clara de ovo cozida',59,13.4,35),exx('frango-cozido','prot','Peito de frango cozido',163,31.5,120),exx('frango-milanesa','prot','Frango à milanesa',221,28.5,120),
 exx('frango-coxa','prot','Coxa de frango assada',215,28.5,60),exx('contrafile','prot','Contrafilé grelhado',278,32.4,100),exx('picanha','prot','Picanha grelhada',289,26.4,100),exx('costela','prot','Costela bovina assada',373,28.8,100),
 exx('linguica','prot','Linguiça de porco frita',280,20.5,60),exx('salsicha','prot','Salsicha',257,13,45,{est:1}),exx('hamburguer','prot','Hambúrguer bovino (só a carne)',210,13.2,80),exx('bacon','prot','Bacon frito',540,37,10,{est:1}),
 exx('salmao','prot','Salmão grelhado',229,23.9,120),exx('tilapia','prot','Tilápia grelhada',128,26,120,{est:1}),exx('camarao','prot','Camarão cozido',90,19,10),exx('presunto','lat','Presunto',94,14.3,15),exx('peito-peru','lat','Peito de peru',105,18,15,{est:1}),exx('mortadela','lat','Mortadela',269,12,15),
 exx('batata-frita','carb','Batata frita',267,5,100),exx('farofa','carb','Farofa',406,2.1,30),exx('farinha','carb','Farinha de mandioca',365,1.2,15),exx('macarrao-inst','carb','Macarrão instantâneo (pacote)',436,8.8,80),exx('milho','carb','Milho verde',98,3.2,100),exx('pure','carb','Purê de batata',110,2,100,{est:1}),exx('polenta','carb','Polenta',103,2.3,100),
 exx('feijoada','leg','Feijoada',117,8.7,250),exx('ervilha','leg','Ervilha em lata',74,4.6,50),
 exx('salada','verd','Salada de folhas e legumes',18,1.2,100,{est:1}),exx('espinafre','verd','Espinafre refogado',67,2.7,50),exx('abobora','verd','Abóbora cozida',48,1.4,80),exx('rucula','verd','Rúcula',13,1.8,30),exx('couve-flor','verd','Couve-flor cozida',19,1.2,80),exx('berinjela','verd','Berinjela cozida',19,.7,80),exx('quiabo','verd','Quiabo',30,1.9,80),exx('vagem','verd','Vagem',25,1.8,80),exx('cebola','verd','Cebola',39,1.7,30),exx('molho-tomate','verd','Molho de tomate',38,1.4,60),
 exx('leite-desnatado','lat','Leite desnatado',35,3.4,200,{ml:1,est:1}),exx('requeijao','lat','Requeijão',257,9.6,15),exx('manteiga-zero','gord','Manteiga zero gordura',0,0,5,{est:1}),exx('manteiga','gord','Manteiga comum',726,.4,5),exx('margarina','gord','Margarina',596,0,5),exx('oleo','gord','Óleo',884,0,5),exx('maionese','gord','Maionese',302,.6,12),exx('pasta-amendoim','gord','Pasta de amendoim',600,25,15,{est:1}),
 exx('pera','fruta','Pera',53,.6,130),exx('kiwi','fruta','Kiwi',51,1.3,75),exx('tangerina','fruta','Tangerina',38,.8,130),exx('limao','fruta','Limão',32,.9,60),exx('acai','fruta','Açaí com xarope',110,.7,300),
 exx('pao-queijo','fora','Pão de queijo',363,5.1,30),exx('cream-cracker','fora','Biscoito cream cracker',432,10.1,7),exx('biscoito','fora','Biscoito doce',443,8.1,6),exx('biscoito-rech','fora','Biscoito recheado',472,6.4,13),exx('bolo','fora','Bolo',333,5.7,60),exx('granola','fora','Granola',420,10,30,{est:1}),
 exx('pizza','fora','Pizza',260,11,960,{est:1}),exx('sanduiche','fora','Hambúrguer completo (lanche)',250,13,250,{est:1}),exx('misto','fora','Misto quente',280,14,120,{est:1}),exx('coxinha','fora','Coxinha',283,9.6,80),exx('pastel','fora','Pastel frito',340,9,80,{est:1}),exx('lasanha','fora','Lasanha',160,9,250,{est:1}),exx('estrogonofe','fora','Estrogonofe',165,16,150),
 exx('chocolate','fora','Chocolate',540,7.2,25),exx('sorvete','fora','Sorvete',200,3.5,60,{est:1}),exx('acucar','fora','Açúcar',387,.3,5),exx('barra-cereal','fora','Barra de cereal',380,4,22,{est:1}),exx('mel','fora','Mel',309,0,15),exx('pipoca','fora','Pipoca',448,9.9,30),exx('leite-cond','fora','Leite condensado',313,7.7,20),
 exx('cafe','fora','Café sem açúcar',9,.7,50,{ml:1}),exx('cha','fora','Chá sem açúcar',1,0,200,{ml:1}),exx('refri','fora','Refrigerante',38,0,350,{ml:1}),exx('refri-zero','fora','Refrigerante zero',0,0,350,{ml:1,est:1}),exx('suco','fora','Suco natural',40,.6,300,{ml:1}),exx('cerveja','fora','Cerveja',41,.6,350,{ml:1}),exx('energetico','fora','Energético',45,0,250,{ml:1,est:1})];
const NOMES={'frango-peito':'frango|peito de frango|file de frango|frango grelhado|frango desfiado|peito','frango-sobrecoxa':'sobrecoxa|sobrecoxa de frango',patinho:'patinho|carne|bife|carne bovina|carne vermelha','carne-moida':'carne moida|acem',lombo:'lombo|carne de porco|porco|bisteca',peixe:'peixe|merluza|pescada|file de peixe',atum:'atum',sardinha:'sardinha',figado:'figado',ovo:'ovo|ovo cozido|ovo mexido|omelete',tofu:'tofu',
 arroz:'arroz|arroz branco','arroz-integral':'arroz integral',batata:'batata|batata inglesa|batata cozida','batata-doce':'batata doce',mandioca:'mandioca|aipim|macaxeira',macarrao:'macarrao|massa|espaguete|talharim',
 feijao:'feijao|feijao carioca','feijao-preto':'feijao preto',lentilha:'lentilha','grao-de-bico':'grao de bico',alface:'alface',tomate:'tomate|tomate cereja',cenoura:'cenoura',brocolis:'brocolis|brocoli',couve:'couve|couve refogada',abobrinha:'abobrinha',chuchu:'chuchu',repolho:'repolho',beterraba:'beterraba',pepino:'pepino',
 'pao-frances':'pao|pao frances|pao franceses|pao francese|pao de sal|paozinho|cacetinho','pao-integral':'pao integral|pao de forma|pao de forma integral',tapioca:'tapioca|beiju',cuscuz:'cuscuz',aveia:'aveia','queijo-minas':'queijo minas|queijo branco|queijo fresco|queijo minas frescal',mucarela:'mucarela|mussarela|queijo|queijo prato',ricota:'ricota|cottage',iogurte:'iogurte|iogurte natural','iogurte-desnatado':'iogurte desnatado',leite:'leite|leite integral',whey:'whey|whey protein|proteina em po',
 banana:'banana',maca:'maca',laranja:'laranja',mamao:'mamao|papaia',manga:'manga',melancia:'melancia',abacaxi:'abacaxi',morango:'morango',uva:'uva',goiaba:'goiaba',abacate:'abacate',azeite:'azeite|azeite de oliva',amendoim:'amendoim','castanha-caju':'castanha|castanha de caju','castanha-para':'castanha do para|castanha do brasil',
 'ovo-frito':'ovo frito|ovo estrelado','ovo-seco':'ovo na chapa|ovo poche|ovo na agua',clara:'clara|clara de ovo','frango-cozido':'frango cozido|peito de frango cozido','frango-milanesa':'frango a milanesa|frango empanado|frango frito|nugget|milanesa','frango-coxa':'coxa|coxa de frango|frango assado|asa de frango',contrafile:'contrafile|contra file|alcatra|churrasco',picanha:'picanha',costela:'costela',linguica:'linguica|calabresa',salsicha:'salsicha',hamburguer:'hamburguer|carne de hamburguer|hamburguer de carne|hamburguer grelhado|hamburguer bovino|hamburguer de frango',bacon:'bacon|toucinho',salmao:'salmao',tilapia:'tilapia',camarao:'camarao',presunto:'presunto','peito-peru':'peito de peru|blanquet',mortadela:'mortadela|salame',
 'batata-frita':'batata frita|fritas|batatinha frita',farofa:'farofa',farinha:'farinha|farinha de mandioca','macarrao-inst':'miojo|macarrao instantaneo|lamen',milho:'milho|milho verde',pure:'pure|pure de batata',polenta:'polenta|angu',feijoada:'feijoada',ervilha:'ervilha',salada:'salada|salada verde|folha|verdura|legume',espinafre:'espinafre',abobora:'abobora|moranga|jerimum',rucula:'rucula|agriao','couve-flor':'couve flor',berinjela:'berinjela',quiabo:'quiabo',vagem:'vagem',cebola:'cebola','molho-tomate':'molho|molho de tomate',
 'leite-desnatado':'leite desnatado',requeijao:'requeijao|cream cheese','manteiga-zero':'manteiga|manteiga zero|manteiga zero gordura|manteiga 0 gordura|manteiga 0|manteiga light',manteiga:'manteiga comum|manteiga normal|manteiga com sal|manteiga sem sal|manteiga de verdade',margarina:'margarina',oleo:'oleo',maionese:'maionese','pasta-amendoim':'pasta de amendoim',pera:'pera',kiwi:'kiwi',tangerina:'tangerina|mexerica|bergamota|ponkan',limao:'limao',acai:'acai',
 'pao-queijo':'pao de queijo','cream-cracker':'cream cracker|bolacha salgada|biscoito salgado|bolacha de agua e sal|bolacha agua e sal',biscoito:'biscoito|bolacha|cookie|biscoito doce','biscoito-rech':'biscoito recheado|bolacha recheada',bolo:'bolo',granola:'granola',pizza:'pizza',sanduiche:'hamburguer completo|x burguer|x salada|x tudo|x bacon|sanduiche|lanche|cheeseburger|big mac',misto:'misto quente|misto',coxinha:'coxinha',pastel:'pastel|pasteis',lasanha:'lasanha',estrogonofe:'estrogonofe|strogonoff|strogonofe',
 chocolate:'chocolate|bombom|brigadeiro',sorvete:'sorvete',acucar:'acucar','barra-cereal':'barra de cereal|barrinha de cereal|barrinha',mel:'mel',pipoca:'pipoca','leite-cond':'leite condensado|doce de leite',cafe:'cafe|cafezinho|cafe preto|cafe sem acucar',cha:'cha',refri:'refrigerante|refri|coca|coca cola|guarana|fanta|pepsi','refri-zero':'refrigerante zero|refri zero|coca zero|coca cola zero|guarana zero|pepsi zero',suco:'suco|suco natural|suco de laranja|suco de uva|suco de fruta',cerveja:'cerveja|chopp|chope',energetico:'energetico|red bull|monster'};
// gramas de "1 unidade" e da porção média, quando a pessoa não diz a medida
const UNIDADE={ovo:50,'pao-frances':50,'pao-integral':25,tapioca:70,batata:140,'batata-doce':150,tomate:100,cenoura:100,pepino:150,chuchu:150,abobrinha:200,beterraba:120,'frango-peito':120,'frango-sobrecoxa':90,patinho:100,'carne-moida':100,lombo:100,peixe:120,atum:120,sardinha:40,figado:100,whey:30,'queijo-minas':30,mucarela:20,banana:70,maca:130,laranja:130,mamao:300,manga:200,goiaba:130,abacate:400,morango:12,uva:8,'castanha-caju':2.5,'castanha-para':5,amendoim:1,iogurte:170,'iogurte-desnatado':170,leite:200,ricota:30,azeite:5};
const PORCAO={alface:40,brocolis:80,couve:50,repolho:60,arroz:100,'arroz-integral':100,macarrao:110,batata:140,'batata-doce':150,mandioca:100,'frango-peito':120,tomate:80,cenoura:60,pepino:80,chuchu:80,abobrinha:80,beterraba:50,aveia:30,cuscuz:135,amendoim:30,'castanha-caju':15,morango:120,uva:80,mamao:150,manga:100,melancia:200,abacaxi:100,abacate:100,tofu:100,camarao:100,sardinha:85,bacon:20,pizza:120,'cream-cracker':28,biscoito:30,'biscoito-rech':39,'peito-peru':30,presunto:30};
const PORG={prot:100,carb:100,leg:90,verd:60,cafe:50,lat:30,fruta:100,gord:10,fora:100};
// medida: nome, gramas por grupo ou alimento (_ = os demais)
const MEDIDA={
 g:{n:['g','g']},ml:{n:['ml','ml']},
 un:{n:['unidade','unidades']},
 concha:{n:['concha','conchas'],arroz:100,leg:90,feijoada:120,_:100},
 sopa:{n:['colher de sopa','colheres de sopa'],carb:25,leg:20,prot:25,verd:15,azeite:10,oleo:10,'manteiga-zero':12,manteiga:12,margarina:12,requeijao:20,maionese:15,'pasta-amendoim':18,aveia:12,acucar:15,mel:15,granola:11,farofa:15,farinha:15,amendoim:15,_:15},
 cha:{n:['colher de chá','colheres de chá'],_:5},sobremesa:{n:['colher de sobremesa','colheres de sobremesa'],_:10},
 servir:{n:['colher de servir','colheres de servir'],carb:50,leg:40,_:45},
 escumadeira:{n:['escumadeira','escumadeiras'],macarrao:110,_:85},pegador:{n:['pegador','pegadores'],macarrao:110,verd:20,_:60},
 xicara:{n:['xícara','xícaras'],arroz:160,'arroz-integral':160,leg:170,verd:50,aveia:80,cafe:50,fora:120,_:150},copo:{n:['copo','copos'],_:200},garrafa:{n:['garrafa','garrafas'],_:600},
 lata:{n:['lata','latas'],atum:120,sardinha:85,milho:170,ervilha:170,_:350},pote:{n:['pote','potes'],iogurte:170,'iogurte-desnatado':170,_:150},
 prato:{n:['prato','pratos'],verd:100,_:250},pires:{n:['pires','pires'],verd:40,_:80},
 fatia:{n:['fatia','fatias'],'pao-integral':25,'pao-frances':25,'queijo-minas':30,ricota:30,mucarela:20,presunto:15,'peito-peru':15,mortadela:15,bacon:10,pizza:120,bolo:60,melancia:200,abacaxi:75,mamao:100,manga:50,tomate:15,prot:60,_:40},
 rodela:{n:['rodela','rodelas'],_:15},file:{n:['filé','filés'],_:120},bife:{n:['bife','bifes'],_:100},pedaco:{n:['pedaço','pedaços'],pizza:120,bolo:60,lat:30,chocolate:10,verd:20,lasanha:250,_:80},
 punhado:{n:['punhado','punhados'],verd:20,_:30},folha:{n:['folha','folhas'],_:10},barra:{n:['barra','barras'],chocolate:90,_:25},dose:{n:['dose','doses'],whey:30,_:30}};
const PALAVRA={g:'g',gr:'g',grama:'g',kg:'kg',quilo:'kg',kilo:'kg',ml:'ml',l:'l',litro:'l',unidade:'un',un:'un',concha:'concha',escumadeira:'escumadeira',pegador:'pegador',xicara:'xicara',copo:'copo',garrafa:'garrafa',lata:'lata',latinha:'lata',pote:'pote',potinho:'pote',prato:'prato',pires:'pires',fatia:'fatia',rodela:'rodela',file:'file',bife:'bife',pedaco:'pedaco',punhado:'punhado',folha:'folha',barra:'barra',barrinha:'barra',dose:'dose',scoop:'dose'};
const NUM={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,quatorze:14,catorze:14,quinze:15,dezesseis:16,dezessete:17,dezoito:18,dezenove:19,meio:.5,meia:.5};
// dezenas e centenas faladas: "cento e cinquenta gramas", "duzentos e vinte e cinco"
const GRANDE={vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60,setenta:70,oitenta:80,noventa:90,cem:100,cento:100};
'duzent trezent quatrocent quinhent seiscent setecent oitocent novecent'.split(' ').forEach((x,i)=>{for(const f of ['o','a'])GRANDE[x+f]=(i+2)*100});
const grandeEm=x=>Object.hasOwn(GRANDE,x)?GRANDE[x]:null;
function numFala(w){const r=[];for(let i=0;i<w.length;i++){
  let v=grandeEm(w[i]);if(v===null){r.push(w[i]);continue}
  if(v>=100&&w[i]!=='cem'){const k=w[i+1]==='e'?i+2:i+1,d=grandeEm(w[k]),u=k===i+2&&Object.hasOwn(NUM,w[k]||'')?NUM[w[k]]:0;if(d!==null&&d<100){v+=d;i=k}else if(u>=1){v+=u;i=k}}
  if(v%100>=20&&v%10===0&&w[i+1]==='e'&&Object.hasOwn(NUM,w[i+2]||'')&&NUM[w[i+2]]>=1&&NUM[w[i+2]]<10){v+=NUM[w[i+2]];i+=2}
  r.push(String(v))}
 return r}
const IGNORA=new Set('de da do a o as os ao no na em um uma uns umas hoje vou comer comi quero tomar tomei bebi almocei almoco jantei jantar janta cafe-da-manha cozido cozida grelhado grelhada assado assada refogado refogada cru crua mexido branco branca natural ralado ralada picado picada fresco fresca temperado temperada inteiro inteira caseiro caseira pequeno pequena medio media grande desfiado magro magra gelado gelada quente so apenas cheia cheio rasa raso fundo eu foi foram era teve tinha tava estava tipo mais ou menos tambem depois acho que ai entao ne la aqui meu minha agora ontem comendo comido almocando jantando lanche-da cerca quase feito feita fiz junto acompanhado coloquei peguei ainda so mesmo bem pouco dia hora tarde manha noite sal pimenta tempero'.split(' '));
const semAcento=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const sing=w=>w.length<4||Object.hasOwn(NUM,w)||IGNORA.has(w)||['pires','tres','brocolis'].includes(w)?w:w==='pasteis'?'pastel':w.replace(/(o|a)es$/,'ao').replace(/res$/,'r').replace(/ns$/,'m').replace(/s$/,'');
const TODOS=Object.fromEntries([...ALIMENTOS.filter(a=>a.id!=='ovo-almoco'),...EXTRAS].map(a=>[a.id,{...a,u:a.u||UNIDADE[a.id]}]));
const APELIDO=new Map();let maiorNome=1;
for(const id in NOMES)for(const n of NOMES[id].split('|')){const k=n.split(' ').map(sing);maiorNome=Math.max(maiorNome,k.length);APELIDO.set(k.join(' '),id)}
// Gordura do ovo, lida logo depois do nome: "na manteiga", "no óleo", "sem nada".
const GORD=/^(?:frito |mexido |feito )*(?:na|no|em|com) (?:um |pouco |pouca |de )*(manteiga (?:comum|normal|com sal|sem sal|de verdade)|manteiga|margarina|oleo|azeite)(?: de oliva| zero| 0| gordura| light)*(?= |$)/;
const SEMGORD=/^(?:frito |mexido |feito )*(?:sem (?:nada|oleo|manteiga|gordura|azeite)(?: (?:nem|ou|e) (?:sem )?(?:nada|oleo|manteiga|gordura|azeite))*|na (?:agua|airfryer|chapa)|na frigideira(?: seca| antiaderente)?)(?= |$)/;
function lerComida(texto,aj={}){
 let t=semAcento(texto||'').replace(/½/g,' 1/2 ').replace(/(\d)\s*[.,]\s*(\d)/g,(m,a,b)=>/\s/.test(m)?`${a} | ${b}`:`${a}.${b}`).replace(/(\d)([a-z])/g,'$1 $2').replace(/[,;+\n]|\.(?!\d)/g,' | ').replace(/-/g,' ').replace(/[^a-z0-9./| ]/g,' ');
 let w=t.split(/\s+/).filter(Boolean).map(sing),itens=[],nao=[];w=numFala(w);
 const nomeEm=i=>{for(let n=Math.min(maiorNome,w.length-i);n>0;n--){const id=APELIDO.get(w.slice(i,i+n).join(' '));if(id)return {id,n}}return null};
 const numEm=i=>{const x=w[i];if(x===undefined)return null;if(/^\d+\/\d+$/.test(x)){const [a,b]=x.split('/');return b>0?a/b:null}if(/^\d+(\.\d+)?$/.test(x))return +x;return Object.hasOwn(NUM,x)?NUM[x]:null};
 // devolve {k: medida, n: palavras usadas}
 const medEm=i=>{const x=w[i];if(!x)return null;
  if(x==='colher'){const d=['de','da'].includes(w[i+1])?w[i+2]:w[i+1],e=d===w[i+1]?2:3;if(d==='sopa')return {k:'sopa',n:e};if(d==='cha')return {k:'cha',n:e};if(d==='sobremesa')return {k:'sobremesa',n:e};if(d==='servir')return {k:'servir',n:e};return {k:'sopa',n:1}}
  if(!Object.hasOwn(PALAVRA,x))return null;
  // "2 filés de frango" é medida; "filé de peixe" sozinho também cai aqui e vale 1. "1 bife" sem mais nada é o alimento.
  if(x==='bife'&&!(w[i+1]==='de'&&nomeEm(i+2)))return null;
  if(x==='barrinha'&&!(w[i+1]==='de'&&nomeEm(i+2)))return null;
  if(x==='folha'&&!(w[i+1]==='de'&&nomeEm(i+2)))return null;
  return {k:PALAVRA[x],n:1}};
 const misto=j=>{for(;j<w.length;j++){if(numEm(j)!==null)return false;const a=nomeEm(j);if(a)return TODOS[a.id].g!=='carb'}return false};
 let q=null,m=null,ult=null,solto=false,sem=false,lixo=[],pote=false;
 const jogaLixo=()=>{if(lixo.length)nao.push(lixo.join(' '));lixo=[]};
 for(let i=0;i<w.length;){
  const x=w[i];
  if(x==='|'){jogaLixo();if(q===.5&&!m&&ult&&ult.q!==null){ult.q+=.5;q=null}else{q=null;m=null}ult=null;sem=false;i++;continue}
  if(x==='sem'){sem=true;i++;continue}
  if(x==='e'||x==='com'||x==='mai'||x==='mais'){if(lixo.length||pote){q=null;m=null;pote=false}jogaLixo();solto=true;sem=false;i++;continue}
  // "uma marmita com arroz e frango": o recipiente não diz a quantidade de nada
  if(['marmita','quentinha','marmitex'].includes(x)&&w.slice(i+1,w.indexOf('|',i)<0?undefined:w.indexOf('|',i)).some((_,j)=>nomeEm(i+1+j))){pote=true;q=null;m=null;i++;continue}
  const al=nomeEm(i),v=al&&al.n>1?null:numEm(i);
  if(v!==null){
   if(w[i+1]==='duzia'){q=v*12;i+=2;continue}
   const md=medEm(i+1),dep=i+1+(md?md.n:0),fim=w[dep]===undefined||w[dep]==='|'||w[dep]==='e'||w[dep]==='com';
   // quantidade depois do nome: "arroz 150 g", "ovos 4"
   if(ult&&ult.q===null&&!ult.m&&!solto&&(md?!(w[dep]==='de'&&nomeEm(dep+1)):fim)){
    if(md&&md.k==='prato'&&itens.length>1){i=dep;continue} // "macarrão com carne, um prato": vale para tudo, fica a porção média
    ult.q=v;ult.m=md?md.k:null;i=dep;continue}
   q=q!==null&&v<1?q+v:v;i++;continue}
  if(x==='duzia'){q=12;i++;continue}
  const md=medEm(i);
  if(md&&!(al&&al.n>1&&md.n===1&&!['file'].includes(x))){m=md.k;i+=md.n;if(q===null&&!['g','ml','kg','l'].includes(m))q=1;continue}
  // "salada de alface e tomate": contam as folhas ditas, não a salada genérica
  if(al&&al.id==='salada'&&!sem&&w[i+al.n]==='de'&&TODOS[nomeEm(i+al.n+1)?.id]?.g==='verd'){jogaLixo();i+=al.n+1;continue}
  // "um prato de arroz, feijão e frango": o prato é dividido, não cheio de arroz
  if(al&&m==='prato'&&TODOS[al.id].g==='carb'&&misto(i+al.n)){q=(q||1)*150;m='g'}
  // um hambúrguer, sem dizer que é só a carne nem o peso, é o lanche
  if(al&&al.id==='hamburguer'&&al.n===1&&!['g','kg'].includes(m)&&!(q>=20))al.id='sanduiche';
  if(al){jogaLixo();if(!sem){ult={id:al.id,q,m};itens.push(ult)}q=null;m=null;solto=false;i+=al.n;
   if(!sem&&['ovo','ovo-frito'].includes(al.id)){const c=w.slice(i).join(' '),a=c.match(GORD),b=c.match(SEMGORD);if(a||b){ult.gord=!a?'nada':a[1]==='manteiga'?'manteiga-zero':a[1].startsWith('manteiga')?'manteiga':a[1];i+=(a||b)[0].split(' ').length}}
   // "pastel de carne", "bolo de cenoura", "suco de manga": o recheio já está na conta
   if(!sem&&TODOS[al.id].g==='fora'&&w[i]==='de'){const z=nomeEm(i+1);if(z)i+=1+z.n}
   sem=false;continue}
  if(sem){sem=false;i++;continue}
  if(!IGNORA.has(x)&&x.length>1)lixo.push(x);
  i++;
 }
 jogaLixo();if(q===.5&&!m&&ult&&ult.q!==null)ult.q+=.5;
 const juntos=[],extra={},temGord=itens.some(z=>['manteiga-zero','manteiga','margarina','oleo','azeite'].includes(z.id)&&z.q!==null);
 for(const it of itens){
  // "ovo frito" sem dizer como: manteiga, a não ser que a gordura já tenha sido escrita com quantidade
  if(it.id==='ovo-frito'){if(!it.gord)it.gord=temGord?'nada':'manteiga-zero';if(it.gord!=='oleo')it.id='ovo-seco'}
  if(it.gord&&it.gord!=='nada'&&it.id!=='ovo-frito')extra[it.gord]=(extra[it.gord]||0)+5*Math.ceil(conta(TODOS[it.id],it.q,it.m).g/100); // 1 colher de chá a cada 2 ovos
  const a=TODOS[it.id],o=conta(a,it.q,it.m),ja=juntos.find(z=>z.id===a.id);
  if(ja&&o.media)continue; // "omelete de 3 ovos": o nome repetido sem quantidade não soma
  if(ja&&ja.media){Object.assign(ja,{media:false},o);continue}
  if(ja){ja.g+=o.g;ja.q=`${ja.g} ${a.ml?'ml':'g'}`}else juntos.push({id:a.id,n:a.n,...o,est:a.est});
 }
 for(const id in extra){const ja=juntos.find(z=>z.id===id);if(ja){ja.g+=extra[id];ja.q=ja.g+' g'}else juntos.push({id,n:TODOS[id].n,g:extra[id],q:extra[id]+' g',media:true})}
 for(const z of juntos){const a=TODOS[z.id];if(Object.hasOwn(aj,z.id)&&aj[z.id]!==z.g){z.g=aj[z.id];z.q=`${z.g} ${a.ml?'ml':'g'}`;z.media=false}z.kcal=Math.round(z.g*a.kcal/100);z.p=Math.round(z.g*a.p/10)/10}
 return {itens:juntos,nao:[...new Set(nao)],kcal:juntos.reduce((s,z)=>s+z.kcal,0),p:Math.round(juntos.reduce((s,z)=>s+z.p,0))};
}
// "no almoço comi frango e arroz e no jantar 3 ovos" vira uma refeição de cada vez: [{r, t}].
// Antes ou depois da comida: "frango no almoço" também vale. Sem nome de refeição, devolve um item só, com r nulo.
const QUANDO=[['cafe',/\b(?:n[oa]|d[eo]|pel[oa]) (?:cafe da manha|manha)\b|\bcafe da manha\b|\bde manha\b/],['almoco',/\b(?:n[oa] |de |pro |para o )?almoco\b|\balmocei\b/],['lanche',/\b(?:no|de) lanche\b(?: da tarde)?|\blanche da tarde\b|\blanchei\b|\b(?:a|de|na|pela) tarde\b/],['jantar',/\b(?:n[oa] |de |pro |para o )?(?:jantar|janta)\b|\bjantei\b|\b(?:a|de) noite\b/]];
function separaRefeicoes(texto){
 const t=(texto||'').normalize('NFC'),s=[...t].map(c=>semAcento(c)[0]||c).join(''),ms=[];
 if(s.length!==t.length)return [{r:null,t}];
 for(const [r,re] of QUANDO)for(const m of s.matchAll(new RegExp(re.source,'g')))if(!ms.some(x=>m.index<x.b&&m.index+m[0].length>x.a))ms.push({r,a:m.index,b:m.index+m[0].length});
 ms.sort((a,b)=>a.a-b.a);if(!ms.length)return [{r:null,t}];
 const ps=[t.slice(0,ms[0].a),...ms.map((m,i)=>t.slice(m.b,ms[i+1]?.a))],tem=ps.map(x=>lerComida(x).itens.length>0),usado=[],out={};
 const poe=(r,x)=>{x=x.replace(/^[\s,.;:]+|[\s,.;:]+$/g,'').replace(/^(?:e|aí|ai|então|entao|depois)\s+/i,'').replace(/\s+(?:e|depois|aí|ai)$/i,'');if(x)out[r]=out[r]?x+', '+out[r]:x};
 // de trás para a frente: o nome fica com a comida que vem depois dele; se não houver, com a que vem antes
 for(let i=ms.length-1;i>=0;i--){const verbo=/ei$/.test(s.slice(ms[i].a,ms[i].b)),k=tem[i+1]&&!usado[i+1]?i+1:!verbo&&tem[i]&&!usado[i]?i:-1;if(k>=0){usado[k]=1;poe(ms[i].r,ps[k])}}
 ps.forEach((x,i)=>{if(tem[i]&&!usado[i])poe('',x)});
 const l=['',...Object.keys(REFEICOES)].filter(r=>out[r]).map(r=>({r:r||null,t:out[r]}));
 return l.length?l:[{r:null,t}];
}
function conta(a,q,m){
 const med=a.ml?'ml':'g',por=PORCAO[a.id]||a.u||PORG[a.g];
 if(q===null)return {g:por,q:`${por} ${med}`,media:true};
 if(m==='kg'||m==='l'){q*=1000;m='g'}
 if(m==='g'||m==='ml'||(!m&&q>=(a.u<20?60:20))){const g=Math.min(5000,Math.round(q));return {g,q:`${g} ${med}`}}
 const M=MEDIDA[m||'un'],u=!m||m==='un'?(a.u||por):M[a.id]??M[a.g]??M._,g=Math.min(5000,Math.round(q*u)),nome=!m||m==='un'?(!a.u?['porção','porções']:a.un?.[0]===a.u?a.un.slice(1):M.n):M.n;
 return {g,q:`${String(Math.round(q*100)/100).replace('.',',')} ${q>1?nome[1]:nome[0]} (${g} ${med})`};
}
// Gasto do dia inteiro: corpo e rotina, mais os minutos de esteira feitos (só no intensivo; nas outras estratégias o cardio já está no fator).
const gastoDia=(p,min=0)=>passo((10*p.peso+6.25*p.altura-5*p.idade+(p.sexo==='F'?-161:5))*(NIVEL[p.nivel]||NIVEL.sentado)+.067*p.peso*min,10);

const SEL_INT=['frango-peito','arroz','batata','batata-doce','feijao','alface','tomate','cenoura','brocolis','repolho','pepino','aveia','pao-integral','ovo','iogurte','banana','maca','laranja','mamao','azeite'];
const L={lerComida,separaRefeicoes,gastoDia,TODOS,NOMES,DIAS_INT,ESTEIRA_DOM,SEL_INT,podeIntensivo,podeInicio,projecao,conferencia,FASES,faseDe,semanaLeve,imcDe,previsao,marcos,balanca,GRUPOS,ALIMENTOS,REFEICOES,PARTES,faltaGrupo,cardapio,pad,iso,dnum,addDias,diff,dow,media,clamp,segunda,ESTRATEGIAS,FICHA,ANTIGOS,roteiroCardio,metas,kcalMin,feitas,encerradas,fila,semanaTreino,nSeries,minForca,agenda,historico,sugestao,forca,melhor,mediaMovel,revisao,decidir};
if(typeof module!=='undefined')module.exports=L;else raiz.L=L;
})(typeof window!=='undefined'?window:globalThis);
