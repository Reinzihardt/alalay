import { Store, QrCode, BadgeCheck, Check } from 'lucide-react'
import Logo from './Logo'
import PhonePreview from './PhonePreview'

const STEPS = [
  { Icon: Store, title: 'Log sales at the counter', body: 'Tap fast movers like Coke Mismo and Load. Your daily ledger builds itself.', trim: 'border-gold shadow-[0_18px_36px_-16px_rgba(242,183,24,.55)]', card: 'bg-white text-ink', sub: 'text-slate-600', ic: 'bg-navy text-gold' },
  { Icon: QrCode, title: 'Share a 5-minute QR pass', body: 'Choose what to share, then show a one-time QR or 6-character code.', trim: 'border-gold shadow-[0_18px_36px_-16px_rgba(242,183,24,.55)]', card: 'bg-navy text-white', sub: 'text-white/80', ic: 'bg-gold text-ink' },
  { Icon: BadgeCheck, title: 'Branch confirms the visit', body: 'Staff review the summary and confirm. You get a verified receipt instantly.', trim: 'border-navy shadow-[0_18px_36px_-16px_rgba(11,42,74,.45)]', card: 'bg-white text-ink', sub: 'text-slate-600', ic: 'bg-gold text-ink' },
]

const ROLES = [
  { key: 'owner', title: 'For Store Owners', tone: 'border-gold', items: ['Set up your store in two quick steps', 'Log sales with tappable fast movers', 'Share only the fields you choose', 'See a verified receipt when the branch confirms'], cta: "Launch Maria's Store →", btn: 'bg-navy-soft text-white hover:bg-navy' },
  { key: 'staff', title: 'For Branch Staff', tone: 'border-navy', items: ['Scan the QR or enter the 6-character code', 'Review the consented summary', 'Pick branch and purpose', 'Confirm the visit and send the receipt in one tap'], cta: 'Launch CL Staff View →', btn: 'bg-gold text-ink hover:bg-gold-hover' },
]

export default function Landing({ onLaunch }) {
  return (
    <div className="min-h-screen bg-white font-sans">
      <section className="relative overflow-hidden bg-navy-deep text-white">
        <div aria-hidden="true" className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}hero-peso-bg.jpg)` }} />
        <div aria-hidden="true" className="absolute inset-0 z-0 bg-[linear-gradient(135deg,rgba(11,35,58,0.78),rgba(18,49,77,0.72))]" />
        <div aria-hidden="true" className="absolute inset-0 z-0 bg-[radial-gradient(circle_at_75%_45%,rgba(96,165,210,0.25),transparent_55%)]" />
        <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo />
          <button type="button" onClick={() => onLaunch('owner')} className="rounded-full border-2 border-gold px-4 py-1.5 text-sm font-bold text-gold hover:bg-gold hover:text-ink">Open Demo</button>
        </header>
        <div className="relative z-10 mx-auto grid max-w-6xl gap-10 px-5 py-10 md:grid-cols-12 md:items-center md:py-14">
          <div className="md:col-span-7">
            <p className="mb-3 text-xs font-bold tracking-widest text-gold">FOR SARI-SARI STORES × CEBUANA LHUILLIER BRANCHES</p>
            <h1 className="text-4xl font-extrabold leading-tight md:text-5xl">Your sari-sari ledger, ready for the branch.</h1>
            <p className="mt-4 max-w-xl text-lg text-white/90">Log daily sales in seconds, then share a verified summary with a branch through a 5-minute QR pass.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={() => onLaunch('owner')} className="rounded-full bg-gold px-6 py-3 font-bold text-ink shadow-lg shadow-black/30 hover:bg-gold-hover">Try as Store Owner (Maria) →</button>
              <button type="button" onClick={() => onLaunch('staff')} className="rounded-full border-2 border-white/60 bg-white/10 px-6 py-3 font-bold text-white hover:bg-white/20">Try as Branch Staff</button>
            </div>
            <p className="mt-5 font-mono text-xs text-white/80">Live two-device sync • Demo PIN: 1234 • Other demo accounts</p>
          </div>
          <div className="md:col-span-5"><PhonePreview /></div>
        </div>
      </section>

      <section className="bg-white px-5 py-14">
        <div className="mx-auto max-w-6xl">
          <h2 className="text-center text-3xl font-extrabold text-ink">From store counter to branch counter</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map(({ Icon, title, body, trim, card, sub, ic }, n) => (
              <article key={title} className={`rounded-3xl border-2 p-6 transition duration-200 hover:-translate-y-1 ${trim} ${card}`}>
                <span className={`mb-4 flex size-12 items-center justify-center rounded-2xl ${ic}`}><Icon aria-hidden="true" /></span>
                <p className="font-mono text-xs font-bold opacity-70">STEP {n + 1}</p>
                <h3 className="mt-1 text-xl font-bold">{title}</h3>
                <p className={`mt-2 ${sub}`}>{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-surface px-5 py-14">
        <div className="mx-auto grid max-w-6xl gap-6 md:grid-cols-2">
          {ROLES.map((r) => (
            <article key={r.key} className={`flex flex-col rounded-3xl border-2 bg-white p-7 shadow-[0_18px_40px_-18px_rgba(8,39,67,.35)] ${r.tone}`}>
              <h3 className="text-2xl font-extrabold text-ink">{r.title}</h3>
              <ul className="mt-4 flex-1 space-y-2.5">
                {r.items.map((t) => (
                  <li key={t} className="flex gap-2.5 text-slate-700"><Check className="mt-0.5 size-5 shrink-0 text-emerald-700" aria-hidden="true" />{t}</li>
                ))}
              </ul>
              <button type="button" onClick={() => onLaunch(r.key)} className={`mt-6 rounded-full px-6 py-3 font-bold ${r.btn}`}>{r.cta}</button>
            </article>
          ))}
        </div>
      </section>

      <footer className="bg-navy-deep px-5 py-10 text-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <Logo size={30} />
          <p className="text-sm text-white/85">Store Owner • Branch Staff • <span className="font-mono">PIN: 1234</span></p>
        </div>
        <p className="mx-auto mt-4 max-w-6xl border-t border-white/15 pt-4 text-xs text-white/70">Hackathon prototype. Demo data only. Not an official Cebuana Lhuillier product.</p>
      </footer>
    </div>
  )
}
