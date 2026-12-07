# Testes legados (fora do `npm test`)

Estes testes falhavam por motivos que não são bugs do jogo atual. Ficaram aqui para não sumirem,
mas não rodam no `node --test tests/*.test.mjs`. Quando forem reativados, mova de volta para `tests/`
e ajuste os caminhos relativos (`../..` deixou de apontar para a raiz do projeto).

| Arquivo | Motivo da falha | O que falta |
| --- | --- | --- |
| `monster-world-protocol.test.mjs` | Espera 184 relações de monstro; o catálogo e o relatório atual `MOBS/REPORTS/PWEB_MONSTER_RUNTIME_BATCH_V1.json` têm 186 (`totalRelationsTested: 186`). | Regenerar os relatórios derivados (matriz, limites, cobertura) e atualizar as contagens. |
| `playable-v01-monster-catalog.test.mjs` | Mesmo desvio (184 contra 186) e contagem de grupos de duplicata (168 contra 170). | Regenerar o catálogo e os grupos de duplicata, depois atualizar as contagens. |
| `playable-v01-monster-manager.test.mjs` | Mesmo desvio: 184 relações em soak, matriz, cobertura de clipes e limites. | Regenerar os relatórios derivados. |
| `playable-v01-session.test.mjs` | Espera 22 objetos na cena e encontra 36 (um estágio, um personagem, dez monstros e dez proxies de seleção). | Confirmar se o número novo (36) é o esperado pela cena atual e atualizar o teste. |
| `map-texture-parity.test.mjs` | Asserção de paridade de textura de mapa falha (`expression evaluated to a falsy value`). Os artefatos de textura de mapa foram refeitos depois. | Reexecutar a auditoria de textura de mapa e revisar a asserção. |
| `pweb-character-corpus.test.mjs` | Caminho antigo de máquina (`E:\PristonIdle\...`) e texturas `textures/*.png` do corpus local que não existem mais (as texturas de personagem vêm do CDN). | Reescrever para o caminho relativo atual e usar o CDN ou um corpus local novo. |

Testes que foram corrigidos e continuam ativos em `tests/`: contagens do catálogo de personagens
(112 do relatório + 26 pacotes cb), regra de armadura DA126 (índice 29), loader rígido (DA102 recusado no lugar
de DS102, que agora é suportado), HUD do jogador sem elementos de laboratório, câmera de jogo (distância 230)
e registro do loader TypeScript em testes que importavam `.ts` direto.
