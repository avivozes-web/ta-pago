import { useState } from 'react'
import { Icon } from './icons'
import { brl, moneyIn, moneyOut } from './lib/fmt'
import { saveProjection } from './lib/amigo'

const KEY = 'tp_plan_mensal'
/** Planejamento simples: quanto consigo guardar por mês → quanto terei em 3, 6 e 12 meses (sem juros). */
export function Planner({ already = 0 }: { already?: number }) {
  const [raw, setRaw] = useState(() => { try { return localStorage.getItem(KEY) || '' } catch { return '' } })
  const v = moneyIn(raw) || 0
  const set = (s: string) => { setRaw(s); try { localStorage.setItem(KEY, s) } catch { /* */ } }
  const rows = saveProjection(v, already)
  return <div className="card" style={{ padding: '12px 14px' }}>
    <div className="ch"><span style={{ color: 'var(--acc)', marginRight: 6, display: 'grid' }}><Icon n="piggy" s={16} /></span><h3>Planejamento</h3></div>
    <label className="fl" style={{ marginBottom: 8 }}><span>Quanto você consegue guardar por mês?</span>
      <input className="fi" inputMode="decimal" placeholder="ex.: 300" aria-label="quanto consigo guardar por mês" value={raw} onChange={(e) => set(e.target.value)} onBlur={() => v && set(moneyOut(v))} /></label>
    <div className="g3">{rows.map((r) => <div key={r.n} className="stat" style={{ textAlign: 'center', padding: '10px 6px' }}>
      <div className="lbl">em {r.n} meses</div>
      <div className="v" style={{ fontSize: 15, color: v ? 'var(--acc)' : 'var(--mut)' }}>{brl(r.total, false)}</div>
      {already > 0 && v > 0 && <div className="lbl n" style={{ fontSize: 10 }}>com o já guardado: {brl(r.withAlready, false)}</div>}
    </div>)}</div>
    <div className="lbl" style={{ marginTop: 8 }}>{v ? `Guardando ${brl(v, false)} por mês, sem juros.` : 'Digite um valor que dá para guardar com esforço, ex.: R$ 300.'}</div>
  </div>
}
