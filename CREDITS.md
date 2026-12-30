# Créditos de arte

## Magos e bandeiras: `arte/`, `public/magos/` e `public/crests.js`

Originais deste projeto. Os magos são modelos 3D escritos em código, e as imagens de `public/magos/` são fotos das peças deles: corpo, cabelos, barbas, olhos e adornos. Nenhum arquivo de terceiros foi usado.

## Efeitos de magia: `public/magia.png`

Folha montada a partir de sprites do **Particle Pack** (versão 1.1), de **Kenney Vleugels** ([kenney.nl](https://kenney.nl/assets/particle-pack)).

- Licença: **Creative Commons Zero (CC0 1.0)**, domínio público. Uso livre em projetos pessoais e comerciais, com ou sem modificação. Crédito não é obrigatório, mas fica aqui por cortesia.
- Texto da licença: https://creativecommons.org/publicdomain/zero/1.0/
- Cópia usada: o pacote original redistribuído em https://github.com/Calinou/kenney-particle-pack (commit 7e801dc), com o arquivo LICENSE.txt de Kenney.

Modificações: cada sprite foi reduzido de 512 para 64 ou 128 pixels e salvo só com o canal de transparência (branco), numa folha de 384 × 192. O jogo pinta cada um com a cor da casa na hora de desenhar.

| Posição na folha (x, y, tamanho) | Arquivo original | Uso no jogo |
|---|---|---|
| 0, 0, 64 | `star_06.png` | Centro do feitiço e brilho de lançamento |
| 64, 0, 64 | `circle_05.png` | Halo, cauda e sombra do feitiço |
| 128, 0, 64 | `star_04.png` | Faíscas do rastro |
| 192, 0, 64 | `twirl_03.png` | Redemoinho em volta do feitiço |
| 256, 0, 64 | `magic_03.png` | Impacto de feitiço e explosões |
| 320, 0, 64 | `circle_02.png` | Onda de choque, escudo |
| 0, 64, 128 | `magic_02.png` | Selo girando nas runas |
| 128, 64, 128 | `light_01.png` | Aura do grande feitiço |
| 256, 64, 128 | `magic_01.png` | Círculo mágico do grande feitiço |

## Fontes

Grenze Gotisch e Alegreya Sans, com licença SIL Open Font License 1.1 (pacotes @fontsource).
