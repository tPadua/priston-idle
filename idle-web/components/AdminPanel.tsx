'use client';

import {useEffect, useState, type FormEvent} from 'react';
import type {Account} from './PlayableV02Gate';
import styles from './AdminPanel.module.css';
import {itemNamePtBr} from '../lib/ui/localization-pt-br';

// Painel admin do mundo local: ouro, nível, pontos, itens e comandos em qualquer personagem.
// O servidor confere a senha e o papel admin em cada pedido; a tela só envia e mostra o resultado.

type AdminCharacter = {id: string; name: string; level: number; classId: string; gold: number};
type AdminAccount = {username: string; characters: AdminCharacter[]};
type Log = {id: number; ok: boolean; text: string};

const QUICK = [
  {label: '+10.000 ouro', command: (_c: AdminCharacter) => '/addgold 10000'},
  {label: '+1.000.000 ouro', command: (_c: AdminCharacter) => '/addgold 1000000'},
  {label: '+10 pontos', command: (_c: AdminCharacter) => '/points 10'},
  {label: 'Próximo nível', command: (c: AdminCharacter) => `/level ${Math.min(120, c.level + 1)}`},
  {label: 'Nível 40', command: (_c: AdminCharacter) => '/level 40'},
  {label: 'Apagar missão', command: (_c: AdminCharacter) => '/quest reset'},
];

export function AdminPanel({username, password, selfCharacterId, onSelfAccount, onClose}: {
  username: string;
  password: string;
  selfCharacterId: string | null;
  onSelfAccount: (account: Account) => void;
  onClose: () => void;
}) {
  const [accounts, setAccounts] = useState<AdminAccount[]>([]);
  const [targetUser, setTargetUser] = useState(username);
  const [targetChar, setTargetChar] = useState<string | null>(selfCharacterId);
  const [command, setCommand] = useState('');
  const [logs, setLogs] = useState<Log[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tab,setTab]=useState<'character'|'items'>('character');
  const [items,setItems]=useState<{code:string;name:string;category:string}[]>([]);
  const [query,setQuery]=useState('');
  const [itemCode,setItemCode]=useState('PL101');
  const [quantity,setQuantity]=useState(1);

  async function post(body: Record<string, unknown>) {
    const response = await fetch('/api/local-account', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({username, password, ...body})});
    return response.json() as Promise<Record<string, unknown> & {ok: boolean; error?: string}>;
  }

  async function refresh() {
    const result = await post({action: 'adminList'});
    if (!result.ok) return setError(result.error ?? 'Não foi possível listar contas.');
    setError('');
    setAccounts((result.accounts as AdminAccount[]) ?? []);
  }

  useEffect(() => {void refresh().catch(()=>setError('Sem resposta do servidor.'));void post({action:'adminItems'}).then(result=>{if(result.ok)setItems(result.items as typeof items);else setError(result.error??'Acesso recusado.');}).catch(()=>setError('Não foi possível carregar os itens.')); }, []);

  const account = accounts.find(entry => entry.username === targetUser) ?? null;
  const character = account?.characters.find(entry => entry.id === targetChar) ?? account?.characters[0] ?? null;

  function push(ok: boolean, text: string) {
    setLogs(current => [{id: Date.now() + Math.random(), ok, text}, ...current].slice(0, 30));
  }

  async function run(text: string) {
    if (!character || !account) return push(false, 'Escolha um personagem alvo.');
    setBusy(true);
    try {
      const result = await post({action: 'adminCommand', command: text, target: {username: account.username, characterId: character.id}});
      if (!result.ok) return push(false, `${text} → ${result.error ?? 'erro'}`);
      push(true, `${text} → ${result.message as string}`);
      if (account.username === username && result.account) onSelfAccount(result.account as Account);
      await refresh();
    } catch {
      push(false, `${text} → sem resposta do servidor local.`);
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const text = command.trim();
    if (!text) return;
    setCommand('');
    void run(text);
  }

  return <section className={styles.panel} aria-label="Painel admin">
    <header className={styles.header}>
      <h2>Admin</h2>
      <button type="button" onClick={onClose} aria-label="Fechar painel admin">Fechar</button>
    </header>

    {error && <p className={styles.error} role="alert">{error}</p>}

    <div className={styles.targets}>
      <label>Conta
        <select value={targetUser} onChange={event => { setTargetUser(event.target.value); setTargetChar(null); }}>
          {accounts.map(entry => <option key={entry.username} value={entry.username}>{entry.username}</option>)}
        </select>
      </label>
      <label>Personagem
        <select value={character?.id ?? ''} onChange={event => setTargetChar(event.target.value)}>
          {(account?.characters ?? []).map(entry => <option key={entry.id} value={entry.id}>{entry.name} · Lv {entry.level} · {entry.gold.toLocaleString('pt-BR')} ouro</option>)}
        </select>
      </label>
    </div>

    {character && <p className={styles.current}>{character.name} · {character.classId} · Lv {character.level} · {character.gold.toLocaleString('pt-BR')} ouro</p>}
    <div role="tablist" aria-label="Administração" className={styles.quick}>
      <button role="tab" aria-selected={tab==='character'} onClick={()=>setTab('character')}>Personagem</button>
      <button role="tab" aria-selected={tab==='items'} onClick={()=>setTab('items')}>Itens</button>
    </div>
    {tab==='character'&&<div role="tabpanel" aria-label="Personagem" className={styles.quick}>
      {QUICK.map(item => <button key={item.label} type="button" disabled={busy || !character} onClick={() => character && void run(item.command(character))}>{item.label}</button>)}
    </div>}
    {tab==='items'&&<div role="tabpanel" aria-label="Itens" className={styles.targets}>
      <label>Buscar item<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome ou código"/></label>
      <label>Item<select value={itemCode} onChange={e=>setItemCode(e.target.value)}>{items.filter(item=>`${itemNamePtBr(item.code,item.name)} ${item.code}`.toLowerCase().includes(query.toLowerCase())||item.code===itemCode).map(item=><option key={item.code} value={item.code}>{item.code} · {itemNamePtBr(item.code,item.name)}</option>)}</select></label>
      <label>Quantidade<input type="number" min="1" max="9999" value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></label>
      <button disabled={busy||!character||!Number.isInteger(quantity)||quantity<1||quantity>9999} onClick={()=>void run(`/give ${itemCode} ${quantity}`)}>Entregar item</button>
    </div>}

    <form className={styles.form} onSubmit={submit}>
      <input value={command} onChange={event => setCommand(event.target.value)} placeholder="/give WA101 1 · /gold 5000 · /help" aria-label="Comando admin" disabled={busy || !character}/>
      <button type="submit" disabled={busy || !character || !command.trim()}>Enviar</button>
    </form>

    <ul className={styles.log} aria-live="polite">
      {logs.length === 0 && <li className={styles.muted}>Os resultados aparecem aqui. Digite /help para ver os comandos.</li>}
      {logs.map(entry => <li key={entry.id} className={entry.ok ? styles.ok : styles.fail}>{entry.text}</li>)}
    </ul>
  </section>;
}
