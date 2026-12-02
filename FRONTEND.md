# Alalay — Frontend Architecture & Design Specification

## 1. Active Antigravity Skills

- Primary: `/impeccable` (attach as a single highlighted chip with `@FRONTEND.md` on every prompt).
- Supporting: `vercel-labs/agent-skills` (`react-best-practices`, `web-design-guidelines`).

## 2. Brand Tokens (Cebuana Lhuillier × Fintech Ledger)

- **Landing Hero & Dark Anchors:** Deep CL Navy `#0B2A4A` / `#0F3557`
- **Primary Brand Action:** Bright CL Gold `#F2B729` (hover `#E0A419`) — **ALWAYS** pair with Deep Navy text `#09223A` (never white text on gold).
- **In-App Surfaces:** Warm Paper `#FAF6F0`, Card White `#FFFFFF`, Subtle Surface `#F4EFE7`, Hairline `#E2DDD5`
- **Text Contrast (WCAG >= 4.5:1):** Primary Ink `#0F172A`, Secondary Slate `#475569`
- **Semantic Status:** Verified Emerald `#1E6B4B` (`#ECFDF5` tint), Destructive Crimson `#B91C1C` (errors & Reset Demo only)
- **Fonts:** `Plus Jakarta Sans` (500, 600, 700, 800 — NO serif fonts) + `JetBrains Mono` (400–700 for PIN, QR codes, timers). Enforce `tabular-nums` on every `₱` amount. Icons: `lucide-react` SVGs only (zero emojis).

## 3. Core Screens & UX Guardrails

1. **Landing Page (Entry View — Maya/GCash Inspired):**
   - Seamless solid `#0B2A4A` CL Navy hero with integrated top bar (`alalay` left, `Open Demo` right).
   - Side-by-side at `md:grid-cols-12` (`md:col-span-7` copy, `md:col-span-5` interactive phone mockup, `py-10 md:py-14`): Gold eyebrow, ExtraBold white headline (`"Your sari-sari ledger, ready for the branch."`), inline rounded-full CTAs (`Try as Store Owner (Maria)` in `bg-[#F2B729] text-[#09223A] font-bold` + `Try as Branch Staff` translucent white outline), and mono metadata (`Live two-device sync • Demo PIN: 1234 • Other demo accounts`).
   - Interactive phone mockup: working `Log Sale` (active tab `bg-white text-[#09223A] font-semibold`) and `QR Pass` (`text-white/80`) tabs; 4 tappable fast-mover buttons (`Coke Mismo +₱15`, `Lucky Me +₱16`, `Bear Brand +₱14`, `Load +₱50`) incrementing the live `₱1,485.00` total.
   - Below the fold: 3-step horizontal guide on `#FFFFFF`, 2-card Role Launcher on `#F6F8FB` (`Launch Maria's Store →` in `bg-[#0F3557] text-white`; `Launch CL Staff View →` in `bg-[#F2B729] text-[#09223A] font-bold`), and prototype disclaimer footer.
2. **In-App Shell:**
   - Top CL Navy header (tapping `Alalay` returns to Landing Page; `Switch demo` never clips at `390px`).
   - Store Owner bottom nav (`Home`, `Add`, `Share`, `Profile`) + `pb-24` bottom scroll clearance on all screens.
   - PIN `1234` demo switcher modal.
3. **Store Owner Views (Maria):**
   - **Store Setup (2 Steps):** Step 1 9-category grid (`Others` clears bottom nav); Step 2 fast-mover pinning & custom prices saving full payloads via `PUT /api/store-setup`.
   - **Home:** Today's `tabular-nums` total, Cash vs. E-wallet bar, recent sales with item search + `All / Cash / E-wallet` filter pills.
   - **Add a Sale:** Top instant search bar (`×` clear + inline `+ Add "<query>" as custom item`), scrollbar-hidden category pills + `Manage` shortcut to Step 2, 2-column fast-mover grid with compact eyebrows (`Instant & canned`, `Staples`, `Candies`, `Load & services`) and live clickable pin/unpin icons, sticky bottom total bar.
   - **Share (5-Min QR Pass):** Per-field consent toggles, `qrcode.react` QR code, 6-char one-time code + Copy button (`execCommand('copy')` fallback), 5-min countdown, 3-second polling flipping automatically to Verified Receipt.
   - **Profile Hub (4 Cards):** Store Identity (3-stat strip), Store Management shortcuts, Branch & Privacy (latest confirmed receipt), Demo Controls (`Switch demo account` + Crimson `Reset demo data`).
4. **Branch Staff View (CL Staff):**
   - Camera QR scanner (`html5-qrcode` with graceful no-camera fallback) + prominent 6-character One-Time Code lookup box, consented summary review, Branch & Purpose selector, and one-tap `Confirm Visit & Send Receipt` CTA.
