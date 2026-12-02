import { useState } from 'react'
import { QrCode } from 'lucide-react'

const ITEMS = [
  { name: 'Coke Mismo', price: 15 },
  { name: 'Lucky Me', price: 16 },
  { name: 'Bear Brand', price: 14 },
  { name: 'Load', price: 50 },
]
const peso = (n) => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2 })

export default function PhonePreview() {
  const [tab, setTab] = useState('sale')
  const [total, setTotal] = useState(1485)
  const [qr, setQr] = useState(false)

  return (
    <div className="mx-auto w-full max-w-[320px]">
      <p className="mb-3 text-center font-mono text-xs font-semibold tracking-widest text-gold">INTERACTIVE PREVIEW</p>
      <div className="rounded-[2.2rem] border-4 border-gold/80 bg-navy-deep p-2 shadow-[0_24px_60px_-12px_rgba(0,0,0,.6),0_0_0_6px_rgba(242,183,24,.15)]">
        <div className="overflow-hidden rounded-[1.7rem] bg-[#faf6f0] text-ink">
          <div className="flex items-center justify-between bg-navy px-4 py-3 text-white">
            <span className="text-sm font-bold">Maria's Sari-Sari Store</span>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <span className="size-2 rounded-full bg-emerald-400" />Online
            </span>
          </div>
          <div className="flex gap-1 bg-navy-soft p-1.5 text-sm">
            {[['sale', 'Log Sale'], ['qr', 'QR Pass']].map(([k, label]) => (
              <button key={k} type="button" onClick={() => setTab(k)}
                className={`flex-1 rounded-full py-1.5 font-semibold ${tab === k ? 'bg-white text-ink' : 'text-white/80'}`}>
                {label}
              </button>
            ))}
          </div>
          <div className="p-4">
            <div className="rounded-2xl border border-[#e2ddd5] bg-white p-3">
              <p className="text-[11px] font-bold tracking-wider text-slate-600">TODAY'S SALES</p>
              <p className="num text-3xl font-extrabold">{peso(total)}</p>
            </div>
            {tab === 'sale' ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {ITEMS.map((i) => (
                  <button key={i.name} type="button" onClick={() => setTotal((t) => t + i.price)}
                    className="rounded-xl border border-[#e2ddd5] bg-white px-2 py-3 text-left shadow-sm transition hover:border-gold active:scale-95">
                    <span className="block text-sm font-bold">{i.name}</span>
                    <span className="num text-xs font-semibold text-slate-600">+₱{i.price}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-3 text-center">
                {qr && (
                  <div className="mb-3 rounded-xl border border-[#e2ddd5] bg-white p-3">
                    <QrCode className="mx-auto size-16 text-navy" aria-hidden="true" />
                    <p className="mt-1 font-mono text-lg font-bold tracking-[0.3em]">K7M2QX</p>
                    <p className="text-xs text-slate-600">Expires in 5:00</p>
                  </div>
                )}
                <button type="button" onClick={() => setQr(true)}
                  className="w-full rounded-full bg-gold py-3 text-sm font-bold text-ink hover:bg-gold-hover">
                  Generate 5-min QR →
                </button>
              </div>
            )}
            {tab === 'sale' && (
              <button type="button" onClick={() => setTab('qr')}
                className="mt-3 w-full rounded-full bg-gold py-3 text-sm font-bold text-ink hover:bg-gold-hover">
                Generate 5-min QR →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
