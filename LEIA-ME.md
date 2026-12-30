# Azure Painel OBD2: como colocar no ar e usar

O pacote tem 5 arquivos. Envie **todos** juntos:

- `index.html`: o app
- `sw.js`: faz o app funcionar sem internet depois da primeira abertura
- `manifest.webmanifest`, `icone-192.png` e `icone-512.png`: nome e ícone na tela de início

## 1. Publicar no GitHub Pages (grátis, uma vez só)

1. Em github.com, crie um repositório **público**, por exemplo `azure-painel`.
2. Clique em **Add file → Upload files**, arraste os 5 arquivos e clique em **Commit changes**.
3. Vá em **Settings → Pages**, escolha **Deploy from a branch**, a branch **main** e a pasta **/ (root)**, e clique em **Save**.
4. Em 1 a 2 minutos, o app estará em `https://SEU-USUARIO.github.io/azure-painel/`.

Para atualizar, suba os arquivos novos por cima dos antigos.

## 2. No iPhone com o Vgate iCar Pro BLE 4.0

1. Instale o app gratuito **Bluefy – Web BLE Browser** e abra o endereço do app por ele. O Safari não tem acesso ao Bluetooth.
2. **Não pareie o Vgate nos ajustes de Bluetooth do iPhone.** A conexão é feita pelo próprio app.
3. Encaixe o Vgate na tomada OBD embaixo do painel, do lado esquerdo, e ligue a ignição.
4. Toque em **CONECTAR** e escolha o adaptador, que geralmente aparece como "IOS-Vlink" ou "Vgate".
5. A primeira conexão com a E46 (protocolo ISO 9141) pode levar até 10 segundos. O topo mostra quantas leituras por segundo estão chegando.

Se a conexão cair, o app tenta reconectar sozinho até 6 vezes.

## Onde fica cada coisa

- **Topo:**
  - CONECTAR e DEMO;
  - os modos Analógico, Digital e Foco;
  - ● REC para gravar a sessão;
  - MENU.
- **MENU → FERRAMENTAS:**
  - **Medições:** 0–100, retomada 60–120, frenagem 100–0 e 1/4 de milha, com recordes.
  - **Viagem:** viagem atual, histórico, custo, mapa de uso do motor e tempo de aquecimento. A viagem começa e termina sozinha com o motor.
  - **Manutenção:** hodômetro, trocas por quilometragem e diário de abastecimento com o consumo real.
  - **Diagnóstico:** prontidão dos testes, freeze frame, sondas lambda, termostato, tendência da mistura, aferição do velocímetro pelo GPS e relatório para o mecânico.
  - **Dados:** replay de sessões, imagem para compartilhar, resumo em Markdown para a Maple e backup ou restauração.
  - **Conquistas.**
- **MENU → Testes guiados:** check-up do motor e teste de partida.
- **MENU → Aparência e Visual:**
  - temas, modo noite, foto de fundo, fonte e HUD;
  - layouts, efeitos e ponteiros;
  - blocos do painel digital.
- **MENU → Extras:** comandos de voz e modo vitrine.
- **Modo PISTA** (botão no topo): medidor de força G e inclinação com os sensores do celular, e cronômetro de volta pelo GPS, com a melhor volta e a diferença ao vivo. Toque em "Ativar sensores" com o carro parado para calibrar e em "Marcar largada aqui" sobre a linha.
- **MENU → Visual analógico → Skins:** Gatinho, Dragão, Lobo, Raposa, Caveira, Sakura, Galáxia e Tigre, além de "Minha skin" com as suas cores.
- **MENU → Perfil do carro:** cada perfil guarda os próprios ajustes e registros.
- **MENU → Conexão:**
  - conexão rápida para a E46;
  - o que é atualizado com mais frequência;
  - velocidade pelo GPS quando o OBD2 não está conectado.
- **MENU → Alertas personalizados:** um limite próprio para qualquer leitura.
- **Ferramentas → Dados → Registro de depuração:** se algo não funcionar com o Vgate, mande esse arquivo.

## Bom saber

- O que acontece no **modo DEMO** não entra nos recordes, nas viagens nem nas conquistas.
- A E46 não informa o hodômetro pelo OBD2. Digite o km do painel uma vez em **Manutenção**.
- Os comandos de voz dependem do navegador. Se o Bluefy não oferecer reconhecimento de voz, o botão avisa.
- Faça as medições de desempenho só em local seguro e permitido.

## Skins e imagem própria no mostrador
- As 8 skins (gatinho, dragão, lobo, raposa, caveira, sakura, galáxia, tigre) são ilustrações originais, desenhadas em camadas. Cada uma é convertida em imagem uma vez só, para não pesar no celular.
- MENU › VISUAL ANALÓGICO › IMAGEM NO MOSTRADOR: escolha uma imagem para o velocímetro, o conta-giros e os mostradores menores. Ponteiro, números e escala continuam por cima. Use o controle "Escurecer" para dar contraste. As imagens ficam salvas por perfil do carro.
- Use só arte sua, gerada por você ou com licença de uso.

### Prompts prontos para gerador de imagem (Midjourney, DALL·E, Ideogram, Leonardo etc.)
Dica: peça imagem QUADRADA (1:1), desenho centralizado, sem números nem texto.
- Gatinho: "fundo circular de velocímetro, gatinho fofo rosa original estilo anime, olhos grandes brilhantes, pelos macios, brilhos e estrelinhas, fundo preto com bokeh roxo, centralizado, sem números, sem texto, ilustração digital detalhada, 1:1"
- Dragão: "fundo circular de mostrador de carro, cabeça de dragão vermelho original com escamas detalhadas, olho dourado brilhante, cuspindo fogo, fumaça e brasas, fundo escuro, centralizado, sem números, sem texto, arte digital épica, 1:1"
- Lobo: "fundo circular de conta-giros, lobo uivando para a lua cheia em cima de uma rocha, céu noturno azul com estrelas, neblina, luz de contorno azulada, sem números, sem texto, ilustração digital, 1:1"
- Raposa: "rosto de raposa laranja original, olhos âmbar, pelos detalhados, folhas de outono caindo, fundo marrom escuro com bokeh, centralizado, circular, sem números, sem texto, 1:1"
- Caveira: "caveira cromada estilizada com pistões cruzados, olhos vermelhos brilhantes, fumaça, estilo garagem custom, fundo preto, centralizado, circular, sem números, sem texto, 1:1"
- Sakura: "galho de cerejeira florido, pétalas rosas caindo, sol pálido, fundo rosa claro suave, estilo aquarela japonesa, circular, sem números, sem texto, 1:1"
- Galáxia: "nebulosa roxa e azul com núcleo de galáxia brilhante e planeta com anéis, estrelas, fundo do espaço profundo, circular, sem números, sem texto, 1:1"
- Tigre: "pelagem de tigre em close com listras orgânicas e olhos âmbar intensos espiando, textura realista, circular, sem números, sem texto, 1:1"
Para o seu carro: "BMW E46 prata visto de frente, faróis acesos, noite chuvosa com reflexos neon, centralizado, circular, sem texto, 1:1".
- COR DO TEMA (aparece ao escolher uma skin): escolha a cor de cada tema. "Trocar tom" muda a cor mantendo os detalhes da imagem; "Pintar tudo" deixa a arte inteira numa cor só. Ponteiro, brilho e números acompanham a cor. Cada skin guarda a sua cor.
- COR DO PONTEIRO (Visual analógico › Ponteiros): vale por cima da skin e do tema. AUTOMÁTICA volta a usar a cor da skin.

## Modo notebook: cabo K+DCAN (protocolo BMW DS2)
- Funciona só no Chrome ou Edge do computador (Windows, Mac ou Linux), não no iPhone.
- Instale o driver FTDI do cabo. Na E46 2001, deixe a chave do cabo na posição que liga os pinos 7 e 8 (K-line).
- MENU › CONEXÃO › CONECTAR CABO USB, com a ignição ligada. O app fala direto com a MS42 (endereço 0x12, 9600 baud, paridade par), como o INPA.
- Rotação, velocidade e acelerador vêm configurados. Para as outras leituras use CALIBRAR LEITURAS: compare os bytes ao vivo com o INPA e informe posição, número de bytes, multiplicador e soma.
- Pelo cabo ainda não há leitura e apagamento de falhas; use o INPA ou o Vgate para isso.

## Novidades
- Skin reage à rotação: a arte acende conforme o giro sobe e solta faíscas perto do corte (MENU › Efeitos).
- Rastro do ponteiro mais forte em acelerações rápidas.
- Vigia do arrefecimento: avisa quando a água sobe rápido, passa de 99 °C andando ou oscila muito com o motor quente.
- Manutenção: incluídos os pontos fracos da E46 (bomba d'água e termostato, reservatório e radiador, correia, CCV, fluido de freio).
- Ao abrir: conectar sozinho no Vgate (quando o navegador permite) e escolher o modo de abertura (MENU › Ao abrir o app).
- COMPARTILHAR PAINEL: gera uma imagem com o conta-giros e seus números para mandar no WhatsApp ou Instagram.
- Cabo K+DCAN: calibração automática (20 s), leitura e apagamento de falhas da MS42 e tela de cilindros (em teste).
- MINI-MAPA estilo jogo no lugar do mostrador de carga (modo analógico): mapa escuro gratuito (CARTO/OpenStreetMap) girando com o carro, rastro na cor da skin, zoom automático pela velocidade. Liga/desliga em Efeitos.
- DINAMÔMETRO VIRTUAL (Ferramentas › Medições): puxada em 3ª marcha gera curva de potência e torque estimadas; guarda até 6 puxadas e sobrepõe 4 para comparar.
- ESTABILIDADE DA MARCHA LENTA (Ferramentas › Diagnóstico): nota de 0 a 100 da lenta e aviso de possível falha de ignição.
- NAVEGAÇÃO: toque no mini-mapa, digite o destino e o app traça a rota (OpenStreetMap + OSRM, gratuitos, precisam de internet), com setas, distância e voz. Recalcula se você sair da rota.
- LIMITE DA VIA E RADARES: placa com o limite da rua no mini-mapa (pisca e fala se passar de 7 km/h acima) e aviso de radar fixo à frente. Dados do OpenStreetMap; no Brasil a cobertura é parcial.
- MEUS LAYOUTS: MENU › Layout › ARRUMAR MOSTRADORES. Arraste para mover, puxe o canto para mudar o tamanho. Até 3 layouts salvos.
- SAÚDE DO MOTOR (Ferramentas › Diagnóstico): nota de 0 a 100 com mistura, lenta, códigos de falha, bateria e arrefecimento.
- TESTE DE BATERIA E ALTERNADOR: agora inclui uma fase com faróis, ar e desembaçador ligados.

## Menu organizado
O menu agora tem abas: CONEXÃO, CARRO, SKINS E CORES, PAINEL, DIGITAL, MAPA, ALERTAS, DIAGNÓSTICO e EXTRAS, mais uma busca no topo (ex.: "ponteiro", "radar"). FERRAMENTAS e SESSÕES GRAVADAS ficam sempre no alto. O app lembra a última aba aberta.

## Estúdio de layout (MENU › Painel)
- + CRIAR LAYOUT: dê um nome e escolha um modelo de partida (Padrão, Duplo, Corrida ou Tríplice).
- No estúdio: arraste para mover (a grade ajuda a alinhar e o centro "gruda"), puxe o canto para mudar o tamanho, toque num mostrador para MENOR/MAIOR, CENTRALIZAR, ESCONDER e escolher o que ele MOSTRA (água, bateria, MAF, consumo, potência, correções…). DESFAZER volta passo a passo.
- MEUS LAYOUTS: lista com prévia, USAR, EDITAR, DUPLICAR e APAGAR. Cada layout tem uma versão deitada e uma em pé.

## Cabo K+DCAN: mais leituras da MS42
- Posições confirmadas numa coleta real: rotação, velocidade, acelerador, MAF, água, admissão, bateria e tempo de injeção. O consumo é calculado pelo MAF.
- OCUPAÇÃO DOS BICOS (%): quanto do tempo os bicos ficam abertos (acima de 85–90% eles estão no limite).
- Ferramentas › Diagnóstico › CENTRAL DO MOTOR: número da DME, interruptores ao vivo, NOVA COLETA e tabela comparando as coletas.
- DESCOBRIR INTERRUPTORES: teste guiado (ar-condicionado, embreagem, freio) que acha o sinal de cada um na central.
- Coleta RÁPIDA (só lenta) ou GUIADA (lenta, 2.000, 3.000 rpm e soltar), com instruções na tela e por voz.
- Marcha lenta medida mais rápido pelo cabo (cerca de 7 leituras por segundo).
- FUNDO ATRÁS DOS MOSTRADORES (MENU › Painel › Aparência): fibra de carbono, couro, alumínio escovado ou alcantara.
- Botão ✦ VITRINE na tela principal (também passa pelas skins).
- VIGIA DA SONDA E DO CATALISADOR (automático, pelo Vgate): a cada 10 min de estrada mede as sondas por 15 s; avisa sonda lenta ou catalisador fraco só se repetir em 3 medições. Histórico em Ferramentas › Diagnóstico.
- MODO VITRINE agora mostra só o visual que você escolheu (skin, tema, fundo e layout), com o painel em movimento.

## Oficina, pista e partida
- RELATÓRIO PARA O MECÂNICO (Ferramentas › Diagnóstico): página completa com saúde do motor, códigos com descrição, leituras comparadas com o normal do M52TU, marcha lenta, sondas e catalisador, bateria, coletas do cabo, dinamômetro, velocímetro e manutenção. ENVIAR abre o compartilhar do iPhone (WhatsApp); também BAIXAR, COPIAR TEXTO e IMPRIMIR/PDF.
- VALORES DE REFERÊNCIA DO M52TU: no painel digital, cada bloco mostra a faixa normal no rodapé (✓ verde dentro, ⚠ laranja fora), conforme o motor está desligado, em lenta fria, lenta quente ou rodando. Tabela completa em Ferramentas › Diagnóstico.
- CORREÇÃO DO VELOCÍMETRO PELO GPS: depois de aferir (Diagnóstico › Aferir o velocímetro), toque em CORRIGIR O VELOCÍMETRO. Painel, viagens, hodômetro e medições passam a usar a velocidade corrigida; com o GPS ligado o app reconfere sozinho.
- VOLTA FANTASMA (modo Pista): o traçado da melhor volta aparece com um fantasma andando no ritmo dela e quantos metros você está à frente ou atrás.
- TREINADOR DE TROCA (Menu › Alertas): FIXO, ECONOMIA (troca cedo, bip suave), POTÊNCIA (ponto ideal por marcha, pela sua puxada no dinamômetro ou pela curva de fábrica) ou AUTOMÁTICO (pé leve = economia, pé no fundo = potência).
- ANIMAÇÃO DE PARTIDA (Menu › Painel › Efeitos): ao ligar o motor, os ponteiros varrem com um brilho na cor do tema e um som curto. Botão TESTAR.
- VIDRO DOS MOSTRADORES (Menu › Painel › Efeitos): REALISTA (sombra do aro, reflexo curvo, faixa de luz e sombra do ponteiro que acompanha a luz de cima), SUAVE ou SEM VIDRO.
- GESTOS NOS MOSTRADORES (modo analógico): um toque num relógio pequeno troca a leitura (água, bateria, MAF, consumo, injeção…); segurar abre os detalhes com gráfico dos últimos 3 minutos e a faixa normal do M52TU; dois toques dão zoom em tela cheia (toque de novo ou espere 8 s para voltar).

## Layouts largos (Menu › Painel › Layout)
- DUPLO CENTRAL: dois relógios grandes com carro (ou a arte da skin) no centro, água e bateria nas pontas.
- ARCOS: arcos abertos nas laterais, velocidade grande no centro, barras de água e bateria.
- LÂMINAS: escalas angulares metálicas que acendem na cor do tema, centro com textura hexagonal.
- Pensados para o celular deitado; em pé, cada um vira uma versão resumida (conta-giros no estilo do layout, velocidade, marcha, água e bateria).
- MODO SPORT: automático (pé no fundo ou acima de 5.200 rpm o fundo fica vermelho), sempre ou desligado.
- CENTRO: carro/arte da skin ou o mini-mapa. Barra inferior com hora, água, bateria, consumo e hodômetro.
- CENTRO INTELIGENTE nos layouts largos: no AUTOMÁTICO mostra o carro (ou a velocidade) parado, o mini-mapa rodando e a FORÇA G com o pé no fundo; também dá para fixar CARRO/VELOCIDADE, MAPA, FORÇA G ou COMPUTADOR DE BORDO.
- TOQUES nos layouts largos: toque no centro troca o que ele mostra; segure um relógio para ver detalhes e gráfico; dois toques ligam/desligam o Sport.
- TRANSIÇÕES: ao trocar de layout as escalas se desenham do zero e o layout antigo some desfocando; ao entrar no Sport passa uma faixa de luz vermelha.

## Bordo, bateria, skin e abertura
- Ferramentas › BORDO: autonomia (pelo último tanque cheio do diário e o consumo medido), viagem atual com custo, quilômetros, média e gasto do mês. Tamanho do tanque (63 L) e preço do litro ajustáveis.
- BATERIA EM REPOUSO: com o motor desligado e o Vgate conectado, o app mede a bateria sozinho antes da partida e avisa se estiver fraca. Entra na saúde do motor e no relatório.
- Skin LARANJA CLÁSSICO: números e ponteiros laranja em fundo preto com aros cromados, no espírito dos painéis alemães do início dos anos 2000 (desenho original, sem logotipos).
- ABERTURA INTERATIVA: saudação, botão LIGAR PAINEL (com animação de partida), atalhos VGATE, CABO, DEMO e VITRINE, e cartões com saúde, última viagem, autonomia, bateria parada e próxima revisão (tocar abre a ferramenta). Arraste no relógio para "acelerar" com som. Entra sozinha em 12 s ou quando o Vgate conectar. Pode voltar à abertura simples em Menu › Painel › Efeitos.

## Cabo K+DCAN: tabela da MS42 corrigida (conversão do INPA)
- Bloco 0B 03: admissão na posição 10 (antes o app lia a 13, que é a água saindo do radiador), motor 11, ÓLEO 12 (novo), RADIADOR 13 (novo), AVANÇO 14 (novo, fórmula −0,375·x+72), injeção 15, integrador da lenta 17 e atuador de lenta 19 (novos), bateria 23, correção de mistura bancos 1 e 2 nas posições 24 e 26 (novas).
- Saúde do motor ganha o item "Termostato e radiador (cabo)" comparando água do motor e do radiador.
- Valores de referência para óleo, atuador e integrador da lenta.

## Vgate mais rápido
- Rodízio por prazo: cada leitura tem um intervalo (rotação e velocidade sempre; acelerador 0,15 s; MAF 0,25 s; avanço e carga 0,5 s; mistura 1,2 s; água 2,5 s; admissão 4 s; bateria 3 s).
- Pedido com resposta única (ex.: 010C1) quando o adaptador aceita: o ELM327 não espera por outras centrais.
- Menu › Conexão mostra quantas leituras por segundo estão chegando.

## Pista e avisos
- Barra de delta (±2 s) contra a melhor volta: verde ganhando, vermelho perdendo, brilha quando você está recuperando tempo. Tempo PREVISTO da volta.
- Luzes de aviso fixas no topo (água, óleo, bateria, falha gravada, pouco combustível, revisão vencida), sem cobrir os relógios; piscam quando é grave. Toque para ver a lista de avisos.

## Skin PERSEGUIÇÃO
- Rodovia noturna com chuva e giroflex vermelho e azul (imagens geradas para o app). Ponteiros azuis, luz vermelha. Ícone da caveira (skin Caveira) também atualizado.

## Interface mais limpa
- Barra de cima compacta (ícones ▶ demo, ● gravar, ☰ menu, ⏻ quando conectado) e numa linha só no celular deitado.
- Com o carro conectado, a barra some depois de 6 s sem toque e os relógios ocupam a tela toda; um toque traz de volta. O ponto de estado e as luzes de aviso ficam no canto. Desliga em Menu › Painel.
- Relógios pequenos com LEITURA FÁCIL: só o início e o fim da escala, nome e valor maiores (ou ESCALA COMPLETA).
- Modo Foco em pé: a rotação não corta mais na lateral.
- Rótulos dos relógios grandes (KM/H, RPM x1000) e o aviso ❄ FRIO saíram do caminho do ponteiro.
- Em pé, a barra de cima cabe numa linha (modos viram ícones ◔ ▦ ◉ ⚑, conectar vira ⚡).
- Mini-mapa sem internet: mostra um radar com o seu rastro em vez de ficar vazio, e o app guarda os pedaços de mapa já vistos para funcionar offline nos caminhos de sempre.

## Acabamento visual
- Ícones próprios (desenhos finos na cor do tema) no lugar de símbolos que o iPhone transformava em emoji.
- Fontes guardadas no app (pasta fontes/): o visual é o mesmo com ou sem internet.
- Iluminação de fábrica: ao ligar, os números acendem antes e os ponteiros por último. Modo noite agora começa no AUTOMÁTICO (18h–6h).
- Marca de pico na rotação e na velocidade (fica uns segundos no máximo).
- Faixa normal verde nos relógios de água, óleo e bateria; anel da água que vai do azul (frio) à cor do tema (quente).
- Arte da skin desfocada no fundo do painel.
- Layouts largos: cor do ponteiro também em Arcos e Lâminas, e cor do modo Sport à escolha (vermelho, laranja, amarelo, roxo, azul).
- Modo digital: blocos com acabamento de vidro, faixa de cor por tipo (temperaturas, elétrica, mistura, ar, motor) e destaque laranja no que estiver fora do normal.
- Troca de modo deslizando o dedo para os lados, com animação na direção certa.
- Tudo isso pode ser ligado e desligado em Menu › Painel › Detalhes dos relógios.

## 25/12/2026: acabamento e teste no carro
- Linha tracejada removida também do fundo padrão.
- Digital: gráfico ao lado do número (não passa mais por cima) e marcha separada da rotação.
- Relógios pequenos: só nome e valor, sem números da escala (ESCALA COMPLETA continua no menu).
- Foco: rotação, marcha e velocidade bem maiores. Pista: velocidade ao lado da volta atual.
- Em pé, o botão Pista não fica mais cortado na barra de cima.
- TESTE NO CARRO (Menu › Diagnóstico › Testes guiados): roteiro por voz (motor desligado, lenta, 2.000, 3.000, soltar, rodar 2 min) com resultado na tela e arquivo de texto para enviar. Sem localização no arquivo.
- Contador de leituras por segundo corrigido.

## 26/12/2026: skins novas
- LOBO, KOI E ONDA e SAKURA refeitas, com um desenho em cada relógio.
- SAMURAI ONI refeita: máscara no conta-giros, samurai e lua vermelha no velocímetro e um desenho próprio em cada relógio pequeno.
- O app aceita seis desenhos por skin (skins/<id>-m1 a m6).
