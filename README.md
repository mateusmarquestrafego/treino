# Treino

App pessoal (PWA) com o treino do dia, registros da balança, água, cardápio do mês e medidas.

- Site estático, sem build. `logica.js` tem as contas (testes: `node testes/logica.test.js`), `app.js` as telas.
- Fila de treinos: a vez é sempre do treino parado há mais tempo, então faltar um dia não perde nada.
- Carga: sobe quando todas as séries chegam ao máximo de repetições; desce depois de dois treinos abaixo do mínimo.
- Dados: tabela `treino_registros` no Supabase do Fluxo, com o mesmo código de acesso (`nuvem:true` em `config.js`). Sem internet, ficam no aparelho e são enviados depois.
- Ao publicar uma mudança, aumentar a versão de `CACHE` em `sw.js`.
- Balança: 17 campos; IMC, peso sem gordura e os pesos em kg que são só peso × porcentagem saem calculados quando ficam em branco.
- Cardápio: `L.cardapio` monta uma semana a partir dos alimentos marcados, das metas e da estratégia (3 a 5 refeições). Não é guardado: é refeito na hora, então acompanha qualquer mudança. Valores da TACO, 2ª ed. (NEPA/Unicamp); os marcados com `est` são estimativas.
- Meta de peso (`conf.alvo`) e fases do treino (`FASES` em `logica.js`, hoje só para perder gordura): 4 fases contadas desde o primeiro treino e uma semana leve a cada 8. A previsão usa o ritmo real depois de 3 semanas de pesagens.
- Intensivo (`estr: 'intensivo'`): 63 dias contados de `conf.desde`, piso de 1.800 kcal (homem) ou 1.400 (mulher), esteira diária, combinados do dia e conferência semanal que só sugere comer mais, nunca menos. No fim do prazo volta sozinho para Perder gordura (ou Recomposição, se chegou à meta) e só pode repetir depois de 8 semanas.
- Refeições (`conf.refOp`): `semCafe` tira o café da manhã e `lancheFruta` deixa o lanche só com fruta; as calorias vão para as outras. `conf.aguaFixa` guarda a água escolhida à mão, para não mudar ao recalcular as metas.
- Escrever o que comeu: `L.lerComida` lê o texto ("4 ovos, 2 conchas de arroz") e devolve alimentos, gramas e calorias. Nomes em `NOMES`, medidas caseiras em `MEDIDA`, porção sem quantidade em `PORCAO`; `EXTRAS` são comidas que não entram no cardápio. O saldo do dia é o que foi comido menos `L.gastoDia`.
- Ficha (27/12/2026): peito A, costas A, inferior, peito B, costas B e cardio. Quem tinha a divisão antiga é atualizado por `divisaoNova()` em `app.js`; os nomes antigos ficam em `ANTIGOS`.
- Guia dos exercícios: textos em `guia.js`, desenhos em `guia/` (Everkinetic e, na prancha, utkb/wger.de; CC BY-SA 4.0, adaptados). O crédito aparece na aba Treino e precisa continuar lá. Não usar o free-exercise-db: as imagens de lá não têm licença garantida.
