# UI/UX Design System
## Digital Brahmans – Employee Attendance & Work Tracker

**Design Direction:** Modern, minimal, high-craft SaaS operations workspace. Crisp white surfaces, deep navy typography, purposeful blue primary accents, subtle 1px hairline borders, and scannable status indicators. Strictly avoid heavy gradients, decorative hero illustrations, visual clutter, and gratuitous animations.

---

## 1. Brand Identity & Digital Brahmans Branding

- **Product Name:** `Digital Brahmans` (subtitle: `Attendance & Work Tracker`)
- **Logo Mark:** Minimal geometric monogram (`DB` inside a `32x32` rounded-lg `#2563EB` or `#0F172A` badge with clean stroke geometry) paired with crisp `Inter` semibold wordmark.
- **Tone & Voice:** Direct, operational, calm, trustworthy. Microcopy uses exact timestamps (`09:34 AM IST`), clear labels (`DB001`), and unambiguous actions (`Check In`, `Start Work Session`, `Stop Session`).

---

## 2. Color Palette

| Token | Hex | Tailwind Equivalent | Usage |
| :--- | :--- | :--- | :--- |
| **Background Canvas** | `#F8FAFC` | `bg-slate-50` | App shell main background |
| **Surface Primary** | `#FFFFFF` | `bg-white` | Cards, tables, sidebar, modals, inputs |
| **Surface Muted** | `#F1F5F9` | `bg-slate-100` | Table headers, hover states, secondary badges |
| **Border Subtle** | `#E2E8F0` | `border-slate-200` | Card borders, dividers, table rows |
| **Border Strong** | `#CBD5E1` | `border-slate-300` | Form input borders |
| **Text Primary (Navy)** | `#0F172A` | `text-slate-900` | Headings, KPI numbers, primary labels |
| **Text Secondary** | `#475569` | `text-slate-600` | Body copy, table cells, descriptions |
| **Text Muted** | `#64748B` | `text-slate-500` | Helper text, timestamps, metadata |
| **Brand Primary (Blue)** | `#2563EB` | `bg-blue-600` / `text-blue-600` | Primary CTAs, active nav highlight, focus rings |
| **Brand Primary Hover** | `#1D4ED8` | `bg-blue-700` | Primary button hover |
| **Brand Tint** | `#EFF6FF` | `bg-blue-50` | Active sidebar item fill, info banner tint |
| **Success (Emerald)** | `#059669` / `#ECFDF5` | `text-emerald-700` / `bg-emerald-50` | Checked In, Available, Active Website |
| **Warning (Amber)** | `#D97706` / `#FFFBEB` | `text-amber-700` / `bg-amber-50` | Conflict Warning dialog, Maintenance status |
| **Danger (Red)** | `#DC2626` / `#FEF2F2` | `text-red-600` / `bg-red-50` | Stop Session action, Destructive/Inactive states |

---

## 3. Typography

- **Primary Sans Font:** `Inter`, system-ui, -apple-system, sans-serif.
- **Monospace Font:** `JetBrains Mono`, ui-monospace, monospace — used exclusively for **Employee IDs** (`DB001`), **Live Session Timers** (`01:24:18`), and **IST Timestamps** (`09:32 AM IST`) with `tabular-nums` (`font-variant-numeric: tabular-nums`) so ticking timers never jitter horizontally.

| Scale | Size / Line Height | Weight | Usage |
| :--- | :--- | :--- | :--- |
| **Page Title** | `24px / 32px` (`text-2xl`) | `600` (`font-semibold`) | Top of each route view (`tracking-tight text-slate-900`) |
| **Section Heading** | `16px / 24px` (`text-base`) | `600` (`font-semibold`) | Card titles, table titles |
| **KPI Value** | `28px / 34px` (`text-3xl`) | `600` (`font-semibold`) | Dashboard summary metrics (`tabular-nums`) |
| **Body Default** | `14px / 20px` (`text-sm`) | `400` / `500` | Standard UI copy, table rows, form inputs |
| **Caption / Meta** | `12px / 16px` (`text-xs`) | `500` | Badges, timestamps, helper text |

---

## 4. Spacing, Radius, Shadows & Icon System

- **Spacing Scale:** Strict 4px/8px grid (`4, 8, 12, 16, 20, 24, 32px`).
  - Card internal padding: `p-5` (`20px`) or `p-6` (`24px`).
  - Grid gap between cards: `gap-4` or `gap-6`.
  - Section vertical rhythm: `space-y-6`.
- **Border Radius:**
  - Cards & Modals: `rounded-xl` (`12px`).
  - Buttons, Inputs, Selectors, Nav Items: `rounded-lg` (`8px`).
  - Status Badges: `rounded-md` (`6px`) or `rounded-full` (exclusively for tiny `6px` live status dots + compact status chips).
- **Shadows:** Minimalist elevation:
  - Cards: `shadow-xs` or flat `border border-slate-200` on `#F8FAFC` background.
  - Dropdowns & Modals: `shadow-lg shadow-slate-900/10`.
- **Icon System:** `lucide-react` exclusively, `strokeWidth={1.75}`, sizes `16px` (`w-4 h-4`) in buttons/tables and `18px–20px` in sidebar/KPI headers.

---

## 5. Core UI Components

### 5.1 Buttons
- **Primary (`bg-blue-600 text-white hover:bg-blue-700`):** Used for the main action on a view (e.g., `Check In`, `Start Work Session`, `Add Employee`, `Export CSV`).
- **Secondary (`bg-white text-slate-700 border border-slate-300 hover:bg-slate-50`):** Cancel, filter reset, secondary actions.
- **Danger Subtle (`bg-red-50 text-red-700 border border-red-200 hover:bg-red-100`):** `Stop Session` button on active work cards so stopping feels deliberate and distinct.
- **Ghost (`text-slate-600 hover:bg-slate-100 hover:text-slate-900`):** Row icon actions (`Edit`, `View`).
- **Disabled / Loading:** `opacity-50 cursor-not-allowed` with inline `Loader2` spinner (`animate-spin`).

### 5.2 Inputs & Forms
- Height `h-10` (`40px`), `rounded-lg`, `border-slate-300`, `text-sm`, `focus:border-blue-600 focus:ring-2 focus:ring-blue-600/15`.
- Every field has an explicit `<label>` above it (`text-sm font-medium text-slate-700 mb-1.5`), optional helper text, and inline red validation message (`text-xs text-red-600 mt-1`) on error.

### 5.3 Cards
- `bg-white border border-slate-200 rounded-xl p-5`.
- Optional header row with title on left and action/badge on right separated by subtle spacing.

### 5.4 Status Badges
Each badge includes a subtle tinted background, crisp border, and optional `6px` status dot:
- **Checked In:** Emerald (`bg-emerald-50 text-emerald-700 border-emerald-200`)
- **Not Checked In:** Slate (`bg-slate-100 text-slate-600 border-slate-200`)
- **Working (Active Session):** Blue (`bg-blue-50 text-blue-700 border-blue-200`) with subtle live pulse dot
- **Available:** Emerald (`bg-emerald-50 text-emerald-700 border-emerald-200`)
- **Completed:** Slate (`bg-slate-100 text-slate-700 border-slate-200`)
- **Conflict / Maintenance:** Amber (`bg-amber-50 text-amber-800 border-amber-200`)
- **Inactive / Archived:** Red or Neutral Slate (`bg-red-50 text-red-700 border-red-200`)
- **Employee ID Chip:** `font-mono text-xs font-semibold bg-slate-100 text-slate-800 border border-slate-200 px-2 py-0.5 rounded-md` (e.g., `DB001`).

### 5.5 Tables
- Full-width inside `overflow-x-auto rounded-xl border border-slate-200 bg-white`.
- Header row: `bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200`.
- Body rows: `divide-y divide-slate-200 text-sm text-slate-700 hover:bg-slate-50/70 transition-colors`.
- Monospace `tabular-nums` for dates, IST times, durations, and Employee IDs.

---

## 6. Application Shell & Navigation

### 6.1 Sidebar (`w-64` on Desktop, Drawer on Mobile)
- **Top Brand Block:** Digital Brahmans logo + workspace label.
- **Navigation Groups:**
  - **Employee View Links:**
    - `Dashboard` (Check-in + My Active Sessions + Quick Team View)
    - `Team Activity` (Live company-wide board)
    - `My Attendance` (Personal IST check-in history)
    - `My Work History` (Personal completed sessions)
  - **Admin Section (Visible only to `role === 'admin'`):**
    - `Admin Overview` (KPIs + Live Active Monitor)
    - `Employees` (Directory, Create Account, Edit `DB###` ID)
    - `Websites` (Client Website Registry)
    - `Attendance Logs` (All employees filterable)
    - `Work History & Reports` (Filterable history + CSV Export)
- **Bottom User Strip:** Current user name, `DB###` chip, role badge, and `Sign Out` button.

### 6.2 Header (`h-16 bg-white border-b border-slate-200`)
- Left: Mobile hamburger button (`lg:hidden`) + Current Page Title / Breadcrumb.
- Right:
  - Live IST Date & Clock indicator (`Mon, 15 Dec · Asia/Kolkata`)
  - Quick Check-In status indicator (shows `Checked In · 09:30 AM IST` or quick `Check In` button if not yet checked in today).

---

## 7. Key Feature Interfaces

### 7.1 Attendance Interface (`CheckInCard`)
- Prominent horizontal banner card at the top of Employee Dashboard:
  - **Before Check-In:** Shows today's IST date (`Monday, 15 Dec 2026`), informational line `"Daily attendance is Check-In only (Asia/Kolkata)"`, and a primary **`Check In Now`** button.
  - **After Check-In:** Transitions cleanly to an Emerald-tinted confirmation state showing `"Checked In Today"` with exact server time (`09:34 AM IST`) and disabled button state to prevent confusion.

### 7.2 Website Work Cards (`WorkSessionCard` & Start Flow)
- **Start Work Session Bar / Modal:**
  - Website selector dropdown (shows active client websites with client name).
  - Work Description text input/textarea (`"What are you working on?"`, 3–500 chars).
  - Primary **`Start Session`** button.
- **My Active Work Sessions Grid (`grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4`):**
  - Each active website gets an independent card displaying:
    - Top row: Website Name + Client Name + Live Blue `"Active"` badge.
    - Body: Work Description + Started At (`10:15 AM IST`).
    - Footer: Live ticking monospace duration (`01:12:45`) on the left, and **`Stop Session`** button (`Square` icon) on the right.
  - Stopping one card shows a subtle spinner only on that card and moves it to Completed History without disturbing sibling active cards.

### 7.3 Conflict Warning Dialog (`ConflictWarningModal`)
- Triggered automatically before starting a session when `>= 1` other employee is active on the selected website.
- Visual structure:
  - Amber alert header icon (`AlertTriangle`) + Title: **`Teammate Already Working on {WebsiteName}`**
  - Clear explanation: *"Another team member currently has an active session on this website. Review their task before proceeding to avoid overlapping changes."*
  - List of active collaborator cards showing:
    - Employee Name + `DB###` badge
    - Active Work Description (quoted clearly)
    - Active since (`10:05 AM IST · 42m ago`)
  - Footer buttons:
    - **`Cancel`** (Secondary)
    - **`Continue Anyway (Collaborate)`** (Primary Amber/Blue action)

### 7.4 Real-Time Team Activity (`TeamActivityPage` & Widget)
- Clean grid/table of all active team members updating live via Firestore `onSnapshot`:
  - Columns/Card fields: **Employee** (Name + `DB###` + Designation), **Attendance** (`Checked In 09:30 AM IST` / `Not Checked In`), **Status** (`Working` / `Available` / `Not Checked In`), **Current Websites & Tasks** (clean stacked list of each active website badge + task description + live elapsed time).
- Includes a quick summary bar at top: `Total Team (5) · Checked In (4) · Working (3) · Available (1)`.

### 7.5 Admin Dashboard & Reports
- **KPI Strip (4 cards):** `Checked In Today`, `Active Work Sessions`, `Available Employees`, `Active Client Websites`.
- **Live Work Monitor:** Real-time table/cards showing every running session across all employees.
- **Reports & CSV Export:** Filter toolbar (Date From, Date To, Employee, Website) + summary totals (Total Hours Logged, Total Sessions, Attendance Days) + **`Export Attendance CSV`** and **`Export Work Sessions CSV`** buttons.

---

## 8. Modals, Toasts, Loading & Empty States

- **Modals:** Centered (`max-w-lg`), `bg-white rounded-xl border border-slate-200 shadow-xl`, backdrop `bg-slate-900/40 backdrop-blur-[1px]`. Closes on Escape key or backdrop click (unless submitting).
- **Toast Notifications:** Top-right stack (`max-w-sm`), auto-dismiss after 4s, semantic left accent/icon (`CheckCircle2`, `AlertCircle`, `Info`) with manual close button.
- **Loading States:**
  - Full-page auth boot: Centered minimal Digital Brahmans mark + subtle spinner.
  - Tables/Cards: Matching neutral `bg-slate-200/70 animate-pulse` skeleton rows/cards (no jarring layout shifts).
- **Empty States:** Centered muted icon in `bg-slate-100 rounded-full p-3`, concise heading (`"No active work sessions"`), 1-sentence guidance, and primary CTA where helpful.

---

## 9. Responsive Breakpoints & Accessibility

- **Breakpoints (Tailwind defaults):**
  - Mobile (`< 640px` / `< 768px`): Collapsible slide-over sidebar drawer, 1-column KPI and work card grids, horizontally scrollable data tables (`overflow-x-auto`).
  - Tablet (`768px–1023px`): 2-column grids, drawer sidebar.
  - Desktop (`>= 1024px`): Persistent left sidebar (`w-64`), 2–3 column work card grids, 4-column KPI strip.
- **Accessibility (WCAG 2.1 AA):**
  - Minimum `4.5:1` contrast on all body/badge text.
  - Focus-visible outlines (`focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600`).
  - `role="dialog"` + `aria-modal="true"` + focus trapping on modals (including Conflict Warning Dialog).
  - Status badges always pair color with clear text labels (never color alone).
