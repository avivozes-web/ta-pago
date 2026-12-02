import { useState } from 'react'
import { Icon } from './icons'
import { brl, moneyIn, moneyOut } from './lib/fmt'
import { saveProjection } from './lib/amigo'

const KEY = 'tp_plan_mensal'
const QUICK = [100, 200, 300, 500]
/** Planejamento simples: quanto consigo guardar por mês → quanto terei em 3, 6 e 12 meses (sem juros). */
export function Planner({ already = 0 }: { already?: number }) {
  const [raw, setRaw] = useState(() => { try { return localStorage.getItem(KEY) || '' } catch { return '' } })
  const v = moneyIn(raw) || 0
  const set = (s: string) => { setRaw(s); try { localStorage.setItem(KEY, s) } catch { /* */ } }
  const rows = saveProjection(v, already)
  return <div className="card" style={{ padding: 16 }}>
    <div className="row"><div className="ic t-acc"><Icon n="piggy" /></div><div><h3 style={{ fontSize: 15, fontWeight: 700 }}>Planejamento</h3><div className="lbl">quanto você terá guardando todo mês</div></div></div>
    <div style={{ margin: '14px 0 6px', fontSize: 12.5, fontWeight: 600 }}>Quanto você consegue guardar por mês?</div>
    <label className="money"><span className="lbl" style={{ fontSize: 16 }}>R$</span><input inputMode="decimal" placeholder="300" aria-label="quanto consigo guardar por mês" value={raw} onChange={(e) => set(e.target.value)} onBlur={() => v && set(moneyOut(v))} /><span className="lbl">/mês</span></label>
    <div className="row" style={{ gap: 6, margin: '10px 0 14px', flexWrap: 'wrap' }}>{QUICK.map((q) => <button type="button" key={q} className={'op' + (v === q ? ' on' : '')} style={{ flex: 'none', padding: '6px 11px', ...(v === q ? { background: 'var(--ink)', color: '#fff' } : {}) }} onClick={() => set(String(q))}>R$ {q}</button>)}</div>
    <div style={{ display: 'grid', gap: 8 }}>{rows.map((r, i) => { const last = i === rows.length - 1
      return <div key={r.n} className={'prow' + (last ? ' hl' : '')}><span className="tag" style={last ? { background: 'var(--acc)', color: '#fff' } : undefined}>em {r.n} meses</span>
        <div className="bar" style={{ flex: 1, margin: '0 6px', background: last ? '#fff' : undefined }}><i style={{ width: (r.n / 12) * 100 + '%', background: ['var(--mint)', '#26B08C', 'var(--acc)'][i] }} /></div>
        <b className="n" style={{ fontSize: last ? 18 : 16, color: last && v ? 'var(--acc)' : v ? undefined : 'var(--mut)' }}>{brl(r.total, false)}</b></div> })}</div>
    <div className="lbl" style={{ marginTop: 10 }}>{v ? `Conta simples, sem juros: ${brl(v, false)} por mês.${already > 0 ? ` Somando o que já tem guardado (${brl(already, false)}): ${brl(rows[2].withAlready, false)} em 12 meses.` : ''}` : 'Digite um valor que dá para guardar com esforço, ex.: R$ 300.'}</div>
  </div>
}
