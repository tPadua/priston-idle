# Priston Idle — Marco Zero

`v0.1.0-marco-zero` é a base de colaboração da versão web. O código do jogo, as ferramentas de desenvolvimento e a arte própria estão neste repositório. A tag registra o estado inicial de `main` antes do trabalho em paralelo.

## Rodar no Windows

Use Git, PowerShell e Node.js 24 LTS ou superior. Clone o repositório e dê dois cliques em `abrir-jogo.cmd`. Na primeira vez, indique a pasta dos recursos locais autorizados. O iniciador instala as dependências e abre a tela de login no navegador. Nas próximas vezes, ele reutiliza a configuração e só reinstala dependências quando o arquivo de versões do npm muda. Use Ctrl+C na janela do servidor para encerrar.

Os mapas, modelos, áudios e dados provenientes dos jogos de referência dependem de uma instalação local preparada. Os arquivos do GitHub permitem começar a editar o código. Para jogar, a pasta informada precisa conter `idle-web`, `MOBS` e `CHARACTERS`, com a estrutura da instalação do projeto. Se preferir informar o caminho pelo terminal, rode na raiz do clone:

```powershell
.\abrir-jogo.cmd -Recursos 'D:\PristonIdle\pristontale-1'
```

A tela de login fica em `http://127.0.0.1:3000/playable-v02` por padrão. Se a porta estiver ocupada, rode `.\abrir-jogo.cmd -Porta 3001`. Faça uma conta de teste no próprio jogo. Os dados da conta ficam em `idle-web/.local-data`.

O script cria apontamentos locais para `idle-web/game-data`, os catálogos de `idle-web/generated-assets`, a pasta `idle-web/.pweb-stage-assets`, arquivos JSON consumidos pelo jogo, recursos de `idle-web/public` e os pacotes de personagens e monstros. Se trabalhar com esses recursos, aponte para uma cópia de trabalho separada para evitar editar a instalação original pelo apontamento. O código copiado para o clone é independente.

A instalação de referência também contém ferramentas e laboratórios que usam os caminhos opcionais listados no script. A suíte completa inclui testes que dependem do cliente original, dos pacotes de teste e de serviços locais. Para desenvolvimento da câmera sem esses arquivos, rode `node --test tests/pweb-game-camera.test.mjs` em `idle-web`.

O [estado do Marco Zero](docs/marco-zero.md) registra os pontos que ficaram em aberto para a próxima rodada.

## Trabalhar em paralelo

O repositório é `tPadua/priston-idle`. Quem tem acesso de escrita pode enviar uma branch diretamente. Quem tem acesso de leitura pode usar um fork e abrir um pull request. O dono gerencia o acesso em **Settings → Collaborators**. Para clonar e começar a partir de `main`:

```powershell
git switch main
git pull --ff-only
git switch -c jose/nome-da-tarefa
```

Use `tales/nome-da-tarefa` para o outro conjunto de mudanças. Faça commits pequenos, rode as verificações da sua área, envie a branch com `git push -u origin HEAD` e abra um pull request para `main`. Depois que um PR entrar, atualize a outra branch com `git fetch origin` e `git merge origin/main` antes de abrir ou atualizar seu PR. Confiram o jogo juntos após a integração.
