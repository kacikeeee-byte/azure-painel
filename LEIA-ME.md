# Azure

Painel e diagnóstico OBD2 para a BMW E46 323i 2001 (motor M52TU, central Siemens MS42). Funciona no navegador, sem instalar nada e sem servidor: os dados ficam só no aparelho.

- App: https://kacikeeee-byte.github.io/azure-painel/
- Versão anterior (29/12/2026): https://kacikeeee-byte.github.io/azure-painel/classico/

## Usar no iPhone com o Vgate iCar Pro BLE 4.0

1. Instale o **Bluefy** (grátis na App Store). O Safari e o Chrome do iPhone não acessam Bluetooth.
2. Não pareie o Vgate nos Ajustes do iPhone. Encaixe na tomada OBD e ligue a ignição.
3. Abra o endereço do app no Bluefy, toque em **Conectar ao Vgate** e escolha **IOS-Vlink**.
4. Para abrir com um toque, veja **Ajustes, Ícone na tela de início**.

Android e computador: Chrome ou Edge. No computador também funciona o **cabo K+DCAN** (chave dos pinos 7 e 8, driver FTDI, INPA fechado).

## O que tem

| Aba | Conteúdo |
|---|---|
| Painel | Relógios (Clássico, Arcos, Lâminas), Digital, Foco e Mapa, com o consumo médio. Deslize para trocar; toque num relógio ou num canto para ver o gráfico e mudar a leitura. A lua liga o modo silencioso |
| Carro | Autonomia com os litros lidos no painel do carro, consumo com medição que zera, viagens com mapa, nota de economia e imagem para compartilhar, abastecimentos, manutenção por quilômetros, gasolina e tempo, bateria parada |
| Diagnóstico | Nota do motor, códigos com explicação, leituras contra o normal, testes guiados (inclusive o VANOS e se o Vgate lê o nível do tanque), gravações, cabo, relatório para o mecânico |
| Desempenho | 0 a 100, 60 a 120, 100 a 0, 402 m, dinamômetro, voltas, força G |
| Ajustes | Conexão, 16 temas com cor e ponteiro à escolha, painéis salvos, avisos, câmbio e combustível, cópia dos dados |

No conta-giros, os segmentos vermelhos descem até 4.500 rpm com o motor frio e vão apagando conforme a água esquenta.

**Consumo.** O painel mostra a média: quilômetros divididos por litros desde que você zerou, em Carro, Consumo. Ela continua de uma viagem para outra e aparece depois de 1 km. O consumo imediato, que pula a cada pisada, só aparece se você escolher essa leitura para um lugar do painel. A conta usa o ar que entra no motor (MAF), o etanol da gasolina escolhida e o corte de combustível ao soltar o pedal. Com dois tanques cheios registrados, o app compara com a bomba e se corrige.

**Avisos.** Quando algo sai do normal aparece uma faixa grande com o que fazer, em qualquer aba. O app guarda sozinho os 3 minutos antes e o minuto depois, em Diagnóstico, Gravações (as 12 mais recentes). Código de falha novo é avisado sozinho: o app confere a contagem da central a cada minuto.

**Modo silencioso.** Com o carro conectado, toque na lua no alto do painel: fica só a velocidade. Cada relógio volta sozinho quando a leitura dele sai do normal, e o conta-giros volta em giro alto. Um toque na tela mostra tudo por alguns segundos.

**Tanque.** A central do motor não informa o nível, mas o painel da E46 mostra os litros num menu escondido. Em Carro, Ler tanque no painel, o passo a passo e o campo para digitar o número.

**Trajeto.** Desligado de fábrica. Ligue em Carro, Viagens, Guardar o trajeto. Usa o GPS durante a viagem e fica só no aparelho. Na imagem para compartilhar, 400 metros de cada ponta ficam de fora.

## Limites

- O que o carro informa pelo OBD2 é pouco e lento (cerca de 10 leituras por segundo no ISO 9141). Óleo, saída do radiador e tempo de injeção só pelo cabo.
- Consumo, potência e autonomia são estimativas. O relatório ajuda, mas não substitui o scanner da oficina.
- Nas leituras pelo cabo, a fórmula do avanço de ignição ainda falta ser confirmada com o **Teste no carro**.

## Para mexer no código

```
npm install          # só o esbuild
npm run monta        # gera o site em site/
npm run teste        # testes de contas e protocolo
npm run tela         # testes no navegador, com Vgate e cabo simulados (precisa do Playwright)
```

- `src/nucleo`: armazenamento, estado das leituras, voz, utilidades
- `src/carro`: Bluetooth, ELM327, DS2 (cabo), contas do motor, vigias, testes
- `src/telas`: interface; `src/telas/painel` são os relógios
- `classico/`: a versão anterior, num arquivo só
- `ferramentas/skins.py`: prepara as imagens de um tema novo
- `ferramentas/publica.sh`: monta e envia para o ramo `gh-pages`, que é o que fica no ar
- `docs/PLANO-V2.md`: decisões do redesenho e falhas corrigidas

Letra B612 (licença em `fontes/B612-LICENCA.txt`). Mapas © colaboradores do OpenStreetMap.
