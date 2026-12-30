# Duelo em Umbravale

Jogo de magia para até 6 pessoas na mesma rede. Um computador hospeda, e cada pessoa joga no próprio navegador, no computador ou no celular. Dá para jogar cada um por si ou em times de 2 ou 3, e o salão guarda um ranking de vitórias.

![Partida com seis magos no salão](docs/partida.png)

## Como abrir

O computador que hospeda precisa do [Node.js](https://nodejs.org) 20 ou mais novo. Os outros aparelhos só precisam do navegador.

**No Windows:** dê dois cliques em `Iniciar jogo.bat`. Na primeira vez, ele baixa o que falta, e isso pede internet. Depois, o jogo abre sozinho no navegador.

**Em qualquer sistema:**

```
npm install
npm start
```

**No Docker:** o jogo continua no ar mesmo com as janelas fechadas, e o computador que hospeda não precisa do Node.js. No Windows, abra o Docker Desktop e dê dois cliques em `Iniciar no Docker.bat`. No Linux e no Mac, informe o endereço do computador na rede, que é o que vai no código QR:

```
ENDERECO=http://192.168.0.10:7777 docker compose up -d --build
```

Para desligar, pare o container `duelo-em-umbravale` no Docker Desktop ou rode `docker compose down` na pasta do jogo. Repita o início depois de reiniciar o computador, de mudar de rede ou de baixar uma versão nova. O jogo não usa banco de dados: as vitórias ficam na memória e zeram quando ele é desligado.

Abra <http://localhost:7777>, escreva seu nome, monte o seu mago se quiser e entre. O salão mostra o endereço e o código QR para as outras pessoas. Quem chega primeiro escolhe o modo, começa o duelo e pode completar os lugares com autômatos. Depois do sorteio das casas, uma contagem de 3 segundos mostra onde cada um está. Quando ela acaba, está valendo.

Quem sai da sala libera o lugar na hora. No meio do duelo, o jogo pede confirmação e quem sai conta como eliminado, sem dar ponto a ninguém. Se sobrar só um mago, ou só um time nos duelos em times, a vitória é dele.

O tutorial "Como jogar" fica na tela principal, em oito passos com imagens animadas do próprio jogo.

## Seu avatar

![A tela Personalizar, com o mago vestido pela Casa Brasa](docs/avatar.png)

O seu mago aparece ao lado do nome. Toque em **Personalizar** para escolher o gênero, o tom de pele, o corte e a cor do cabelo, os olhos, a pintura do rosto, os óculos e o brinco. No masculino também há barba e bigode. Quem não quiser mexer entra direto, com um mago sorteado.

- **No salão:** toque no seu lugar ou no botão Personalizar para mudar de novo. Depois que o duelo começa, o avatar fica como está até a próxima partida.
- **A roupa é da casa:** o sorteio veste o mago, com roupa, chapéu e cajado próprios. O gênero muda o corpo e o corte da roupa, e o rosto é sempre o que você montou.
- **Toque da casa:** cada uma deixa um efeito no cabelo e na barba. As pontas viram fogo na Brasa, espuma na Maré, nuvem na Vendaval e cristal na Quartzo. Na Raiz nascem folhas e flores. Na Eclipse aparecem estrelas, e os olhos se acendem. Na tela Personalizar dá para ver o seu mago vestido por cada casa.

O avatar fica guardado no navegador de cada aparelho.

## Controles

| | Computador | Celular |
|---|---|---|
| Andar | `W` `A` `S` `D` ou setas | Polegar esquerdo |
| Atirar | O mouse mira, com uma linha de mira no chão; o clique atira, e segurar continua atirando | Polegar direito: toque rápido atira no rival mais próximo; segurar parado continua atirando nele; segurar e arrastar atira sem parar para onde a linha de mira aponta (volte ao centro para parar) |
| Impulso | `Espaço` ou `Shift` | Botão Impulso |
| Runa | `E` ou botão direito | Botão Runa |
| Grande feitiço, um por partida | `Q` | Botão dourado |
| Tela cheia | `F` | Botão no alto da tela |
| Som | `M` | Botão no alto da tela |
| Escolher quem assistir, depois de cair | Setas `←` `→` (ou `A` `D`), as setas da barra embaixo, ou clique no mago ou na placa dele | Setas da barra embaixo, ou toque no mago ou na placa dele |
| Sair da sala | Botão Sair da sala no salão, ou a porta no alto da tela durante a partida | Igual ao computador |

## Modos e ranking

- **Todos contra todos:** vence quem continuar de pé depois que todos os outros caírem.
- **Times de 2 ou 3:** cada pessoa escolhe o seu time no salão (Engrenagem, Ampulheta ou Sino) ou deixa em "Tanto faz", e quem não escolheu vai para o time com menos gente. O anfitrião também pode sortear todos os times. Feitiços, runas e grandes feitiços não ferem os colegas, e cada time tem um aro no chão com a sua cor. Vence o time que ainda tiver alguém de pé.
- **Ranking da sala:** aparece no salão e no fim de cada partida, com as vitórias de cada mago desde que entrou. Nos times, todos do time vencedor ganham a vitória, até quem já tinha caído.

## O que muda a cada partida

- **Casa:** o sorteio dá a cada mago uma de seis casas, com uma vantagem e um grande feitiço próprios. Cada casa tem o seu mago, a sua bandeira e o seu símbolo, que aparece no placar, nas setas e nos botões.
- **Salão:** paredes, livros e ambiente são sorteados. Cada mago nasce num canto próprio, longe dos rivais, com barreiras entre vizinhos e entradas livres para o centro.
- **Familiares:** coruja, dragãozinho, sapo, lesma lunar, gralha e raposa aparecem nos livros. Eles curam, fortalecem ou atrapalham os rivais.
- **Objetos:** alguns ajudam, como o chá e o espelho. Outros atrapalham, como a tinta viva e a geleia sonolenta. Nunca há mais de seis no chão ao mesmo tempo.
- **Salão vivo:** névoa, chão encerado, estrelas cadentes e outros eventos mudam as regras para todos por alguns segundos.
- **Quando algo atrapalha você:** uma mensagem translúcida no meio da tela diz o que é e quem causou, e some aos poucos em 5 segundos. Se outro efeito chegar antes, ele toma o lugar na hora e a contagem recomeça. O símbolo do efeito fica sobre o seu mago, com um aro que mostra quanto tempo falta. Sobre os rivais aparece só o símbolo.

Depois de 90 segundos, o salão desaba pelas bordas e empurra todos para o centro.

## No celular

![Partida no celular, com os controles de toque](docs/celular.png)

- Toque em **Tela cheia** antes de começar e deite o aparelho para enxergar mais.
- **Deitar**, no alto da tela, deixa o jogo na horizontal mesmo com o giro automático do celular desligado. No Android o aparelho trava deitado, em tela cheia. No iPhone o navegador não deixa travar, então a página gira sozinha: deite o celular para a esquerda.
- Pinça e toque duplo não dão zoom na tela, para um toque errado não tirar o salão do lugar.
- **iPhone:** se o botão Tela cheia mostrar um aviso, toque em Compartilhar, escolha **Adicionar à Tela de Início** e abra o jogo por lá.
- **iPhone sem som:** veja se a chave de silencioso está ligada.

## Se alguém não conseguir entrar

- Todos precisam estar na mesma rede. Redes de visitante costumam impedir que um aparelho enxergue o outro.
- Na primeira vez, o Windows pode perguntar se o Node.js ou o Docker tem acesso à rede. Permita em **redes privadas**.
- Com uma VPN ligada, o endereço mostrado pode ser o errado. A janela do servidor lista todos os que encontrou: tente outro ou desligue a VPN. No Docker, defina `ENDERECO` com o endereço certo antes de iniciar.
- O jogo usa a porta 7777. Para trocar no PowerShell: `$env:PORT=8080; npm start`. No Linux e no Mac: `PORT=8080 npm start`.

## Se a partida travar para alguém

O próprio mago responde na hora, mesmo com o Wi-Fi oscilando. O que a rede atrasa são os rivais e os acertos. No fim de cada partida, a janela do servidor mostra quanto a conexão de cada pessoa demorou na ida e volta. No Docker, isso aparece em `docker logs duelo-em-umbravale`.

- Até uns 60 ms, a partida corre bem. Acima de 100 ms, aproxime o aparelho do roteador ou passe para a rede de 5 GHz.
- Se todos estiverem com números altos, ligue por cabo o computador que hospeda.
- Se a conexão cair no meio da partida, o jogo avisa e volta sozinho ao mesmo lugar, desde que a rede retorne em até 15 segundos.

O jogo não tem senha: qualquer pessoa na mesma rede pode entrar. Use em redes em que você confia e não abra a porta para a internet.

## Para mexer no código

| Arquivo | O que faz |
|---|---|
| `server.js` | Entrega os arquivos e liga os jogadores à partida |
| `game.js` | Regras, autômatos e eventos |
| `map.js` | Sorteio do salão |
| `public/shared.js` | Casas, familiares, objetos, eventos e ambientes |
| `public/main.js` | Telas e controles |
| `public/camera.js` | Câmera que segue o seu mago no centro da tela |
| `public/watch.js` | Quem a câmera acompanha depois que você cai: a sua escolha ou, sem escolha, um colega de pé nos times ou quem derrubou você |
| `public/curses.js` | O que atrapalha os magos: símbolo, duração e mensagem de cada efeito |
| `public/predict.js` | Mostra seu comando na hora, sem esperar a rede |
| `public/walk.js` | O andar do mago, a mesma conta no servidor e no navegador |
| `public/stage.js` | Desenho da partida |
| `public/avatar.js` | O que dá para escolher no avatar, e a leitura e a conferência dele no servidor e no navegador |
| `public/mirror.js` | A tela Personalizar |
| `public/photos.js` e `public/builder.js` | Baixam as fotos dos magos e montam cada avatar com elas, à parte da página, para o jogo não travar |
| `public/art.js` | Magos, familiares, pisos e paredes; pinta os efeitos de magia com a cor de cada casa |
| `public/crests.js` | Bandeiras das casas |
| `public/magos/` e `public/magos.js` | Fotos dos magos em 3D, uma por peça do avatar, e a tabela que as descreve. São gerados: não edite à mão |
| `arte/` | Modelos 3D dos magos e o gerador das fotos |
| `public/magia.png` | Folha de efeitos de magia (feitiço, impacto, runa, grande feitiço) |
| `public/audio.js` | Trilha e efeitos sonoros |
| `public/tutorial.js` | Cenas do "Como jogar" |
| `Dockerfile` e `compose.yaml` | Montam e ligam o container |

As regras rodam no servidor. O navegador envia os comandos, adianta o próprio mago na tela e se acerta com o que o servidor responde. `npm test` roda os testes.

**Para mudar um mago:** edite `arte/magos3d.js`, rode `node arte/gerar.mjs magos=brasa` com o nome da casa (sem nada, faz todas) e abra no navegador o endereço que aparecer. Leva até um minuto por casa e pede um computador com placa de vídeo. Com `pecas=h4`, faz só aquela peça. O jogo não usa 3D ao vivo: ele monta cada avatar com as fotos prontas, para pesar pouco no celular, e desenha um mago mais simples enquanto elas não chegam.

**Para criar uma opção de avatar**, como um corte de cabelo: acrescente o nome no fim da lista em `public/avatar.js`, modele em `arte/magos3d.js`, diga em `public/builder.js` onde fica a abertura do cabelo e gere as fotos da peça nova.

## Créditos

História, magos em 3D, bandeiras, desenhos, trilha e sons são originais e feitos por código. A única arte de terceiros é a folha de efeitos de magia (`public/magia.png`), feita com sprites do Particle Pack de Kenney, de domínio público (CC0). As fontes são Grenze Gotisch e Alegreya Sans, com licença SIL Open Font License 1.1. Origem e licença de cada arquivo estão em [CREDITS.md](CREDITS.md).
