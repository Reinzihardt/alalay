---
inclusion: always
---
# Alalay Project & Repo Rules
- **Repository:** `https://github.com/Reinzihardt/alalay.git` (branch: `main`).
- **Folder Ownership:**
  - Frontend owns: `src/**`, `index.html`, `PRODUCT.md`, `DESIGN.md`, and `FRONTEND.md`.
  - Backend owns: `supabase/**` and `BACKEND.md` (NEVER modify `supabase/**`).
- **Source of Truth Priority:**
  1. When `PRODUCT.md` and `DESIGN.md` exist in the root, treat them as the primary visual, UX, and feature specification alongside Nathan's attached Figma screenshots.
  2. Keep all data persistence, QR pass generation/confirmation, 3-second polling, and demo reset wired to `#[[file:BACKEND.md]]` and `src/apiClient.js`.
  3. Preserve dual-mode resilience: live Supabase Edge Function when `VITE_API_BASE_URL` is set, with automatic `localStorage` + `BroadcastChannel('alalay-sync')` fallback when offline.
- **UI Quality Standards:**
  - Ensure crisp contrast (never white text on bright yellow/gold backgrounds), `tabular-nums` on all `₱` currency numbers, mobile-first `390px` layout with `pb-24` bottom nav clearance, and clean `1280px` desktop layout.
