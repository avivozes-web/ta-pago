import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../data'
import { Icon } from '../icons'
import { Note, Sheet } from '../ui'
import { brl, moneyIn, moneyOut } from '../lib/fmt'
import { analyzeBuy, verdictText, pathsToFit, targetKeyFromMonths, type BuyInput } from '../lib/plan'
import { keyParts } from '../lib/cycle'
import type { IconName } from '../icons'

const KINDS = ['Celular', 'Viagem', 'Vestuário', 'Eletrônico', 'Beleza', 'Casa', 'Educação', 'Outra coisa']
const KI: Record<string, [IconName, string]> = { Celular: ['phone', 't-blue'], Viagem: ['globe', 't-acc'], 'Vestuário': ['shirt', 't-lil'], 'Eletrônico': ['bolt', 't-warn'], Beleza: ['sparkle', 't-neg'], Casa: ['house', 't-gold'], 'Educação': ['list', 't-blue'], 'Outra coisa': ['tag', 't-acc'] }
const MI: Record<string, [IconName, string, string]> = { preciso: ['check', 't-acc', 'faz falta no dia a dia'], quero: ['heart', 't-neg', 'pensei bem e quero'], impulso: ['bolt', 't-warn', 'vi agora e deu vontade'] }
const PI: Record<string, [IconName, string]> = { vista: ['wallet', 't-acc'], parcelado: ['card', 't-blue'], melhor: ['sparkle', 't-gold'] }
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
function QGrid({ value, on, items }: { value: string; on: (v: string) => void; items: { v: string; l: string; d?: string; i: IconName; c: string }[] }) {
  return <div className="qgrid">{items.map((x) => <button type="button" key={x.v} className={'qopt' + (value === x.v ? ' on' : '')} onClick={() => on(x.v)}><span className={'tile ' + x.c}><Icon n={x.i} /></span><span>{x.l}{x.d && <span className="lbl" style={{ display: 'block', fontWeight: 400, marginTop: 2 }}>{x.d}</span>}</span></button>)}</div>
}
const PRICES = [100, 200, 500, 1000, 2000, 3000, 5000]
const NS = [2, 3, 4, 5, 6, 10, 12]
const MOTIVE: { v: string; l: string }[] = [{ v: 'preciso', l: 'Preciso mesmo' }, { v: 'quero', l: 'Quero muito' }, { v: 'impulso', l: 'Impulso' }]
const PAY: { v: BuyInput['pay']; l: string; d: string }[] = [
  { v: 'vista', l: 'À vista', d: 'sai tudo neste mês' },
  { v: 'parcelado', l: 'Parcelado', d: 'divide em vezes' },
  { v: 'melhor', l: 'O app decide', d: 'escolhe o que pesa menos' },
]

function Ops({ value, on, items }: { value: string; on: (v: string) => void; items: { v: string; l: string; d?: string }[] }) {
  return <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{items.map((x) => <button type="button" key={x.v} className={'op' + (value === x.v ? ' on' : '')} style={{ padding: '8px 12px' }} onClick={() => on(x.v)}>{x.l}{x.d && value === x.v ? <span className="lbl" style={{ display: 'block', fontWeight: 400 }}>{x.d}</span> : null}</button>)}</div>
}

export default function PossoComprar() {
  const nav = useNavigate()
  const { db, today, ins, updHH, toast } = useData()
  const [step, setStep] = useState(0)
  const [kind, setKind] = useState('Celular')
  const [other, setOther] = useState('')
  const [amountStr, setAmountStr] = useState('')
  const [pay, setPay] = useState<BuyInput['pay']>('vista')
  const [n, setN] = useState(6)
  const [interest, setInterest] = useState<BuyInput['interest']>('nao')
  const [pmtStr, setPmtStr] = useState('')
  const [motive, setMotive] = useState('quero')
  const [how, setHow] = useState(false)
  const [done, setDone] = useState<null | 'meta' | 'amanha' | 'desisti'>(null)
  const [showPaths, setShowPaths] = useState(false)

  const name = kind === 'Outra coisa' ? (other.trim() || 'Compra') : kind
  const amount = moneyIn(amountStr) || 0
  const knownPmt = moneyIn(pmtStr) || undefined
  const input: BuyInput = { name, amount, pay, n: pay === 'vista' ? 1 : n, interest, knownPmt, motive }

  const a = useMemo(() => (amount > 0 ? analyzeBuy(db, today, input) : null), [db, today, name, amount, pay, n, interest, knownPmt, motive])
  const paths = a ? pathsToFit(db, today, a) : null
  const steps = pay === 'vista' ? ['o', 'preco', 'pago', 'motivo', 'ver'] : ['o', 'preco', 'pago', 'parcela', 'motivo', 'ver']

  function next() {
    if (step === 0 && kind === 'Outra coisa' && !other.trim()) return toast('Diga o que é')
    if (steps[step] === 'preco' && !(amount > 0)) return toast('Coloque o preço')
    if (steps[step] === 'parcela' && interest === 'sim' && !(knownPmt! > 0)) return toast('Qual é o valor da parcela?')
    setStep((s) => Math.min(s + 1, steps.length - 1))
  }
  function back() { if (step === 0 || done) nav('/dinheiro/investir'); else setStep((s) => s - 1) }

  async function patchInbox(item: any) {
    const cur = Array.isArray(db!.hh.buy_inbox) ? db!.hh.buy_inbox : []
    return updHH({ buy_inbox: [...cur, item] })
  }
  async function criarMeta(per: number, months: number, targetKey: string) {
    if (!a) return
    const target = a.hit.total || amount
    const ok = await ins('investGoals', { name, target, place: 'criado pelo Posso comprar?', start_amount: 0, deadline: targetKey, monthly_amount: per, sort: db!.investGoals.length + 1 })
    if (ok) { toast('Meta criada em Planejamento'); setDone('meta') }
  }
  async function amanha() {
    if (await patchInbox({ kind: 'amanha', name, amount, pay: a?.hit.pay, n: a?.hit.n, created: today })) { toast('Lembro você amanhã'); setDone('amanha') }
  }
  async function desisti() {
    if (await patchInbox({ kind: 'desisti', name, amount, created: today })) { toast('Anotado: dinheiro que você não gastou'); setDone('desisti') }
  }

  const s = steps[step]
  const months = a ? [0, 1, 2, 3].map((i) => { const k = keyParts(targetKeyFromMonths(a.key, i + 1)); const hitNow = a.hit.pay === 'parcelado' ? i < a.hit.n : i === 0; const cost = a.hit.pay === 'parcelado' ? a.hit.inst : (a.hit.total || amount)
    return { l: MES[(k.m - 1 + 12) % 12], base: a.surplus, left: Math.max(0, a.surplus - (hitNow ? cost : 0)), hit: hitNow } }) : []
  const inbox = Array.isArray(db!.hh.buy_inbox) ? db!.hh.buy_inbox : []
  const gave = inbox.filter((x: any) => x?.kind === 'desisti'); const hist = { n: gave.length, total: gave.reduce((s2: number, x: any) => s2 + (Number(x.amount) || 0), 0) }
  const title = 'Posso comprar?'
  return <>
    <div className="hdr">
      <button type="button" className="ib" aria-label="voltar" onClick={back}><Icon n="left" /></button>
      <div style={{ fontWeight: 650, fontSize: 14 }}>{title}</div>
      <button type="button" className="ib" aria-label="fechar" style={{ marginLeft: 'auto' }} onClick={() => nav('/dinheiro/investir')}><Icon n="x" /></button>
    </div>
    <div className="wrap">
      <div className="row" style={{ gap: 4, margin: '4px 0 14px' }}>{steps.map((_, i) => <i key={i} style={{ flex: 1, height: 5, borderRadius: 99, background: i <= step ? 'var(--acc)' : '#E4E2DC' }} />)}</div>

      {s === 'o' && <>
        <div className="big" style={{ fontWeight: 750, fontSize: 24, letterSpacing: -0.6, marginBottom: 4 }}>O que você quer comprar?</div>
        <div className="lbl" style={{ marginBottom: 14 }}>Escolha o tipo. Dá para escrever se não estiver na lista.</div>
        <QGrid value={kind} on={setKind} items={KINDS.map((k) => ({ v: k, l: k, i: KI[k][0], c: KI[k][1] }))} />
        {kind === 'Outra coisa' && <input className="fi" style={{ marginTop: 10 }} placeholder="O que é?" value={other} onChange={(e) => setOther(e.target.value)} />}
      </>}

      {s === 'preco' && <>
        <div className="big" style={{ fontWeight: 750, fontSize: 24, letterSpacing: -0.6, marginBottom: 4 }}>Quanto custa?</div>
        <div className="lbl" style={{ marginBottom: 14 }}>{name} · o preço total, sem dividir</div>
        <label className="money" style={{ marginBottom: 12 }}><span className="lbl" style={{ fontSize: 16 }}>R$</span><input inputMode="decimal" placeholder="0,00" aria-label="preço" value={amountStr} onChange={(e) => setAmountStr(e.target.value)} /></label>
        <div className="lbl" style={{ marginBottom: 6 }}>ou toque num valor</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>{PRICES.map((v) => <button type="button" key={v} className={'op' + (amount === v ? ' on' : '')} onClick={() => setAmountStr(moneyOut(v))}>{brl(v, false)}</button>)}</div>
        {a && <div className="card" style={{ marginTop: 14, padding: '12px 14px', background: 'var(--bg)', boxShadow: 'none' }}><div className="lbl">Para você ter uma ideia</div><div className="n" style={{ fontSize: 13, marginTop: 4 }}>Neste ciclo já está comprometido <b>{Math.round(a.pctNow)}%</b> da sua renda. A regra é até {a.rule}%.</div></div>}
      </>}

      {s === 'pago' && <>
        <div className="big" style={{ fontWeight: 750, fontSize: 24, letterSpacing: -0.6, marginBottom: 4 }}>Como pensa pagar?</div>
        <div className="lbl" style={{ marginBottom: 14 }}>{name} · {brl(amount)}</div>
        <QGrid value={pay} on={(v) => setPay(v as BuyInput['pay'])} items={PAY.map((x) => ({ ...x, v: x.v as string, i: PI[x.v][0], c: PI[x.v][1] }))} />
      </>}

      {s === 'parcela' && <>
        <div className="big" style={{ fontWeight: 750, fontSize: 24, letterSpacing: -0.6, marginBottom: 4 }}>Em quantas vezes?</div>
        <div className="lbl" style={{ marginBottom: 14 }}>{name} · {brl(amount)}</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>{NS.map((v) => <button type="button" key={v} className={'op' + (n === v ? ' on' : '')} style={{ minWidth: 54, padding: '10px 12px' }} onClick={() => setN(v)}>{v}x<span className="lbl n" style={{ display: 'block', fontWeight: 400 }}>{brl(amount / v, false)}</span></button>)}</div>
        <div className="lbl" style={{ marginBottom: 6 }}>Tem juros?</div>
        <Ops value={interest} on={(v) => setInterest(v as BuyInput['interest'])} items={[{ v: 'nao', l: 'Não' }, { v: 'sim', l: 'Sim' }, { v: 'nao_sei', l: 'Não sei' }]} />
        {interest === 'sim' && <div style={{ marginTop: 10 }}><div className="lbl">Valor da parcela</div><input className="fi" inputMode="decimal" placeholder="0,00" value={pmtStr} onChange={(e) => setPmtStr(e.target.value)} /></div>}
        {interest === 'nao_sei' && <div className="lbl" style={{ marginTop: 10 }}>O app conta {Number(db!.hh.buy_interest_pct ?? 3)}% ao mês (você pode mudar em Ajustes) e mostra o total e o que é só de juros.</div>}
      </>}

      {s === 'motivo' && <>
        <div className="big" style={{ fontWeight: 750, fontSize: 24, letterSpacing: -0.6, marginBottom: 4 }}>Por que você quer?</div>
        <div className="lbl" style={{ marginBottom: 14 }}>Sem certo ou errado. Isso só muda o jeito de eu te responder.</div>
        <div style={{ display: 'grid', gap: 10 }}>{MOTIVE.map((x) => <button type="button" key={x.v} className={'qopt' + (motive === x.v ? ' on' : '')} style={{ flexDirection: 'row', alignItems: 'center' }} onClick={() => setMotive(x.v)}><span className={'tile ' + MI[x.v][1]}><Icon n={MI[x.v][0]} /></span><span>{x.l}<span className="lbl" style={{ display: 'block', fontWeight: 400 }}>{MI[x.v][2]}</span></span></button>)}</div>
      </>}

      {s === 'ver' && a && !done && !showPaths && <>
        <div className="card" style={{ padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 10 }}><span className={'tile ' + (KI[kind]?.[1] || 't-acc')}><Icon n={KI[kind]?.[0] || 'tag'} /></span><div style={{ flex: 1 }}><div className="t" style={{ fontWeight: 700 }}>{name}</div><div className="d">{a.hit.pay === 'parcelado' ? `${a.hit.n}x de ${brl(a.hit.inst)}` : 'à vista'}{a.hit.juros > 0 ? ` · juros ${brl(a.hit.juros)}` : ''}</div></div><b className="n" style={{ fontSize: 16 }}>{brl(amount, false)}</b></div>
        <div className={'card hero ' + (a.ok ? 'ok' : 'bad')} style={{ padding: 18 }}>
          <span className="pill" style={{ background: 'rgba(255,255,255,.16)', color: '#fff' }}><Icon n={a.ok ? 'check' : 'alert'} />{a.ok ? 'Cabe no seu mês' : 'Não cabe agora'}</span>
          <div style={{ fontWeight: 750, fontSize: 22, letterSpacing: -0.5, margin: '10px 0 14px', lineHeight: 1.2 }}>{verdictText(a, motive)}</div>
          <div className="row n" style={{ fontSize: 11.5, opacity: 0.8, marginBottom: 6 }}><span>Comprometido da renda</span><b className="sp" style={{ fontSize: 13, opacity: 1 }}>{Math.round(a.pctNow)}% → {Math.round(a.pctAfter)}%</b></div>
          <div style={{ position: 'relative', height: 10, background: 'rgba(255,255,255,.16)', borderRadius: 99 }}>
            <i className="grow" style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, width: Math.min(100, a.pctAfter) + '%', background: a.pctAfter > a.rule ? '#FF9B8A' : '#3FD1A9' }} />
            <i style={{ position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 99, width: Math.min(100, a.pctNow) + '%', background: '#fff', opacity: 0.55 }} />
            <b style={{ position: 'absolute', left: `calc(${a.rule}% - 1px)`, top: -4, width: 2, height: 18, background: '#fff', borderRadius: 2 }} />
          </div>
          <div className="row n" style={{ fontSize: 10.5, opacity: 0.65, marginTop: 6 }}><span>hoje {Math.round(a.pctNow)}%</span><span className="sp">regra: até {a.rule}%</span></div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 10 }}>{[
          ['Parcela', a.hit.pay === 'parcelado' ? brl(a.hit.inst, false) : 'à vista', a.hit.pay === 'parcelado' ? `${a.hit.n}x` : brl(a.hit.total || amount, false), 't-blue', 'card'],
          ['Sobra no mês', brl(Math.max(0, a.surplus - (a.hit.pay === 'parcelado' ? a.hit.inst : (a.hit.total || amount))), false), `antes ${brl(a.surplus, false)}`, 't-acc', 'piggy'],
          ['Mais apertado', months.length ? brl(Math.min(...months.map((m) => m.left)), false) : '-', months.length ? months.reduce((x, y) => (y.left < x.left ? y : x)).l : '', 't-warn', 'flame'],
        ].map(([l, v, d, c, i]) => <div key={l} className="card" style={{ padding: 10, margin: 0 }}><span className={'tile ' + c} style={{ width: 28, height: 28, marginBottom: 6 }}><Icon n={i as IconName} s={14} /></span><div className="lbl" style={{ fontSize: 10.5 }}>{l}</div><b className="n" style={{ fontSize: 14 }}>{v}</b><div className="lbl n" style={{ fontSize: 10 }}>{d}</div></div>)}</div>
        <div className="card" style={{ padding: '12px 14px' }}><div className="row"><div className="t" style={{ fontWeight: 700 }}>Próximos meses</div><span className="sp lbl">sobra estimada</span></div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 96, marginTop: 10 }}>{months.map((m) => { const mx = Math.max(1, ...months.map((x) => x.base)); return <div key={m.l} style={{ flex: 1, textAlign: 'center' }}><div className="n" style={{ fontSize: 10.5, fontWeight: 650, marginBottom: 3 }}>{brl(m.left, false)}</div><div style={{ height: 64, display: 'flex', alignItems: 'flex-end', background: 'var(--bg)', borderRadius: 10, overflow: 'hidden', width: 34, margin: '0 auto' }}><i className="growy" style={{ display: 'block', width: '100%', borderRadius: 10, height: Math.max(4, (m.left / mx) * 64), background: m.hit ? (a.ok ? 'var(--acc)' : 'var(--neg)') : 'var(--mint)' }} /></div><div className="lbl" style={{ fontSize: 10.5, marginTop: 4 }}>{m.l}</div></div> })}</div>
          <div className="lbl" style={{ marginTop: 8, fontSize: 10.5 }}>Conta com os números deste ciclo; a parte cinza é o que a {a.hit.pay === 'parcelado' ? 'parcela' : 'compra'} tira da sobra.</div></div>
        {a.hit.juros > 0 && <Note icon="card" t={`Juros: ${brl(a.hit.juros)}`} d={`No total você pagaria ${brl(a.hit.total)} (${a.hit.n}x de ${brl(a.hit.inst)}).`} />}
        {a.delays.length > 0 && <div className="card" style={{ padding: '12px 14px' }}>
          <div className="t" style={{ marginBottom: 6 }}>Suas metas</div>
          {a.delays.map((d) => <div key={d.id} className="li"><div><div className="t">{d.name}</div><div className="d">{d.delay == null ? 'ficaria sem prazo com a folga que sobra' : d.delay === 0 ? 'não atrasa' : `atrasa ${d.delay} mês${d.delay > 1 ? 'es' : ''}`}</div></div></div>)}
        </div>}
        {paths && <div className="card" style={{ padding: '12px 14px', background: 'linear-gradient(135deg,#FFF7E6,#FDEFD3)', boxShadow: 'none', display: 'flex', gap: 10 }}><span className="tile t-gold" style={{ background: '#fff' }}><Icon n="sparkle" /></span><div><div className="t" style={{ fontWeight: 700 }}>Dica: {paths.later.title}</div><div className="d">{paths.later.d}</div></div></div>}
        <div className="row" style={{ gap: 8, marginTop: 4 }}><button type="button" className="btn" style={{ flex: 1 }} onClick={() => setShowPaths(true)}>{a.ok ? 'Ver opções' : 'Como fazer caber'}</button><button type="button" className="btn l" style={{ flex: 1 }} onClick={amanha}>Decidir amanhã</button></div>
        <button type="button" className="btn l" style={{ width: '100%', marginTop: 8 }} onClick={() => setHow(true)}>Como cheguei nisso</button>
        {hist.n > 0 && <div className="lbl" style={{ textAlign: 'center', marginTop: 12 }}><Icon n="clock" s={12} /> Você já desistiu de {hist.n} compra{hist.n > 1 ? 's' : ''} por aqui: {brl(hist.total, false)} que ficaram com você.</div>}
      </>}

      {s === 'ver' && a && showPaths && paths && !done && <>
        <div className="big" style={{ fontWeight: 650, fontSize: 20, letterSpacing: -0.4, marginBottom: 8 }}>Como fazer caber</div>
        {[paths.cut, paths.faster, paths.later].map((p, i) => <div key={i} className="card" style={{ marginBottom: 8 }}><div className="t">{p.title}</div><div className="d">{p.d}</div></div>)}
        <div className="lbl" style={{ margin: '8px 0 6px' }}>O que você quer fazer?</div>
        <button type="button" className="btn" style={{ width: '100%' }} onClick={() => criarMeta(paths.later.per || paths.faster.per, paths.later.months || 6, paths.later.key || targetKeyFromMonths(a.key, paths.later.months || 6))}>Guardar primeiro · criar a meta</button>
        <button type="button" className="btn l" style={{ width: '100%', marginTop: 8 }} onClick={amanha}>Decidir amanhã</button>
        <button type="button" className="btn l" style={{ width: '100%', marginTop: 8 }} onClick={desisti}>Desisti</button>
        <button type="button" className="btn l" style={{ width: '100%', marginTop: 8 }} onClick={() => setHow(true)}>Como cheguei nisso</button>
      </>}

      {done === 'meta' && <Note kind="acc" icon="piggy" t="Meta criada" d={`${name} foi para Planejamento, com o valor por mês e o mês alvo.`} />}
      {done === 'amanha' && <Note icon="cal" t="Te lembro amanhã" d="Quando você abrir o Planejamento, essa compra volta a aparecer." />}
      {done === 'desisti' && <Note icon="check" t="Anotado" d={`${brl(amount)} de ${name}: dinheiro que você não gastou.`} />}
      {done && <button type="button" className="btn" style={{ width: '100%', marginTop: 10 }} onClick={() => nav('/dinheiro/investir')}>Voltar ao Planejamento</button>}

      {s !== 'ver' && !done && <button type="button" className="btn" style={{ width: '100%', marginTop: 20, height: 52 }} onClick={next}>{steps[step] === 'motivo' ? 'Analisar meu mês' : 'Continuar'}</button>}
    </div>
    {how && a && <Sheet title="Como cheguei nisso" onClose={() => setHow(false)}>
      <div className="lbl" style={{ marginBottom: 8 }}>É só soma e comparação, com os seus números de verdade. Sem inteligência artificial.</div>
      <div className="card" style={{ padding: '10px 14px' }}>
        {[
          ['Renda do ciclo', brl(a.c.income)],
          ['Fixos (incluindo os de um mês)', brl(a.c.fixos)],
          ['Faturas e parcelas', brl(a.c.faturas)],
          ['Empréstimos', brl(a.c.loans)],
          ['Média do dia a dia', brl(a.c.daily)],
          ['O que vai para as metas', brl(a.c.goals)],
          ['Já comprometido', brl(a.c.total)],
          ['Com esta compra', brl(a.withHit)],
          [`Regra (até ${a.rule}% da renda)`, brl(a.c.income * a.rule / 100)],
        ].map(([t, v]) => <div key={t} className="row" style={{ padding: '5px 0' }}><span>{t}</span><span className="sp n" style={{ fontWeight: 600 }}>{v}</span></div>)}
      </div>
      {a.hit.juros > 0 && <div className="lbl" style={{ marginTop: 8 }}>Nos juros, {interest === 'nao_sei' ? `usei ${Number(db!.hh.buy_interest_pct ?? 3)}% ao mês, porque você marcou “Não sei”.` : 'usei o valor da parcela que você informou.'}</div>}
      <div className="lbl" style={{ marginTop: 8 }}>Esses dois números (a regra e os juros do “Não sei”) você muda em Ajustes.</div>
    </Sheet>}
  </>
}
