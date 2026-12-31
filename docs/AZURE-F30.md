# Azure F30

Mesmo código do Azure, montado com `__CARRO__ = "f30"` (`monta.mjs`). Sai em `site/f30/`. Dados do carro em `src/nucleo/modelo.js`.
Chaves `azf30_`, banco `azure-f30` e cache `azuref30-`: os dois apps moram no mesmo endereço e não dividem nada.

- Rede CAN: ATSP6, depois ATSH7E0 (só o motor). Se a central aceitar, até seis itens por pedido; senão, um por um.
- Pedal: itens 5A ou 49. O 11 é a borboleta, que no N20 (Valvetronic) fica quase aberta.
- Turbo: item 0B menos o 33. Sem o 33, a pressão de fora é medida com o motor parado e a ignição ligada.
- Potência: 62 x 63 (torque da central) quando existem; senão, pelo ar. Consumo: 5E quando existe.
- Sem medidor de ar na lista (10), o ar sai da carga absoluta (43), pela definição da norma.
- Limites de água e óleo: manual ST1111 da BMW. Revisões, faixa da admissão e limites de tensão são escolhas do app.
- Falta confirmar no carro: quais itens a MEVD17.2 informa. Nada aqui foi testado numa F30 de verdade.
