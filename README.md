# Futsal World

Carreira de técnico de futsal para Android e PC. Você assume um clube da Liga Nacional ou da Liga Silver, monta o quinteto, treina, contrata e comanda a partida ao vivo em um ginásio 3D.

## O que já tem

- **Partida ao vivo** simulada jogador a jogador: cronômetro parado, trocas volantes, faltas acumuladas com tiro livre sem barreira a partir da sexta, expulsão de dois minutos, pedido de tempo, goleiro-linha, prorrogação e pênaltis. Três câmeras, replay do gol e som de ginásio.
- **Modo jogador**: antes da partida, na carreira ou no amistoso, escolha entre técnico e jogador. No modo jogador você controla um atleta por vez, com passe na direção apontada, chute com força e canto, drible, bote e troca de marcador, em três dificuldades. Dá para alternar entre os modos na pausa.
- **Carreira**: 32 clubes, 15 rodadas, mata-mata de ida e volta, Copa LNF, acesso e queda, várias temporadas, demissão e convites.
- **Gestão**: escalação, tática, treino, mercado, contratos, patrocínio, ingresso, diretoria, torcida e entrevistas.
- **Amistoso** entre dois clubes quaisquer.
- Toque, teclado e controle. Celular em pé ou deitado.

## Como rodar

```bash
npm install
npm run dev           # no navegador
npm test              # testes do motor
npm run pc            # janela de PC (Electron)
npm run pc:exe        # gera os .exe (no Windows)
npm run android:sync  # atualiza o projeto Android; depois, ./gradlew assembleDebug em android/
```

O workflow **Futsal World** gera o APK e os `.exe` a cada pull request e publica a versão da `main` em Releases.

## Atalhos na partida

Espaço pausa. `1` a `4` mudam a velocidade. `C` troca a câmera. `G` liga o goleiro-linha. `T` pede tempo. `F11` alterna a tela cheia no PC.

No modo jogador:

| Ação | Teclado | Controle | Toque |
| --- | --- | --- | --- |
| Mover | `WASD` ou setas | analógico esquerdo | polegar esquerdo |
| Correr | `Shift` | RT ou RB | puxar além do círculo |
| Passe / trocar de marcador | `J` ou `Z` | A | Passe / Trocar |
| Chute (segurar dá força) / bote | `K` ou `X` | X ou B | Chute / Bote |
| Drible | `L` ou `C` | Y | Drible |
| Pausa / câmera | Espaço / `V` | Start | botões no alto |

## Organização

- `src/engine/`: motor puro, sem tela. `match/sim.ts` é a partida, `season.ts` o calendário e as chaves, `career.ts` a carreira.
- `src/ui/`: telas em React. `match/arena.ts` desenha o ginásio com three.js; `match/controls.ts` lê toque, teclado e controle.
- `src/store/`: estado e salvamento automático, no próprio aparelho.
- `android/`: app Android (Capacitor). `electron/`: janela de PC.

## Dados

Clubes, cidades, ginásios e elencos (nome, número e posição) seguem as páginas de equipes da [LNF](https://lnfoficial.com.br/equipes/) em dezembro de 2026. Força, idade, altura, valores e patrocinadores são criados pelo jogo; escudos são desenhos genéricos em cores aproximadas, sem fotos nem logotipos. Em Escudos, na tela inicial, a pessoa pode carregar as próprias imagens, que ficam só no aparelho dela. O projeto não tem vínculo com a LNF nem com os clubes.

O APK usa uma chave de testes. Para a Play Store é preciso criar uma chave própria e guardá-la fora do repositório.
