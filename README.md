# Priston Idle — Marco Zero

`v0.1.0-marco-zero` é a base de colaboração da versão web. O código do jogo, as ferramentas de desenvolvimento e a arte própria estão neste repositório. A tag registra o estado inicial de `main` antes do trabalho em paralelo.

## Rodar no Windows

Use Git, PowerShell e Node.js 24 LTS ou superior. Para rodar a versão atual, você precisa de uma cópia local já preparada dos dados e recursos que tem autorização para usar. O repositório por si só permite editar o código. A compilação e a execução precisam dos arquivos locais indicados abaixo.

Na raiz do clone, informe o caminho da instalação local que contém `idle-web`, `MOBS` e `CHARACTERS`:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\configurar-recursos-locais.ps1 -Origem 'D:\PristonIdle\pristontale-1'
cd idle-web
npm ci
$env:PRISTON_RUNTIME_V2_PLAYER = '1'
npm run dev -- --webpack -H 127.0.0.1
```

Abra `http://127.0.0.1:3000`. Faça uma conta de teste no próprio jogo. Os dados da conta ficam em `idle-web/.local-data`.

O script cria apontamentos locais para `idle-web/game-data`, os catálogos de `idle-web/generated-assets`, a pasta `idle-web/.pweb-stage-assets`, arquivos JSON consumidos pelo jogo, recursos de `idle-web/public` e os pacotes de personagens e monstros. Se trabalhar com esses recursos, aponte para uma cópia de trabalho separada para evitar editar a instalação original pelo apontamento. O código copiado para o clone é independente.

A instalação de referência também contém ferramentas e laboratórios que usam os caminhos opcionais listados no script. A suíte completa inclui testes que dependem do cliente original, dos pacotes de teste e de serviços locais. Para desenvolvimento da câmera sem esses arquivos, rode `node --test tests/pweb-game-camera.test.mjs` em `idle-web`.

O [estado do Marco Zero](docs/marco-zero.md) registra os pontos que ficaram em aberto para a próxima rodada.

## Trabalhar em paralelo

Crie um repositório privado e vazio chamado `priston-idle` no GitHub. Depois do primeiro push, convide o José em **Settings → Collaborators**. Cada pessoa clona o mesmo repositório e cria a sua branch a partir de `main`:

```powershell
git switch main
git pull --ff-only
git switch -c jose/nome-da-tarefa
```

Use `tales/nome-da-tarefa` para o outro conjunto de mudanças. Faça commits pequenos, rode as verificações da sua área, envie a branch com `git push -u origin HEAD` e abra um pull request para `main`. Depois que um PR entrar, atualize a outra branch com `git fetch origin` e `git merge origin/main` antes de abrir ou atualizar seu PR. Confiram o jogo juntos após a integração.
