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
