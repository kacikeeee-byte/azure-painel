# Azure 2.0: decisões do redesenho (29/12/2026)

Pedido do usuário: revisar todo o código, achar falhas, redesenhar, tirar o que é inútil no visual, deixar profissional e sugerir melhorias.

## Regras
- A sequência de conexão com o Vgate que funcionou no carro em 29/12 (versão 29/12 C) não muda: pedido em texto, teste dos dois canais com ATI, ATZ/ATE0/ATL0/ATS0/ATH0/ATAT2/ATSP3 e 0100, com troca para ATSP0 se falhar.
- A versão anterior continua no ar em /classico/ (mesmos dados de viagens e manutenção).
- Ajustes novos ficam em `azp_aj`; os antigos (`azp_cfg`) são lidos uma vez e não são alterados.

## Linguagem visual
- Preto puro no painel (carro à noite, tela OLED). Cor significa estado: azul = seleção, âmbar = atenção, vermelho = perigo, verde só em diagnóstico.
- Letra B612 (feita para telas de cabine de avião) em tudo.
- Assinatura: segmentos. O conta-giros tem um anel de segmentos; os vermelhos apagam um a um conforme o motor esquenta (como no M3 E46). O mesmo motivo aparece na manutenção (segmentos que apagam até a revisão), no tanque e na nota de saúde.
- Texto em frase normal, sem CAIXA ALTA. Uma ação principal por tela.

## Navegação
Painel, Carro, Diagnóstico, Desempenho, Ajustes. Embaixo em pé, à esquerda deitado. Some no painel depois de 6 s conectado.

- Painel: páginas Relógios (Clássico, Arcos, Lâminas), Digital, Foco, Mapa.
- Carro: autonomia, viagem atual, mês, viagens, abastecimentos, manutenção, bateria parada.
- Diagnóstico: nota, avisos, códigos, leituras × normal, testes guiados, prontidão, foto da falha, cabo, gravações, relatório.
- Desempenho: medições, dinamômetro, pista (voltas e força G).
- Ajustes: conexão, aparência, avisos, carro, dados, sobre.

## Tirado do visual
Abertura animada, temas anos 80 / LCD / âmbar, fundos de carbono/couro/alumínio/alcantara, foto de fundo, imagem no mostrador, minha skin, 6 estilos prontos, 4 fundos de mostrador, 4 ponteiros, brilho, aro, vidro, reflexo, rastro, faíscas, fontes, layouts Corrida/Tríplice/Clássico duplo, estúdio de layout livre, conquistas, imagem para compartilhar, comandos de voz (o iPhone não oferece), travar orientação (idem), calibração manual de bytes do cabo, cilindros (faltava o comando). Vitrine e Demonstração viraram uma coisa só.

## Falhas achadas na versão antiga
1. Havia duas funções `saude`; a segunda apagava a primeira. Avisos automáticos de mistura, alternador, tensão alta e termostato nunca disparavam.
2. Teste de bateria (e sondas): se o Vgate caísse durante a partida, a tela travava de vez.
3. Ler códigos sem resposta da central mostrava "Nenhum código de falha".
4. Queda de conexão deixava os ponteiros parados no último valor, como se fosse leitura atual.
5. Nota de saúde: aquecimento em minutos comparado com segundos (sempre nota cheia, "0 min").
6. Consumo calculado para gasolina pura; a comum tem 32% de etanol desde 01/08/2026. O app mostrava cerca de 12% a mais de km/l.
7. Mapa CARTO passou a exigir chave: o mini-mapa mostrava "API KEY REQUIRED".
8. Resposta atrasada depois de um tempo esgotado era entregue ao pedido seguinte.
9. Marchas aprendidas começavam a contar da mais baixa vista: sem ter usado a 1ª, a 2ª virava "1ª".
10. `aplicaNoite` criava um novo temporizador a cada minuto.
11. 38 temporizadores e 4 laços de desenho rodando sempre, mesmo desconectado.
12. Arquivos sempre buscados da internet primeiro: com sinal fraco o app demorava a abrir.

## Falhas achadas depois, pelos testes no navegador
13. A conferência automática das sondas (a cada 10 minutos, na estrada) tomava o adaptador por 15 s: o painel ficava em branco e a viagem era dada como encerrada. Agora as sondas são lidas intercaladas com o painel, um banco de cada vez.
14. Reconectar na estrada com o pedal parado parecia corte de combustível e o consumo saía zero. A posição de repouso do pedal passou a ficar guardada.
15. A puxada do dinamômetro não acompanhava o pedal: podia começar sozinha em velocidade constante.
16. Falta de leitura era tratada como motor desligado.

## Como foi conferido
- Na 2.0: 17 testes de contas e protocolo, 35 no navegador (Chromium) e 7 longos (volta completa simulada pelo Vgate e pelo cabo).
- Todas as telas em 6 tamanhos, claro e escuro, sem nada fora da tela.
- As mesmas telas no WebKit 2.52, o motor do iPhone.
- Troca da versão antiga para a nova com o modo offline antigo instalado.
- Falta: carro de verdade.

## 2.1 (30/12/2026)

- **Consumo.** Já era calculado, mas no tamanho do iPhone só aparecia no Digital. Agora está em todas as páginas de relógio: arco no vão de baixo do conta-giros, como no painel original, cantos nos Arcos e Lâminas, fila de baixo em pé. Página própria com medição que zera, consumo por faixa de velocidade, gasto parado e acerto pela bomba (`src/carro/consumo.js`).
- **Média, não imediato.** Pedido do usuário depois de andar com a 2.0.1: o imediato ia de 28 a 2 km/l a cada pisada e não servia para nada. Todas as telas mostram `med` (quilômetros divididos por litros desde que zerou). Quem já tinha `cons` escolhido foi trocado uma vez, pela marca `aj.medio`; `cons` continua na lista como "Consumo imediato". Na primeira abertura a média nasce das viagens feitas com a 2.0.1.
- **Média sem mentira.** Só conta a distância rodada enquanto o consumo era conhecido (`kmc`). Medição armada deixa de ler o ar, e antes esses quilômetros entravam de graça.
- **Acerto pela bomba.** Fator entre os litros que entraram e os que o app mediu, só nos trechos que ele acompanhou (60% ou mais do tanque). Fora de 0,7 a 1,4 é erro de digitação e é ignorado. As correções de mistura (curta e longa) não entram na conta: elas já incluem a diferença do etanol e contariam duas vezes.
- **Alerta grande** (`src/telas/faixa.js`): ocupa espaço próprio e a tela encolhe. Durante um teste guiado, entra na tela do teste.
- **Caixa-preta** (`src/carro/caixa.js`): usa a memória das leituras, que passou de 3 para 4 minutos e meio.
- **Cantos.** A escala dos Arcos encolhe só se fosse encostar na leitura do canto; `testes/tela.mjs` confere atropelo de textos em sete tamanhos de tela.

## 2.2 (30/12/2026)

- **Tanque pelo painel** (`src/telas/tanque.js`). O Vgate não alcança o painel de instrumentos, mas a pessoa sim: o teste 6.1 do menu escondido mostra os litros ("0439" = 43,9). `bordo()` parte do que for mais novo, tanque cheio ou leitura, e desconta o que a viagem gastou depois dela. O painel simples da E46 destrava no teste 19, apertando em L-OFF; a soma dos cinco últimos números do chassi é do painel alto (E39, E38) e aparece só como alternativa.
- **Código de falha novo** (`src/carro/vigias.js`). Contagem (0101) a cada minuto; leitura inteira 20 s depois de conectar, a cada 5 minutos ou quando a contagem muda. Compara com a última leitura guardada. Central que não responde: para de perguntar até reconectar. Não roda em teste guiado, medição, cabo ou demonstração.
- **Revisões** (`revisoes()` em `src/carro/viagem.js`). Vence pela conta que chegar antes: quilômetros, gasolina (1 litro a cada 10 km do intervalo) ou meses. O app só mede litros conectado, então o resto da distância entra na mesma proporção; os litros do teste 3.0 do painel corrigem a conta.
- **Modo silencioso.** Só vale com a barra escondida (`body.imerso`). O número da velocidade é o do relógio grande, aumentado; os outros relógios ficam montados e apagados, e a classe `av`/`al` acende cada um. O conta-giros acorda perto da faixa de troca e no giro alto.
- **Trajeto e imagem** (`src/carro/trajeto.js`, `src/telas/caminho.js`, `src/telas/cartao.js`). Linha codificada como polilinha com velocidade junto, enxugada a 4 m: uma viagem de 23 km ocupa poucos KB. A imagem é desenhada no aparelho e corta 400 m de cada ponta.
- **Nota de economia** (`src/carro/economia.js`). Litros que dava para poupar, por motivo: freada (5 km/h por segundo ou mais), parado além de 30 s, acima de 110 km/h, giro alto com pé leve, pé no fundo. É física com a massa do carro, não comparação com outros motoristas.
- **VANOS** (`enchimento()` em `src/carro/testes.js`). Ar por volta entre 2.000 e 2.750 rpm sobre 3.250 a 4.250 rpm, pé no fundo. Vedação gasta não segura a posição em baixa e o ar salta perto de 3.000. Os cortes (86% e 78%) são estimativas e ainda precisam de um carro de verdade.
- **Coluna central.** A folga em tela larga passou dos blocos para a página: margem própria de um bloco tirava ele do alinhamento.

## 3.0 (31/12/2026)

Pedido do dono: uma especificação inteira do Azure (design esportivo, modos, medições, Azure Guardian), com três regras que mandam em tudo: não inventar dados, sensores, UUIDs nem comandos; não apresentar hipótese como diagnóstico; não alterar a ECU por conta própria.

- **Modos** (`src/telas/painel/index.js`). `aj.modo` substitui página, estilo, modo silencioso e HUD, que eram quatro ajustes em lugares diferentes. `modoDe()` converte os ajustes antigos e os painéis salvos. Sport (`sport.js`) põe os 6.000 rpm às 12 horas; Race (`race.js`) só liga voltas e força G enquanto está na tela; Custom (`custom.js`, `src/telas/montar.js`) encaixa as peças sozinho e escolhe o número de colunas que deixa tudo maior.
- **Acabamentos.** Texturas geradas por código (`ferramentas/acabamentos`), sem foto nem marca de ninguém. O desenho do tema entra por cima com `mix-blend-mode: screen`.
- **Origem de cada número** (`src/carro/origem.js`). Real, calculado, estimado, simulado ou indisponível, com o motivo. A pressão do coletor é estimada pelo ar que entra: a MS42 não informa.
- **Câmbio automático.** O conversor deixa a rotação até 20% acima da marcha engatada. Parado, P, N e D são iguais para quem lê só rotação e velocidade: o app mostra um traço em vez de adivinhar. O dinamômetro usa a velocidade, e não a rotação, e supõe 20% de perda.
- **Medições.** A velocidade chega em números inteiros, umas cinco vezes por segundo. `margem()` calcula o erro de cada medição pela aceleração e pelo intervalo; em 1.500 arrancadas simuladas o tempo certo caiu dentro dela em 98%. Voltas: o instante da passagem é calculado entre duas posições do GPS (`cruzou()`), e o erro de 95% das voltas a 100 km/h caiu de 0,8 para 0,2 s.
- **Azure Guardian** (`src/carro/guardian.js`). Compara o carro com ele mesmo. Inclinação de Theil-Sen (mediana entre pares, uma viagem estranha não a move) e teste de Mann-Kendall com corte de 2,3 desvios, mais uma mudança mínima que importe para cada assunto. Com ruído típico, menos de 1% de alarme falso por conferência. Um aviso por viagem, sem som, e o mesmo assunto só volta em 14 dias. Rodando, `costAgua` e `costTensao` avisam antes do limite fixo quando a leitura fica longe do costume.
- **Textos.** Tudo que afirmava defeito passou a dizer "pode ser", e o teste de unidade confere os do Guardian.
- **Calor.** `folego` mede o tempo entre quadros: 6 segundos abaixo de 40 por segundo e o painel passa a 30, sem sombras, por 10 minutos.

### Falhas achadas pelos testes antes de publicar
- A classe `.lz` já era a das luzes de troca: o quadro do Guardian com o mesmo nome desmontou o Digital e o Focus e cobriu o botão de conectar. Agora há um teste que confere o botão em todos os modos.
- Duas telas registraram a ação `verMed` e a segunda calou a primeira. `acao()` e `tela()` passaram a acusar nome repetido.
- No Safari um `canvas` dentro de uma grade impõe a própria altura à linha: a faixa de giro do Race cobria a tela inteira. O canvas agora fica solto dentro de uma moldura.
- Sem o sensor de movimento, o Race mostrava 0,00 g de curva, que era um número inventado.
