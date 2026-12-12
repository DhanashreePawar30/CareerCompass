# CareerCompass – Phase 2: Complete UI/UX Redesign Plan

## 1. Current UI Audit Findings

Inspection of `CareerCompass/src/` revealed the following structural and visual inconsistencies:

| Area | Current Issue | Redesign Action |
|---|---|---|
| **Color & Palette** | Legacy warm cream (`#F9F8F3`), forest green (`#1E3A34`), and terracotta (`#C86D51`) applied uniformly to both CCA30 and FIRO-B, making the two independent instruments visually indistinguishable. | Adopt clean `#F8FAFC` neutral canvas, `#FFFFFF` cards with `#E2E8F0` borders, deep navy/blue (`#0F2942` / `#1D4ED8`) primary & CCA30 identity, and restrained purple (`#6D28D9` / `#F5F3FF`) accent dedicated to FIRO-B. |
| **Typography & Scale** | Heavy editorial serif (`Playfair Display`) on UI headings/numbers alongside arbitrary `style={{ zoom: 0.85 }}` (`ProcessingPage`), `style={{ zoom: 0.9 }}` (`LandingPage`), and `scale-[0.95]` / `scale-[0.9]` (`LoginPage`). | Standardize on readable sans-serif (`Plus Jakarta Sans`) across headings and body text, remove all CSS `zoom`/`scale` hacks, and use clean spacing and responsive grids. |
| **Visual Clutter & Effects** | `CursorGlow` floating mouse tracker, pulsing hero orbs, `.text-shimmer` gradient animation, confetti drop (`ProcessingPage`), and watermark typography (`Footer`). | Remove `CursorGlow`, shimmer text, heavy orbs, and oversized watermark overlays; keep crisp micro-transitions and accessible focus states. |
| **Navbar & Footer** | Header height/colors tied to cream/forest; Footer uses massive watermark text and mock status telemetry (`"ALL 6 ASSESSMENT ENGINES OPERATIONAL"`). | Clean sticky white/blur header with clear route navigation links (Home, Assessment Hub, Dashboard), user chip, and grounded academic platform footer without mock telemetry claims. |
| **Dashboard (`DashboardPage.tsx`)** | Long vertical flow with cream inner cards, Recharts bar chart in terracotta/forest, and mixed visual rhythm. | Structured 3-zone executive workspace: (1) Welcome & Profile + Completion Summary KPI strip, (2) Side-by-side independent CCA30 & FIRO-B assessment cards with live backend status + Charts (RIASEC & FIRO-B Expressed vs Wanted), and (3) Unified Assessment History table/list. |
| **Assessment Hub (`AssessmentHubPage.tsx`)** | Editorial cream badges and uneven action alignment. | Balanced two-column assessment showcase: **CCA30 Career Assessment** (deep navy/blue) and **FIRO-B Assessment** (restrained purple), highlighting construct scope, time/question count, live progress, and FIRO-B release restriction disclosure. |
| **CCA30 Assessment (`CustomQuestionPage.tsx`)** | Dense cream rating rows and warm terracotta borders; select-two badges need stronger contrast on mobile. | Clean white card surface, crisp blue stepper & progress bar, high-contrast option states, comfortable mobile-first rating grid cards, clear review grid, and intact E2E selectors. |
| **CCA30 Results (`Cca30ResultsPage.tsx`)** | Plain progress bars without an interactive visual chart overview; cream subcards. | Add Recharts RIASEC & Cluster score bar visualizations alongside clear dimension cards, aptitude score summary, work preferences, prototype governance labels, and expandable/clean recommendation cards. |
| **FIRO-B Pages (`FiroBQuestionPage.tsx`, `ProcessingPage.tsx`)** | Terracotta/forest styling indistinguishable from CCA30; `ProcessingPage` uses CSS `zoom: 0.85` and confetti. | Restrained purple FIRO-B theme across header, 2×3 Likert response cards, completion summary, and clear Expressed vs. Wanted comparison visuals while strictly enforcing `SYNTHETIC_PROTOTYPE_ONLY` restrictions. |
| **Auth, Profile & Legacy Pages** | `LoginPage`, `RegisterPage`, `ProfilePage`, `HowItWorksPage`, `UnlockProfilePage`, `RecommendationsPage`, `CareerDetailsPage`, `ComparisonDrawer`, `ArchetypeCard` use cream/forest/terracotta tokens. | Migrate every shared component and secondary page to the unified navy/blue/neutral design system so zero mismatched cream/terracotta screens remain. |

---

## 2. Design System Tokens

- **Canvas & Surfaces**
  - Page background: `#F8FAFC`
  - Card surface: `#FFFFFF`
  - Muted inner container: `#F1F5F9` / `#F8FAFC`
  - Hairline border: `#E2E8F0` (hover `#CBD5E1`)
- **Typography**
  - UI & Headings: `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`
  - Monospace metrics/IDs: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace`
- **Brand & Assessment Identity**
  - Primary / Platform Navy: `#0F2942` (hover `#0A1D30`)
  - Interactive Blue (Platform & CCA30): `#1D4ED8` (hover `#1E40AF`), soft surface `#EFF6FF`, border `#BFDBFE`
  - FIRO-B Restrained Purple: `#6D28D9` (hover `#5B21B6`), soft surface `#F5F3FF`, border `#DDD6FE`
  - Semantic Success: `#059669` (`#ECFDF5` / `#A7F3D0`)
  - Semantic Warning / Governance: `#B45309` (`#FFFBEB` / `#FDE68A`)
  - Semantic Danger / Conflict: `#DC2626` (`#FEF2F2` / `#FECACA`)
- **Radii, Elevation & Accessibility**
  - Cards: `rounded-2xl` (`16px`) with `border border-slate-200 shadow-xs`
  - Inputs & Buttons: `rounded-xl` (`12px`), `min-h-[44px]` to `48px` touch targets, `focus-visible:ring-2 focus-visible:ring-blue-600/30`

---

## 3. Execution Order & Compatibility Safeguards

1. Update global tokens in `index.css`, `index.html`, and `App.tsx` (remove `CursorGlow`).
2. Update core chrome & reusable components (`Navbar`, `Footer`, `MobileDrawer`, `ProgressBar`, `ArchetypeCard`, `ComparisonDrawer`, `SpotlightCard`, `MagneticButton`).
3. Redesign core user journey pages (`DashboardPage`, `AssessmentHubPage`, `CustomQuestionPage`, `Cca30ResultsPage`, `FiroBQuestionPage`, `ProcessingPage`).
4. Redesign entry & profile/supporting pages (`LoginPage`, `RegisterPage`, `ProfilePage`, `LandingPage`, `HowItWorksPage`, `UnlockProfilePage`, `RecommendationsPage`, `CareerDetailsPage`).
5. Preserve all backend contracts, scoring rules, FIRO-B `SYNTHETIC_PROTOTYPE_ONLY` restrictions, and Playwright E2E selectors (migrating `CustomQuestionPage` rating row locator to `data-testid="cca30-rating-row"` in sync with `e2e/careercompass.e2e.spec.ts`).
6. Verify responsive behavior (`360x800`, `390x844`, `768x1024`, `1366x768`), TypeScript build, `oxlint`, and Playwright E2E suite.
