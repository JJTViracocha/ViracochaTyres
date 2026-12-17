import { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, Send, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';

type Turn = { question:string; result?:{title:string;detail:string;rows:string[]}; error?:string };
const prompts = [
  ['¿Cuánto vendimos hoy?', 'sales.read'],
  ['¿Cuántas llantas vendimos este mes?', 'sales.read','products.read'],
  ['¿Qué productos tienen poco stock?', 'inventory.read'],
  ['¿Qué productos no se mueven? Sin ventas en 90 días', 'inventory.read','sales.read'],
  ['¿Cómo va el rendimiento de ventas?', 'sales.read'],
  ['¿Qué clientes tienen más compras?', 'sales.read','customers.read'],
  ['¿Qué proveedores registran más compras?', 'purchases.read','suppliers.read'],
  ['Productos más vendidos este mes', 'sales.read'],
  ['¿Cuánto ingresó y cuánto salió de caja hoy?', 'finance.read'],
  ['¿Qué reservas vencen en los próximos 7 días?', 'reservations.read'],
  ['Cotizaciones de este mes', 'quotations.read'],
];

export default function Assistant() {
  const {hasPermission} = useAuth();
  const [turns,setTurns] = useState<Turn[]>([]);
  const [input,setInput] = useState('');
  const pane = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const last = turns[turns.length-1];
  const busy = !!last && !last.error && !last.result;
  useEffect(() => {
    if (pane.current) pane.current.scrollTop = pane.current.scrollHeight;
  },[turns]);
  async function send(text:string) {
    const question = text.trim();
    if (pending.current || question.length<3) return;
    pending.current = true;
    const previous = turns.slice(-9);
    setTurns([...previous,{question}]);
    setInput('');
    try {
      const {data} = await api.post('/assistant/query',{question});
      setTurns([...previous,{question,result:data}]);
    } catch (error) {
      setTurns([...previous,{question,error:error instanceof Error ? error.message : 'No se pudo consultar la información.'}]);
    } finally {
      pending.current = false;
    }
  }
  return <section className="card mx-auto flex h-[calc(100dvh-8rem)] min-h-[26rem] max-w-4xl flex-col overflow-hidden">
    <header className="flex items-center gap-3 border-b p-3 sm:p-5">
      <span className="rounded-xl bg-brand-700 p-2.5 text-white"><Bot aria-hidden /></span>
      <div className="min-w-0 flex-1"><h1 className="font-bold sm:text-xl">Asistente comercial</h1>
        <p className="text-xs text-neutral-500">Consulta local · Solo lectura · Hora de Bolivia</p></div>
      <button className="btn-outline min-h-11" aria-label="Limpiar conversación" disabled={busy || !last} onClick={()=>setTurns([])}>
        <Trash2 size={16}/><span className="hidden sm:inline">Limpiar</span>
      </button>
    </header>
    <div ref={pane} className="flex-1 space-y-5 overflow-auto bg-neutral-50 p-4 sm:p-6" role="log" aria-live="polite">
      {!last && <div className="mx-auto max-w-xl py-2 sm:py-6">
        <MessageCircle className="mb-3 text-brand-700"/>
        <h2 className="text-lg font-semibold">¿Qué quieres revisar?</h2>
        <p className="mb-4 mt-1 text-sm text-neutral-600">Elige una pregunta o escribe la tuya. Para ventas puedes indicar hoy, ayer, este mes, mes anterior o los últimos 30 días.</p>
        <div className="grid gap-2 sm:grid-cols-2">{prompts.filter(([, ...permissions])=>permissions.every(hasPermission)).map(([q])=>
          <button key={q} onClick={()=>send(q)} className="rounded-lg border bg-white p-3 text-left text-sm font-medium text-brand-800 hover:border-brand-700">{q}</button>)}</div>
      </div>}
      {turns.map(({question,result,error},i)=><article key={i} className="space-y-3 break-words text-sm">
        <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-brand-700 px-4 py-3 text-white">{question}</p>
        <div className="w-fit max-w-full rounded-2xl rounded-tl-sm border bg-white p-4">
          {error ? <p role="alert" className="text-red-700">{error}</p> : result ? <>
            <h2 className="text-base font-bold">{result.title}</h2>
            <p className="mt-1 text-xs text-neutral-600">{result.detail}</p>
            <ul className="mt-3 divide-y">{result.rows.map((r,j)=><li key={j} className="py-2 tabular-nums">{r}</li>)}</ul>
            {!result.rows.length && <p>Sin filas para mostrar.</p>}
          </> : 'Consultando registros…'}
        </div>
      </article>)}
    </div>
    <form className="border-t p-3" onSubmit={e=>{e.preventDefault();void send(input);}}>
      <div className="flex gap-2"><input className="input min-w-0 flex-1" required minLength={3} maxLength={240} value={input}
        onChange={e=>setInput(e.target.value)} placeholder="Pregunta por ventas o inventario" aria-label="Pregunta"/>
        <button className="btn-primary min-h-11" disabled={busy || input.trim().length<3} aria-label="Enviar pregunta"><Send size={17}/></button></div>
      <p className="mt-2 text-xs text-neutral-500">Se conservan hasta diez consultas en esta pantalla. Al salir se borran.</p>
    </form>
  </section>;
}
