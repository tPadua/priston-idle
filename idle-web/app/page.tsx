import {redirect} from 'next/navigation';

// A entrada do jogo é a tela de login/seleção do PadaviumPT; o menu antigo continua em /lab/menu-runtime.
export default function Home() {
  redirect('/playable-v02');
}
