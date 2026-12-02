import { useState } from 'react'
import { useData } from '../data'
import { Icon } from '../icons'
import { Header, CycleBanner, Seg, CASA, More, editDel, Add, Check, useForm, Bar } from '../ui'
import { brl } from '../lib/fmt'
import { cycleName } from '../lib/cycle'

/** Marcações da lista ficam até ela mesma desmarcar — não dependem do ciclo. */
const LIST_KEY = 'lista'

export default function Compras() {
  const { db, key, naming, ins, upd, del, toast } = useData()
  const [form, setForm] = useForm()
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [q, setQ] = useState(''); const [fresh, setFresh] = useState<string | null>(null)
  const qn = q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const match = (i: any) => !qn || String(i.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(qn)
  const secs = db!.shopSections; const items = db!.shopItems
  const checks = db!.shopChecks.filter((c: any) => c.cycle_key === LIST_KEY || c.cycle_key === key)
  const chk: Record<string, any> = {}
  for (const c of checks) { if (c.cycle_key === LIST_KEY || !chk[c.item_id]) chk[c.item_id] = c }
  const done = items.filter((i: any) => chk[i.id])
  const pctDone = items.length ? Math.round((done.length / items.length) * 100) : 0
  const spent = done.reduce((s: number, i: any) => s + (Number(i.price) || 0), 0)
  const allChecksOf = (itemId: string) => db!.shopChecks.filter((c: any) => c.item_id === itemId)
  const toggle = async (i: any) => {
    if (chk[i.id]) { for (const c of allChecksOf(i.id)) await del('shopChecks', c.id) }
    else await ins('shopChecks', { item_id: i.id, cycle_key: LIST_KEY })
  }
  const uncheckItems = async (list: any[]) => {
    for (const i of list) for (const c of allChecksOf(i.id)) await del('shopChecks', c.id)
  }
  const itemForm = (it?: any, secId?: string) => setForm({ title: it ? 'Editar item' : 'Novo item', initial: it ? { ...it, price: it.price == null ? '' : Number(it.price) } : { section_id: secId || secs[0]?.id, promo: false }, fields: [
    { k: 'name', label: 'Item', type: 'text', required: true },
    { k: 'qty', label: 'Quantidade', type: 'text', placeholder: 'ex.: 2 kg, 1 cx' },
    { k: 'price', label: 'Preço (opcional)', type: 'money' },
    { k: 'promo', label: 'Promoção', type: 'toggle', hint: 'Estava em promoção' },
    { k: 'section_id', label: 'Seção', type: 'select', required: true, options: secs.map((s: any) => ({ v: s.id, l: s.name })) },
    { k: 'note', label: 'Observação', type: 'text', placeholder: 'ex.: feira, BH Atacado' }],
    onSave: async (v) => { const row = { name: v.name, qty: v.qty || '', price: v.price, promo: !!v.promo, section_id: v.section_id, note: v.note || '' }; return it ? upd('shopItems', it.id, row) : !!(await ins('shopItems', { ...row, sort: items.length + 1 })) },
    onDelete: it ? () => del('shopItems', it.id) : undefined })
  const secForm = (s?: any) => setForm({ title: s ? 'Renomear seção' : 'Nova seção', initial: s || {}, fields: [{ k: 'name', label: 'Nome', type: 'text', required: true }], onSave: async (v) => (s ? upd('shopSections', s.id, { name: v.name }) : !!(await ins('shopSections', { name: v.name, sort: secs.length + 1 }))) })
  const quickAdd = async (s: any) => { const name = (draft[s.id] || '').trim(); if (!name) return; const r = await ins('shopItems', { name, section_id: s.id, sort: items.length + 1 }); if (r) { setDraft({ ...draft, [s.id]: '' }); setFresh(r.id); setTimeout(() => setFresh(null), 4000); toast('Adicionado em ordem alfabética') } }
  return <>
    <Header /><div className="ttl">Casa</div><Seg items={CASA} /><CycleBanner />
    <div className="wrap">
      <div className="card hero" style={{ padding: 16 }}><div className="row"><div><div className="cap" style={{ color: 'rgba(255,255,255,.6)' }}>Lista de {cycleName(key, naming).toLowerCase()}</div><div className="n" style={{ fontSize: 24, fontWeight: 750 }}>{done.length} de {items.length} itens</div><div className="n" style={{ fontSize: 12, opacity: 0.75, marginTop: 4 }}>gasto marcado {brl(spent)}</div></div>
        <div className="sp" style={{ width: 58, height: 58, borderRadius: '50%', background: `conic-gradient(#3FD1A9 0 ${pctDone}%, rgba(255,255,255,.14) 0)`, display: 'grid', placeItems: 'center', flex: 'none' }}><div className="n" style={{ width: 44, height: 44, borderRadius: '50%', background: '#16181D', display: 'grid', placeItems: 'center', fontSize: 12, fontWeight: 700 }}>{pctDone}%</div></div></div>
        <div className="row" style={{ gap: 6, marginTop: 10 }}><div style={{ flex: 1, fontSize: 11.5, opacity: 0.7 }}>Você marca e desmarca quando quiser. Nada se desmarca sozinho.</div>{done.length > 0 && <button type="button" className="tag" style={{ background: 'rgba(255,255,255,.14)', color: '#fff' }} onClick={async () => { if (confirm('Desmarcar tudo?')) await uncheckItems(items) }}>Desmarcar tudo</button>}</div></div>
      <label className="row card" style={{ padding: '0 14px', height: 46, borderRadius: 14, gap: 8 }}><span style={{ color: 'var(--mut)', display: 'grid' }}><Icon n="search" s={16} /></span><input aria-label="buscar item" placeholder="Buscar item…" value={q} onChange={(e) => setQ(e.target.value)} style={{ border: 0, outline: 0, background: 'transparent', flex: 1, fontSize: 13.5 }} />{q && <button type="button" aria-label="limpar busca" onClick={() => setQ('')}><Icon n="x" s={14} /></button>}</label>
      {secs.map((s: any, idx: number) => { const list = items.filter((i: any) => i.section_id === s.id && match(i)).sort((a: any, b: any) => String(a.name).localeCompare(String(b.name), 'pt-BR', { sensitivity: 'base' })); const n = list.filter((i: any) => chk[i.id]).length; const op = qn ? true : open[s.id] ?? idx < 3; if (qn && !list.length) return null
        return <div key={s.id} className="card" style={{ padding: '12px 14px 10px' }}>
          <div className="ch tap" style={{ marginBottom: op ? 2 : 0 }} onClick={() => setOpen({ ...open, [s.id]: !op })}><span className="tile t-acc" style={{ width: 28, height: 28, marginRight: 8 }}><Icon n="cart" s={14} /></span><h3>{s.name}</h3><span className="sp tag n">{n}/{list.length}</span><span className="pill acc" style={{ padding: '2px 7px', fontSize: 10, marginLeft: 4 }}>A→Z</span><span style={{ color: 'var(--mut2)', marginLeft: 4, transform: op ? 'rotate(180deg)' : undefined, display: 'grid' }}><Icon n="down" s={16} /></span><More items={[...editDel(() => secForm(s), async () => { if (confirm(`Apagar a seção "${s.name}" e os ${list.length} itens dela?`)) await del('shopSections', s.id) }), ...(n ? [{ label: 'Desmarcar só esta seção', icon: 'x', onClick: () => uncheckItems(list) }] : [])]} /></div>
          {op && <>{list.map((i: any) => <div key={i.id} className={'li tap' + (chk[i.id] ? ' done' : '') + (fresh === i.id ? ' newrow' : '')} style={{ minHeight: 40, padding: '7px 0' }} onClick={() => itemForm(i)}>
            <Check on={!!chk[i.id]} onClick={() => toggle(i)} />
            <div style={{ minWidth: 0, flex: 1 }}><div className="t">{i.name}{fresh === i.id && <span className="pill acc" style={{ padding: '1px 7px', fontSize: 10, marginLeft: 6 }}>novo · no lugar certo</span>}</div>{(i.qty || i.note || i.promo) && <div className="row" style={{ gap: 5, marginTop: 3, flexWrap: 'wrap' }}>{i.qty && <span className="tag n">{i.qty}</span>}{i.note && <span className="lbl">{i.note}</span>}{i.promo && <span className="tag acc"><Icon n="tag" /> promoção</span>}</div>}</div>
            <div className="v" style={{ fontSize: 12.5 }}>{i.price != null ? brl(Number(i.price)) : <span className="lbl" style={{ fontWeight: 400 }}>+ preço</span>}</div>
            <More items={editDel(() => itemForm(i), async () => { if (confirm(`Apagar "${i.name}"?`)) await del('shopItems', i.id) })} />
          </div>)}
            <form className="row" style={{ gap: 6, marginTop: 8 }} onSubmit={(e) => { e.preventDefault(); quickAdd(s) }}><input className="inp" style={{ flex: 1, padding: '7px 10px', fontSize: 12.5, background: 'var(--bg)', color: 'var(--ink)', outline: 0 }} placeholder="Adicionar item…" value={draft[s.id] || ''} onChange={(e) => setDraft({ ...draft, [s.id]: e.target.value })} /><button className="ib" aria-label="adicionar" style={{ width: 32, height: 32, background: 'var(--ink)', color: '#fff', border: 0 }}><Icon n="plus" /></button></form></>}
        </div> })}
      <div className="card" style={{ padding: '2px 14px' }}><Add label="Nova seção" onClick={() => secForm()} /><div style={{ height: 8 }} /></div>
    </div>
    {form}
  </>
}
