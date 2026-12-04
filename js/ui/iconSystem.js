// ============================================================================
// SUBTERRANEAN ASCENSION — ON-THEME SVG ICON REGISTRY & AUTO-HYDRATOR
// (js/ui/iconSystem.js)
// Dynamically builds 64x64 carved obsidian SVG medallions from compact vector
// specs, replaces catalog emojis & HUD icons, and preloads 2D Roulette images.
// ============================================================================

// Compact Vector Specification Table: [rimColor, gradStart, gradEnd, foregroundSvgMarkup]
const C4_MEDALLION_SPECS = {
  cards: {
    pebble: [
      '#f59e0b', '#fbbf24', '#b45309',
      '<polygon points="18,42 24,26 38,22 48,32 44,45 26,47" fill="url(#grad)" stroke="#fef3c7" stroke-width="1.8" stroke-linejoin="round"/><polyline points="24,26 33,35 48,32" stroke="#78350f" stroke-width="1.6" fill="none"/><polyline points="33,35 26,47" stroke="#78350f" stroke-width="1.6" fill="none"/><path d="M18 18 L21 13 M44 17 L48 13 M32 15 L32 10" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>'
    ],
    oracle_peek: [
      '#fbbf24', '#fde047', '#ca8a04',
      '<path d="M26 14 H38 M32 14 V19" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/><polygon points="22,20 42,20 46,44 18,44" fill="#1c1917" stroke="url(#grad)" stroke-width="2.2" stroke-linejoin="round"/><circle cx="32" cy="32" r="7" fill="url(#grad)"/><ellipse cx="32" cy="32" rx="10" ry="5.5" stroke="#fef08a" stroke-width="1.5" fill="none"/><circle cx="32" cy="32" r="2.5" fill="#070609"/><path d="M20 48 H44" stroke="#f59e0b" stroke-width="2.5" stroke-linecap="round"/>'
    ],
    loaded_knucklebones: [
      '#fde047', '#fef3c7', '#d97706',
      '<rect x="14" y="18" width="18" height="18" rx="3.5" fill="url(#grad)" stroke="#ffffff" stroke-width="1.8" transform="rotate(-10 23 27)"/><circle cx="19" cy="23" r="1.8" fill="#1c1917"/><circle cx="27" cy="31" r="1.8" fill="#1c1917"/><circle cx="23" cy="27" r="1.8" fill="#dc2626"/><rect x="31" y="27" width="19" height="19" rx="3.5" fill="url(#grad)" stroke="#ffffff" stroke-width="1.8" transform="rotate(12 40 36)"/><circle cx="36" cy="32" r="1.7" fill="#1c1917"/><circle cx="45" cy="32" r="1.7" fill="#1c1917"/><circle cx="36" cy="41" r="1.7" fill="#1c1917"/><circle cx="45" cy="41" r="1.7" fill="#1c1917"/><circle cx="40.5" cy="36.5" r="2" fill="#dc2626"/>'
    ],
    leech_lancet: [
      '#f43f5e', '#fb7185', '#9f1239',
      '<line x1="16" y1="48" x2="44" y2="20" stroke="#e2e8f0" stroke-width="3.5" stroke-linecap="round"/><polygon points="41,15 51,13 49,23" fill="url(#grad)" stroke="#ffe4e6" stroke-width="1.5" stroke-linejoin="round"/><path d="M22 42 L28 36" stroke="#f43f5e" stroke-width="5" stroke-linecap="round"/><path d="M48 28 C48 33, 42 36, 45 41 C47 44, 51 41, 48 28 Z" fill="#e11d48" stroke="#fecdd3" stroke-width="1.2"/>'
    ],
    petrified: [
      '#78716c', '#a8a29e', '#57534e',
      '<rect x="18" y="18" width="28" height="28" rx="5" fill="url(#grad)" stroke="#e7e5e4" stroke-width="1.8"/><circle cx="32" cy="32" r="9" stroke="#292524" stroke-width="1.8" stroke-dasharray="6 3" fill="none"/><circle cx="32" cy="32" r="4" stroke="#292524" stroke-width="1.5" fill="none"/><path d="M22 22 L28 28 M42 38 L35 34" stroke="#44403c" stroke-width="1.8" stroke-linecap="round"/>'
    ],
    jar_of_flies: [
      '#84cc16', '#a3e635', '#4d7c0f',
      '<rect x="24" y="13" width="16" height="5" rx="1.5" fill="#d97706" stroke="#fef3c7" stroke-width="1.4"/><path d="M21 18 H43 L46 24 V46 C46 49, 43 51, 40 51 H24 C21 51, 18 49, 18 46 V24 Z" fill="#14261c" fill-opacity="0.8" stroke="#a3e635" stroke-width="2"/><circle cx="27" cy="31" r="2.3" fill="#fde047"/><ellipse cx="25" cy="29" rx="2.5" ry="1.2" fill="#ecfccb" transform="rotate(-30 25 29)"/><circle cx="37" cy="36" r="2.3" fill="#fde047"/><ellipse cx="39" cy="34" rx="2.5" ry="1.2" fill="#ecfccb" transform="rotate(30 39 34)"/><circle cx="31" cy="43" r="2.3" fill="#a3e635"/>'
    ],
    pickaxe: [
      '#f59e0b', '#38bdf8', '#0284c7',
      '<line x1="18" y1="46" x2="42" y2="22" stroke="#d97706" stroke-width="4" stroke-linecap="round"/><path d="M25 17 C33 13, 45 19, 49 27 C43 24, 34 21, 25 17 Z" fill="url(#grad)" stroke="#e0f2fe" stroke-width="1.8" stroke-linejoin="round"/><circle cx="38" cy="24" r="2.5" fill="#fbbf24"/><path d="M46 14 L50 12 M51 19 L54 18" stroke="#fde047" stroke-width="1.8" stroke-linecap="round"/>'
    ],
    guano_fertilizer: [
      '#a3e635', '#f97316', '#15803d',
      '<path d="M18 36 C18 24, 46 24, 46 36 C46 44, 39 48, 32 48 C25 48, 18 44, 18 36 Z" fill="url(#grad)" stroke="#ecfccb" stroke-width="2"/><path d="M24 22 Q28 14 24 11 M32 20 Q36 12 32 9 M40 22 Q44 14 40 11" stroke="#a3e635" stroke-width="2.2" stroke-linecap="round" fill="none"/><circle cx="28" cy="36" r="3" fill="#fde047"/><circle cx="37" cy="38" r="2.5" fill="#fde047"/>'
    ],
    rusty_bear_trap: [
      '#fb923c', '#94a3b8', '#7c2d12',
      '<path d="M14 38 C18 22, 46 22, 50 38" stroke="url(#grad)" stroke-width="3.5" fill="none"/><path d="M14 38 C18 48, 46 48, 50 38" stroke="url(#grad)" stroke-width="3.5" fill="none"/><polyline points="18,34 22,26 26,34 30,25 34,34 38,26 42,34 46,28" stroke="#fef3c7" stroke-width="2" fill="none"/><circle cx="32" cy="38" r="4.5" fill="#ef4444" stroke="#fde047" stroke-width="1.5"/>'
    ],
    divining_wishbone: [
      '#fde047', '#fef3c7', '#b45309',
      '<path d="M20 48 C22 34, 29 26, 32 20 C35 26, 42 34, 44 48" stroke="url(#grad)" stroke-width="4.5" stroke-linecap="round" fill="none"/><line x1="32" y1="11" x2="32" y2="20" stroke="#fef3c7" stroke-width="4.5" stroke-linecap="round"/><path d="M25 22 L39 28" stroke="#f43f5e" stroke-width="2.2" stroke-linecap="round"/>'
    ],
    tar_bubble: [
      '#a855f7', '#475569', '#09070d',
      '<path d="M14 42 Q32 34 50 42 L48 50 H16 Z" fill="url(#grad)" stroke="#cbd5e1" stroke-width="1.8"/><circle cx="26" cy="30" r="6.5" fill="#1e1b24" stroke="#a855f7" stroke-width="2"/><circle cx="39" cy="24" r="4.5" fill="#1e1b24" stroke="#fbbf24" stroke-width="1.8"/><path d="M24 27 A3 3 0 0 1 28 27" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round" fill="none"/>'
    ],
    tectonic_anchor: [
      '#fbbf24', '#fde047', '#b45309',
      '<path d="M16 14 H48 M16 50 H48" stroke="#fde047" stroke-width="3" stroke-linecap="round"/><polygon points="22,17 42,17 36,32 42,47 22,47 28,32" fill="url(#grad)" stroke="#fef9c3" stroke-width="1.8" stroke-linejoin="round"/><polygon points="32,25 38,32 32,39 26,32" fill="#38bdf8" stroke="#ffffff" stroke-width="1.4"/>'
    ],
    sinkhole_chute: [
      '#fb923c', '#f97316', '#9a3412',
      '<rect x="14" y="16" width="36" height="8" rx="2" fill="#44403c" stroke="#fb923c" stroke-width="1.6"/><path d="M16 24 L10 36 M48 24 L54 36" stroke="#f97316" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="34" r="4.5" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.2"/><circle cx="38" cy="39" r="4.5" fill="#2dd4bf" stroke="#ccfbf1" stroke-width="1.2"/><circle cx="30" cy="47" r="4.5" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.2"/><path d="M24 26 V29 M38 28 V33 M30 36 V41" stroke="#fdba74" stroke-width="1.6" stroke-dasharray="2 2"/>'
    ],
    lodestone: [
      '#38bdf8', '#f43f5e', '#0284c7',
      '<path d="M20 24 V35 C20 43, 44 43, 44 35 V24" stroke="url(#grad)" stroke-width="6.5" stroke-linecap="round" fill="none"/><rect x="16.5" y="19" width="7" height="6" rx="1.5" fill="#e2e8f0"/><rect x="40.5" y="19" width="7" height="6" rx="1.5" fill="#e2e8f0"/><circle cx="32" cy="16" r="5" fill="#fbbf24" stroke="#fef9c3" stroke-width="1.6"/><path d="M25 14 L28 11 M39 14 L36 11" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>'
    ],
    hibachi: [
      '#fb923c', '#f97316', '#dc2626',
      '<path d="M32 12 C38 22, 46 25, 43 37 C41 44, 35 48, 32 48 C29 48, 23 44, 21 37 C18 25, 26 22, 32 12 Z" fill="url(#grad)" stroke="#fde047" stroke-width="1.8"/><path d="M32 24 C35 30, 38 33, 36 40 C35 43, 33 45, 32 45 C31 45, 29 43, 28 40 C26 33, 29 30, 32 24 Z" fill="#fef08a"/><path d="M16 50 H48" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>'
    ],
    alchemy_crucible: [
      '#e879f9', '#c084fc', '#0284c7',
      '<path d="M26 14 H38 M28 14 V22 L17 40 C15 44, 18 49, 23 49 H41 C46 49, 49 44, 47 40 L36 22 V14" fill="#1e1b24" stroke="url(#grad)" stroke-width="2.2" stroke-linejoin="round"/><path d="M20 41 Q32 37 44 41 L45 45 C44 48, 20 48, 19 45 Z" fill="#fbbf24"/><polygon points="32,23 38,31 32,39 26,31" fill="#38bdf8" stroke="#fef08a" stroke-width="1.5"/><circle cx="25" cy="20" r="2" fill="#fde047"/><circle cx="39" cy="19" r="1.6" fill="#e879f9"/>'
    ],
    guillotine_blade: [
      '#f43f5e', '#e2e8f0', '#475569',
      '<line x1="18" y1="12" x2="18" y2="52" stroke="#d97706" stroke-width="3.5" stroke-linecap="round"/><line x1="46" y1="12" x2="46" y2="52" stroke="#d97706" stroke-width="3.5" stroke-linecap="round"/><polygon points="21,16 43,16 43,34 21,26" fill="url(#grad)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/><circle cx="32" cy="44" r="5" fill="#fbbf24" stroke="#f43f5e" stroke-width="1.8"/>'
    ],
    mercury_siphon: [
      '#38bdf8', '#e2e8f0', '#64748b',
      '<path d="M18 44 V22 C18 14, 34 14, 34 22 V36 C34 42, 46 42, 46 34 V26" stroke="url(#grad)" stroke-width="4.5" stroke-linecap="round" fill="none"/><circle cx="46" cy="22" r="4.5" fill="#fbbf24" stroke="#ffffff" stroke-width="1.5"/>'
    ],
    mimic_tooth: [
      '#fbbf24', '#f43f5e', '#7f1d1d',
      '<rect x="14" y="18" width="36" height="28" rx="5" fill="url(#grad)" stroke="#fde047" stroke-width="2.2"/><polygon points="18,26 22,34 26,26 30,34 34,26 38,34 42,26 46,34" fill="#ffffff" stroke="#fecdd3" stroke-width="1"/><circle cx="32" cy="22" r="2.8" fill="#fde047"/>'
    ],
    inversion: [
      '#38bdf8', '#2dd4bf', '#a855f7',
      '<path d="M22 44 V20 L16 26 M42 20 V44 L48 38" stroke="url(#grad)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="32" cy="32" rx="16" ry="7" stroke="#c084fc" stroke-width="1.8" stroke-dasharray="4 3" fill="none"/><circle cx="32" cy="24" r="3.5" fill="#fbbf24"/><circle cx="32" cy="40" r="3.5" fill="#2dd4bf"/>'
    ],
    pendulum_scythe: [
      '#2dd4bf', '#e2e8f0', '#0f766e',
      '<line x1="32" y1="10" x2="32" y2="38" stroke="#fde047" stroke-width="3" stroke-linecap="round"/><path d="M12 32 C22 46, 42 46, 52 32 C42 40, 22 40, 12 32 Z" fill="url(#grad)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/><circle cx="32" cy="12" r="3" fill="#fbbf24"/>'
    ],
    wax_effigy: [
      '#e879f9', '#fcd34d', '#78350f',
      '<circle cx="32" cy="20" r="6" fill="url(#grad)" stroke="#fef3c7" stroke-width="1.8"/><path d="M21 30 H43 L38 48 H26 Z" fill="url(#grad)" stroke="#fef3c7" stroke-width="1.8" stroke-linejoin="round"/><line x1="16" y1="22" x2="35" y2="35" stroke="#f43f5e" stroke-width="2.5" stroke-linecap="round"/><circle cx="15" cy="21" r="2.5" fill="#f43f5e"/><line x1="48" y1="24" x2="30" y2="37" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round"/><circle cx="49" cy="23" r="2.5" fill="#38bdf8"/>'
    ],
    transmute: [
      '#f472b6', '#e879f9', '#f59e0b',
      '<polygon points="32,12 48,32 32,52 16,32" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="32" r="7" fill="#fbbf24" stroke="#ffffff" stroke-width="1.5"/><path d="M16 16 L20 20 M48 16 L44 20 M16 48 L20 44 M48 48 L44 44" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>'
    ],
    echo_drop: [
      '#fde047', '#fbbf24', '#d97706',
      '<circle cx="32" cy="23" r="9.5" fill="url(#grad)" stroke="#fef3c7" stroke-width="2"/><circle cx="32" cy="42" r="9.5" fill="url(#grad)" stroke="#fef3c7" stroke-width="2"/><circle cx="32" cy="23" r="4.5" stroke="#78350f" stroke-width="1.5" fill="none"/><circle cx="32" cy="42" r="4.5" stroke="#78350f" stroke-width="1.5" fill="none"/>'
    ],

    hydraulic_piston: [
      '#fb923c', '#f59e0b', '#475569',
      '<rect x="12" y="22" width="14" height="20" rx="3" fill="url(#grad)" stroke="#fef3c7" stroke-width="1.8"/><rect x="38" y="22" width="14" height="20" rx="3" fill="url(#grad)" stroke="#fef3c7" stroke-width="1.8"/><line x1="26" y1="28" x2="38" y2="28" stroke="#38bdf8" stroke-width="3"/><line x1="26" y1="36" x2="38" y2="36" stroke="#fde047" stroke-width="3"/>'
    ],
    abyssal_upheaval: [
      '#a855f7', '#c084fc', '#f43f5e',
      '<rect x="20" y="20" width="24" height="24" rx="4" fill="#1e1b24" stroke="url(#grad)" stroke-width="2.2" transform="rotate(15 32 32)"/><path d="M14 28 A18 18 0 0 1 48 22" stroke="#38bdf8" stroke-width="2.5" stroke-linecap="round" fill="none"/><polygon points="49,17 51,25 43,24" fill="#38bdf8"/><path d="M50 36 A18 18 0 0 1 16 42" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round" fill="none"/><polygon points="15,47 13,39 21,40" fill="#fbbf24"/>'
    ],
    ouroboros_fang: [
      '#4ade80', '#2dd4bf', '#065f46',
      '<circle cx="32" cy="32" r="15" stroke="url(#grad)" stroke-width="5.5" stroke-dasharray="78 14" fill="none"/><polygon points="43,19 50,24 41,28" fill="#fde047"/><circle cx="44" cy="22" r="1.5" fill="#dc2626"/>'
    ],
    croupier_jackpot: [
      '#fde047', '#f59e0b', '#b91c1c',
      '<rect x="14" y="18" width="36" height="28" rx="5" fill="#1c1917" stroke="url(#grad)" stroke-width="2.2"/><rect x="19" y="24" width="7" height="14" rx="1.5" fill="#fef3c7"/><rect x="28.5" y="24" width="7" height="14" rx="1.5" fill="#fef3c7"/><rect x="38" y="24" width="7" height="14" rx="1.5" fill="#fef3c7"/><text x="32" y="35" text-anchor="middle" fill="#dc2626" font-family="monospace" font-weight="bold" font-size="11">777</text>'
    ],
    brimstone_beam: [
      '#f43f5e', '#ef4444', '#991b1b',
      '<rect x="25" y="10" width="14" height="44" fill="url(#grad)" opacity="0.85"/><rect x="29" y="10" width="6" height="44" fill="#fef08a"/><path d="M22 18 H42 M20 32 H44 M22 46 H42" stroke="#fca5a5" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="32" r="9" stroke="#fde047" stroke-width="1.8" fill="none"/>'
    ],
    basilisk_gaze: [
      '#a3e635', '#facc15', '#3f6212',
      '<path d="M10 32 C20 17, 44 17, 54 32 C44 47, 20 47, 10 32 Z" fill="url(#grad)" stroke="#ecfccb" stroke-width="2"/><polygon points="32,20 36,32 32,44 28,32" fill="#09070d" stroke="#ef4444" stroke-width="1.4"/>'
    ],
    seraphim_halo: [
      '#fde047', '#38bdf8', '#f43f5e',
      '<ellipse cx="32" cy="18" rx="16" ry="5.5" stroke="#fde047" stroke-width="3" fill="none"/><path d="M12 28 C20 22, 26 26, 30 32 C22 36, 16 35, 12 28 Z" fill="url(#grad)" stroke="#ffffff" stroke-width="1.5"/><path d="M52 28 C44 22, 38 26, 34 32 C42 36, 48 35, 52 28 Z" fill="url(#grad)" stroke="#ffffff" stroke-width="1.5"/><circle cx="32" cy="34" r="5" fill="#fde047" stroke="#ffffff" stroke-width="1.5"/>'
    ],
    dead_weight: [
      '#a855f7', '#78716c', '#4c1d95',
      '<polygon points="16,46 20,24 32,18 44,24 48,46" fill="url(#grad)" stroke="#c4b5fd" stroke-width="2" stroke-linejoin="round"/><path d="M27 18 C27 12, 37 12, 37 18" stroke="#e9d5ff" stroke-width="2.5" fill="none"/><path d="M28 31 L36 39 M36 31 L28 39" stroke="#f43f5e" stroke-width="2.5" stroke-linecap="round"/>'
    ],
    chalk_line: [
      "#38bdf8", "#fef08a", "#0284c7",
      "<line x1=\"14\" y1=\"48\" x2=\"50\" y2=\"16\" stroke=\"#f8fafc\" stroke-width=\"2.6\" stroke-dasharray=\"4 2\" stroke-linecap=\"round\"/><circle cx=\"22\" cy=\"41\" r=\"6\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"1.8\"/><polygon points=\"46,14 53,15 50,22\" fill=\"#fde047\"/><path d=\"M30 24 L34 20 M38 34 L42 30\" stroke=\"#38bdf8\" stroke-width=\"2\" stroke-linecap=\"round\"/>"
    ],
    miner_canary: [
      "#fde047", "#facc15", "#ca8a04",
      "<path d=\"M20 22 A12 12 0 0 1 44 22 V46 H20 Z\" stroke=\"#fde047\" stroke-width=\"2.2\" fill=\"#1c1917\"/><line x1=\"28\" y1=\"12\" x2=\"28\" y2=\"46\" stroke=\"#fde047\" stroke-width=\"1.3\" opacity=\"0.65\"/><line x1=\"36\" y1=\"12\" x2=\"36\" y2=\"46\" stroke=\"#fde047\" stroke-width=\"1.3\" opacity=\"0.65\"/><ellipse cx=\"32\" cy=\"34\" rx=\"6.5\" ry=\"5\" fill=\"url(#grad)\"/><circle cx=\"35\" cy=\"32\" r=\"1.4\" fill=\"#09070d\"/><polygon points=\"38,33 43,34 38,36\" fill=\"#f97316\"/>"
    ],
    flint_striker: [
      "#f97316", "#fde047", "#dc2626",
      "<polygon points=\"16,38 26,22 34,28 24,44\" fill=\"#94a3b8\" stroke=\"#f8fafc\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><polygon points=\"32,24 46,18 48,32 36,36\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M31 33 L26 48 M34 34 L38 49 M36 31 L48 42\" stroke=\"#fde047\" stroke-width=\"2.3\" stroke-linecap=\"round\"/>"
    ],
    piton_spike: [
      "#cbd5e1", "#e2e8f0", "#475569",
      "<polygon points=\"28,16 36,16 33,48 31,48\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><circle cx=\"38\" cy=\"22\" r=\"5.5\" stroke=\"#fbbf24\" stroke-width=\"2.5\" fill=\"none\"/><path d=\"M22 16 H40\" stroke=\"#94a3b8\" stroke-width=\"3\" stroke-linecap=\"round\"/>"
    ],
    copper_diviner: [
      "#fb923c", "#fde047", "#9a3412",
      "<path d=\"M18 48 L32 28 L46 48 M32 28 V14\" stroke=\"url(#grad)\" stroke-width=\"4\" stroke-linecap=\"round\" stroke-linejoin=\"round\" fill=\"none\"/><circle cx=\"32\" cy=\"13\" r=\"3.5\" fill=\"#38bdf8\" stroke=\"#ffffff\" stroke-width=\"1.4\"/><path d=\"M23 18 Q32 10 41 18\" stroke=\"#fde047\" stroke-width=\"1.8\" fill=\"none\"/>"
    ],
    bat_whistle: [
      "#c084fc", "#e879f9", "#581c87",
      "<rect x=\"14\" y=\"27\" width=\"24\" height=\"10\" rx=\"4\" fill=\"url(#grad)\" stroke=\"#f5d0fe\" stroke-width=\"1.8\"/><circle cx=\"20\" cy=\"32\" r=\"2.2\" fill=\"#09070d\"/><path d=\"M41 24 A10 10 0 0 1 41 40 M46 19 A16 16 0 0 1 46 45\" stroke=\"#fde047\" stroke-width=\"2.2\" stroke-linecap=\"round\" fill=\"none\"/>"
    ],
    shale_wedge: [
      "#94a3b8", "#fbbf24", "#334155",
      "<polygon points=\"14,42 50,34 50,46 14,46\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><circle cx=\"32\" cy=\"24\" r=\"7\" fill=\"#2dd4bf\" stroke=\"#ccfbf1\" stroke-width=\"1.6\"/><path d=\"M24 22 L40 26 M38 18 L26 30\" stroke=\"#09070d\" stroke-width=\"2\" stroke-linecap=\"round\"/>"
    ],
    cobweb_spindle: [
      "#a855f7", "#e9d5ff", "#581c87",
      "<line x1=\"32\" y1=\"11\" x2=\"32\" y2=\"53\" stroke=\"#fde047\" stroke-width=\"3\" stroke-linecap=\"round\"/><ellipse cx=\"32\" cy=\"32\" rx=\"10\" ry=\"15\" fill=\"url(#grad)\" stroke=\"#f3e8ff\" stroke-width=\"1.8\"/><path d=\"M14 22 L50 42 M50 22 L14 42\" stroke=\"#e9d5ff\" stroke-width=\"1.4\" opacity=\"0.85\"/>"
    ],
    fool_magnet: [
      "#fbbf24", "#facc15", "#78716c",
      "<path d=\"M18 22 H28 V34 C28 39, 36 39, 36 34 V22 H46 V35 C46 47, 18 47, 18 35 Z\" fill=\"url(#grad)\" stroke=\"#fef9c3\" stroke-width=\"1.8\"/><rect x=\"18\" y=\"16\" width=\"10\" height=\"6\" fill=\"#94a3b8\"/><rect x=\"36\" y=\"16\" width=\"10\" height=\"6\" fill=\"#94a3b8\"/>"
    ],
    lantern_oil: [
      "#f97316", "#fbbf24", "#b91c1c",
      "<path d=\"M16 36 C18 45, 42 45, 48 34 L42 30 H22 Z\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><path d=\"M46 28 C50 22, 46 15, 42 22 C40 25, 43 29, 46 28 Z\" fill=\"#fde047\"/><circle cx=\"20\" cy=\"33\" r=\"4\" stroke=\"#fbbf24\" stroke-width=\"2\" fill=\"none\"/>"
    ],
    seismic_tambourine: [
      "#f59e0b", "#fde047", "#b45309",
      "<circle cx=\"32\" cy=\"32\" r=\"16\" fill=\"#1c1917\" stroke=\"url(#grad)\" stroke-width=\"4\"/><circle cx=\"32\" cy=\"15\" r=\"3\" fill=\"#fef08a\"/><circle cx=\"47\" cy=\"25\" r=\"3\" fill=\"#fef08a\"/><circle cx=\"47\" cy=\"39\" r=\"3\" fill=\"#fef08a\"/><circle cx=\"17\" cy=\"25\" r=\"3\" fill=\"#fef08a\"/><circle cx=\"17\" cy=\"39\" r=\"3\" fill=\"#fef08a\"/>"
    ],
    mushroom_ring: [
      "#2dd4bf", "#5eead4", "#0f766e",
      "<ellipse cx=\"32\" cy=\"40\" rx=\"18\" ry=\"7\" stroke=\"#fde047\" stroke-width=\"2\" stroke-dasharray=\"4 3\" fill=\"none\"/><path d=\"M16 32 C16 24, 28 24, 28 32 Z\" fill=\"url(#grad)\"/><rect x=\"20.5\" y=\"32\" width=\"3\" height=\"7\" fill=\"#fef3c7\"/><path d=\"M36 30 C36 22, 48 22, 48 30 Z\" fill=\"url(#grad)\"/><rect x=\"40.5\" y=\"30\" width=\"3\" height=\"7\" fill=\"#fef3c7\"/><path d=\"M25 24 C25 15, 39 15, 39 24 Z\" fill=\"#fbbf24\"/><rect x=\"30.5\" y=\"24\" width=\"3\" height=\"9\" fill=\"#fef3c7\"/>"
    ],
    slag_ladle: [
      "#fb923c", "#fde047", "#c2410c",
      "<line x1=\"14\" y1=\"18\" x2=\"34\" y2=\"32\" stroke=\"#94a3b8\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><path d=\"M28 32 H48 C48 43, 28 43, 28 32 Z\" fill=\"#475569\" stroke=\"#e2e8f0\" stroke-width=\"1.8\"/><path d=\"M38 38 C36 44, 42 49, 38 52\" stroke=\"url(#grad)\" stroke-width=\"4\" stroke-linecap=\"round\" fill=\"none\"/>"
    ],
    grappling_hook: [
      "#38bdf8", "#fbbf24", "#0369a1",
      "<line x1=\"32\" y1=\"12\" x2=\"32\" y2=\"38\" stroke=\"#fde047\" stroke-width=\"3\" stroke-dasharray=\"3 2\"/><path d=\"M32 38 C24 44, 18 38, 20 30 M32 38 C40 44, 46 38, 44 30 M32 38 V48\" stroke=\"url(#grad)\" stroke-width=\"3.2\" stroke-linecap=\"round\" fill=\"none\"/><circle cx=\"32\" cy=\"14\" r=\"3.5\" fill=\"#fbbf24\"/>"
    ],
    prism_lens: [
      "#38bdf8", "#e879f9", "#0284c7",
      "<polygon points=\"32,14 48,44 16,44\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"2\" stroke-linejoin=\"round\"/><line x1=\"10\" y1=\"30\" x2=\"24\" y2=\"30\" stroke=\"#fef08a\" stroke-width=\"2.5\"/><line x1=\"40\" y1=\"27\" x2=\"54\" y2=\"22\" stroke=\"#f43f5e\" stroke-width=\"2\"/><line x1=\"41\" y1=\"31\" x2=\"54\" y2=\"31\" stroke=\"#4ade80\" stroke-width=\"2\"/><line x1=\"42\" y1=\"35\" x2=\"54\" y2=\"40\" stroke=\"#38bdf8\" stroke-width=\"2\"/>"
    ],
    centrifuge_drum: [
      "#fbbf24", "#94a3b8", "#b45309",
      "<ellipse cx=\"32\" cy=\"32\" rx=\"16\" ry=\"12\" fill=\"#1e293b\" stroke=\"url(#grad)\" stroke-width=\"2.5\"/><path d=\"M20 32 C24 24, 40 24, 44 32\" stroke=\"#38bdf8\" stroke-width=\"2.2\" fill=\"none\"/><circle cx=\"26\" cy=\"33\" r=\"3.5\" fill=\"#fbbf24\"/><circle cx=\"39\" cy=\"31\" r=\"3.5\" fill=\"#94a3b8\"/>"
    ],
    leech_jar: [
      "#f43f5e", "#fb7185", "#881337",
      "<rect x=\"23\" y=\"13\" width=\"18\" height=\"5\" rx=\"1.5\" fill=\"#d97706\"/><rect x=\"19\" y=\"18\" width=\"26\" height=\"32\" rx=\"5\" fill=\"#1f1218\" stroke=\"url(#grad)\" stroke-width=\"2.2\"/><path d=\"M25 28 C29 24, 33 34, 38 29\" stroke=\"#f43f5e\" stroke-width=\"3.5\" stroke-linecap=\"round\" fill=\"none\"/><path d=\"M26 40 C31 36, 35 44, 40 39\" stroke=\"#fb7185\" stroke-width=\"3.5\" stroke-linecap=\"round\" fill=\"none\"/>"
    ],
    powder_charge: [
      "#ef4444", "#f97316", "#991b1b",
      "<rect x=\"18\" y=\"22\" width=\"8\" height=\"24\" rx=\"2\" fill=\"url(#grad)\" stroke=\"#fecaca\" stroke-width=\"1.4\"/><rect x=\"28\" y=\"22\" width=\"8\" height=\"24\" rx=\"2\" fill=\"url(#grad)\" stroke=\"#fecaca\" stroke-width=\"1.4\"/><rect x=\"38\" y=\"22\" width=\"8\" height=\"24\" rx=\"2\" fill=\"url(#grad)\" stroke=\"#fecaca\" stroke-width=\"1.4\"/><line x1=\"16\" y1=\"34\" x2=\"48\" y2=\"34\" stroke=\"#fde047\" stroke-width=\"2.8\"/><path d=\"M32 22 Q34 14 41 13\" stroke=\"#fef08a\" stroke-width=\"2.2\" fill=\"none\"/><circle cx=\"42\" cy=\"13\" r=\"3\" fill=\"#fde047\"/>"
    ],
    mirror_shard: [
      "#e2e8f0", "#38bdf8", "#64748b",
      "<polygon points=\"20,14 44,18 48,48 16,44\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"2\" stroke-linejoin=\"round\"/><line x1=\"24\" y1=\"22\" x2=\"38\" y2=\"40\" stroke=\"#ffffff\" stroke-width=\"2\" opacity=\"0.85\"/><path d=\"M12 32 H20 M44 32 H52\" stroke=\"#fde047\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>"
    ],
    gold_pan: [
      "#fde047", "#f59e0b", "#78350f",
      "<ellipse cx=\"32\" cy=\"34\" rx=\"19\" ry=\"10\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"2\"/><ellipse cx=\"32\" cy=\"32\" rx=\"13\" ry=\"6\" fill=\"#0f172a\"/><circle cx=\"28\" cy=\"32\" r=\"2.6\" fill=\"#fde047\"/><circle cx=\"35\" cy=\"34\" r=\"2.2\" fill=\"#fde047\"/><circle cx=\"33\" cy=\"29\" r=\"1.9\" fill=\"#fde047\"/>"
    ],
    tesla_pylon: [
      "#38bdf8", "#fde047", "#0284c7",
      "<line x1=\"32\" y1=\"18\" x2=\"32\" y2=\"50\" stroke=\"#f59e0b\" stroke-width=\"4\"/><ellipse cx=\"32\" cy=\"22\" rx=\"11\" ry=\"3.5\" stroke=\"#38bdf8\" stroke-width=\"2\" fill=\"none\"/><ellipse cx=\"32\" cy=\"30\" rx=\"8\" ry=\"2.8\" stroke=\"#38bdf8\" stroke-width=\"2\" fill=\"none\"/><circle cx=\"32\" cy=\"15\" r=\"4.5\" fill=\"url(#grad)\"/><polyline points=\"16,24 25,18 22,28 31,20\" stroke=\"#fef08a\" stroke-width=\"2\" fill=\"none\"/><polyline points=\"48,24 39,18 42,28 33,20\" stroke=\"#fef08a\" stroke-width=\"2\" fill=\"none\"/>"
    ],
    sandworm_lure: [
      "#f97316", "#fbbf24", "#7c2d12",
      "<path d=\"M16 46 C18 24, 46 24, 48 46\" stroke=\"url(#grad)\" stroke-width=\"8\" stroke-linecap=\"round\" fill=\"none\"/><circle cx=\"32\" cy=\"28\" r=\"6\" fill=\"#09070d\" stroke=\"#fde047\" stroke-width=\"1.8\"/><polygon points=\"29,24 31,28 27,28\" fill=\"#ffffff\"/><polygon points=\"35,24 33,28 37,28\" fill=\"#ffffff\"/>"
    ],
    astral_compass: [
      "#fde047", "#38bdf8", "#b45309",
      "<circle cx=\"32\" cy=\"32\" r=\"17\" stroke=\"#fde047\" stroke-width=\"2.4\" fill=\"none\"/><ellipse cx=\"32\" cy=\"32\" rx=\"17\" ry=\"7\" stroke=\"#38bdf8\" stroke-width=\"1.8\" transform=\"rotate(-30 32 32)\" fill=\"none\"/><polygon points=\"32,16 36,28 48,32 36,36 32,48 28,36 16,32 28,28\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"1.2\"/>"
    ],
    vampiric_siphon: [
      "#f43f5e", "#e11d48", "#4c0519",
      "<polygon points=\"32,12 46,32 32,52 18,32\" fill=\"url(#grad)\" stroke=\"#fecdd3\" stroke-width=\"2\" stroke-linejoin=\"round\"/><circle cx=\"32\" cy=\"32\" r=\"5.5\" fill=\"#fbbf24\" stroke=\"#ffffff\" stroke-width=\"1.5\"/><path d=\"M12 24 C18 18, 22 24, 24 28 M52 24 C46 18, 42 24, 40 28\" stroke=\"#fda4af\" stroke-width=\"2.2\" stroke-linecap=\"round\" fill=\"none\"/>"
    ],
    tectonic_press: [
      "#f59e0b", "#cbd5e1", "#475569",
      "<rect x=\"14\" y=\"28\" width=\"10\" height=\"16\" rx=\"2\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"1.5\"/><rect x=\"27\" y=\"24\" width=\"10\" height=\"20\" rx=\"2\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"1.5\"/><rect x=\"40\" y=\"28\" width=\"10\" height=\"16\" rx=\"2\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"1.5\"/><line x1=\"19\" y1=\"13\" x2=\"19\" y2=\"28\" stroke=\"#fbbf24\" stroke-width=\"3\"/><line x1=\"32\" y1=\"13\" x2=\"32\" y2=\"24\" stroke=\"#fbbf24\" stroke-width=\"3\"/><line x1=\"45\" y1=\"13\" x2=\"45\" y2=\"28\" stroke=\"#fbbf24\" stroke-width=\"3\"/>"
    ],
    twin_eclipse: [
      "#fde047", "#a855f7", "#d97706",
      "<circle cx=\"24\" cy=\"32\" r=\"11\" fill=\"#fbbf24\" stroke=\"#fef9c3\" stroke-width=\"2\"/><circle cx=\"40\" cy=\"32\" r=\"11\" fill=\"#1e1b24\" stroke=\"#fde047\" stroke-width=\"2.2\"/><path d=\"M36 22 A11 11 0 0 1 36 42\" stroke=\"#c084fc\" stroke-width=\"2\" fill=\"none\"/>"
    ],
    chronos_rewind: [
      "#2dd4bf", "#fde047", "#0f766e",
      "<polygon points=\"18,14 46,14 34,32 46,50 18,50 30,32\" fill=\"url(#grad)\" stroke=\"#fef9c3\" stroke-width=\"2\" stroke-linejoin=\"round\"/><line x1=\"14\" y1=\"28\" x2=\"50\" y2=\"36\" stroke=\"#f43f5e\" stroke-width=\"2.8\" stroke-linecap=\"round\"/>"
    ],
    philosopher_stone: [
      "#f43f5e", "#fde047", "#9f1239",
      "<circle cx=\"32\" cy=\"32\" r=\"18\" stroke=\"#fde047\" stroke-width=\"1.8\" fill=\"none\"/><polygon points=\"32,15 49,43 15,43\" stroke=\"#fde047\" stroke-width=\"1.6\" fill=\"none\"/><polygon points=\"32,20 42,33 32,46 22,33\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"1.8\"/>"
    ],
    void_singularity: [
      "#a855f7", "#38bdf8", "#09070d",
      "<ellipse cx=\"32\" cy=\"32\" rx=\"20\" ry=\"8\" stroke=\"#38bdf8\" stroke-width=\"2.4\" transform=\"rotate(-20 32 32)\" fill=\"none\"/><circle cx=\"32\" cy=\"32\" r=\"9.5\" fill=\"#09070d\" stroke=\"#fde047\" stroke-width=\"2.4\"/><path d=\"M12 22 L21 27 M52 42 L43 37\" stroke=\"#fbbf24\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>"
    ],
    ophanim_wheel: [
      "#fde047", "#f97316", "#b91c1c",
      "<ellipse cx=\"32\" cy=\"32\" rx=\"18\" ry=\"8\" stroke=\"url(#grad)\" stroke-width=\"3.2\" transform=\"rotate(35 32 32)\" fill=\"none\"/><ellipse cx=\"32\" cy=\"32\" rx=\"18\" ry=\"8\" stroke=\"url(#grad)\" stroke-width=\"3.2\" transform=\"rotate(-35 32 32)\" fill=\"none\"/><circle cx=\"32\" cy=\"32\" r=\"5\" fill=\"#38bdf8\" stroke=\"#ffffff\" stroke-width=\"1.6\"/>"
    ],
    ragnarok_anvil: [
      "#fbbf24", "#f43f5e", "#78350f",
      "<rect x=\"16\" y=\"16\" width=\"32\" height=\"16\" rx=\"3\" fill=\"url(#grad)\" stroke=\"#fef08a\" stroke-width=\"2.2\"/><line x1=\"32\" y1=\"32\" x2=\"32\" y2=\"52\" stroke=\"#fde047\" stroke-width=\"4.5\" stroke-linecap=\"round\"/><polygon points=\"28,20 36,20 32,28\" fill=\"#fef08a\"/>"
    ]
  },

  reserves: {
    fools_penny: [
      '#facc15', '#eab308', '#a16207',
      '<circle cx="32" cy="32" r="18" fill="url(#grad)" stroke="#fef08a" stroke-width="2.2"/><circle cx="32" cy="32" r="13" stroke="#713f12" stroke-width="1.5" stroke-dasharray="4 2" fill="none"/><polyline points="28,15 34,27 29,34 36,48" stroke="#422006" stroke-width="2.2" fill="none"/><text x="32" y="37" text-anchor="middle" fill="#fef9c3" font-family="monospace" font-weight="bold" font-size="15">&#162;</text>'
    ],
    loaded_die: [
      '#fde047', '#fef3c7', '#b45309',
      '<rect x="16" y="16" width="32" height="32" rx="7" fill="url(#grad)" stroke="#ffffff" stroke-width="2"/><circle cx="24" cy="24" r="2.8" fill="#1c1917"/><circle cx="40" cy="24" r="2.8" fill="#1c1917"/><circle cx="24" cy="40" r="2.8" fill="#1c1917"/><circle cx="40" cy="40" r="2.8" fill="#1c1917"/><circle cx="32" cy="32" r="3.4" fill="#dc2626"/>'
    ],
    anvil: [
      '#cbd5e1', '#94a3b8', '#334155',
      '<path d="M14 24 H46 C50 24, 52 28, 46 31 H38 L42 44 H22 L26 31 H18 C14 30, 12 27, 14 24 Z" fill="url(#grad)" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round"/><rect x="18" y="44" width="28" height="5" rx="1.5" fill="#475569" stroke="#e2e8f0" stroke-width="1.5"/><path d="M26 16 L32 22 L38 16" stroke="#fbbf24" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
    ],
    cave_bat: [
      '#e879f9', '#c084fc', '#581c87',
      '<path d="M10 26 C16 20, 23 23, 27 28 L32 22 L37 28 C41 23, 48 20, 54 26 C49 33, 44 33, 41 38 C37 35, 34 37, 32 43 C30 37, 27 35, 23 38 C20 33, 15 33, 10 26 Z" fill="url(#grad)" stroke="#f5d0fe" stroke-width="1.8" stroke-linejoin="round"/><circle cx="29" cy="29" r="1.5" fill="#fde047"/><circle cx="35" cy="29" r="1.5" fill="#fde047"/>'
    ],

    jalapeno_bomb: [
      '#f97316', '#ef4444', '#b91c1c',
      '<path d="M24 22 C20 30, 23 44, 34 49 C42 52, 46 45, 43 38 C39 31, 34 22, 24 22 Z" fill="url(#grad)" stroke="#fecaca" stroke-width="1.8"/><path d="M24 22 C22 17, 26 14, 31 15" stroke="#4ade80" stroke-width="3" stroke-linecap="round" fill="none"/><circle cx="34" cy="14" r="3" fill="#fde047"/><path d="M34 9 V19 M29 14 H39" stroke="#f97316" stroke-width="1.8" stroke-linecap="round"/>'
    ],
    acid_slug: [
      '#a3e635', '#4ade80', '#15803d',
      '<path d="M14 40 C14 26, 30 22, 38 30 C42 34, 46 32, 48 26 C51 34, 48 44, 38 44 H18 C15 44, 14 42, 14 40 Z" fill="url(#grad)" stroke="#ecfccb" stroke-width="2"/><line x1="22" y1="26" x2="19" y2="18" stroke="#a3e635" stroke-width="2.5" stroke-linecap="round"/><line x1="28" y1="25" x2="28" y2="17" stroke="#a3e635" stroke-width="2.5" stroke-linecap="round"/><circle cx="19" cy="17" r="2" fill="#fde047"/><circle cx="28" cy="16" r="2" fill="#fde047"/>'
    ],
    parasite_egg: [
      '#c084fc', '#a855f7', '#4c1d95',
      '<ellipse cx="32" cy="34" rx="14" ry="17" fill="url(#grad)" stroke="#f3e8ff" stroke-width="2"/><polyline points="22,30 29,35 34,29 42,34" stroke="#fde047" stroke-width="2" fill="none"/><circle cx="28" cy="41" r="2.5" fill="#fde047"/><circle cx="36" cy="24" r="2" fill="#fde047"/>'
    ],
    powder_keg: [
      '#f97316', '#b45309', '#451a03',
      '<rect x="18" y="18" width="28" height="30" rx="6" fill="url(#grad)" stroke="#fed7aa" stroke-width="2"/><line x1="18" y1="26" x2="46" y2="26" stroke="#94a3b8" stroke-width="3"/><line x1="18" y1="40" x2="46" y2="40" stroke="#94a3b8" stroke-width="3"/><path d="M32 18 V12 L38 10" stroke="#fde047" stroke-width="2.5" stroke-linecap="round" fill="none"/><circle cx="39" cy="10" r="2.5" fill="#ef4444"/>'
    ],
    quicksilver_glob: [
      '#38bdf8', '#e2e8f0', '#475569',
      '<path d="M32 12 C42 26, 46 33, 46 40 C46 48, 39 52, 32 52 C25 52, 18 48, 18 40 C18 33, 22 26, 32 12 Z" fill="url(#grad)" stroke="#ffffff" stroke-width="2"/><ellipse cx="27" cy="36" rx="3" ry="6" fill="#ffffff" opacity="0.7"/>'
    ],
    midas_eye: [
      '#fde047', '#facc15', '#b45309',
      '<path d="M12 32 C20 19, 44 19, 52 32 C44 45, 20 45, 12 32 Z" fill="url(#grad)" stroke="#fef9c3" stroke-width="2.2" stroke-linejoin="round"/><circle cx="32" cy="32" r="7.5" fill="#1c1917" stroke="#fde047" stroke-width="1.8"/><polygon points="32,27 36,32 32,37 28,32" fill="#38bdf8"/><path d="M32 13 V17 M32 47 V51 M19 18 L22 21 M45 18 L42 21" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>'
    ],
    eclipse_idol: [
      '#fde047', '#a855f7', '#09070d',
      '<circle cx="32" cy="32" r="15" fill="#09070d" stroke="#fde047" stroke-width="3"/><path d="M32 11 V15 M32 49 V53 M11 32 H15 M49 32 H53 M17 17 L20 20 M47 47 L44 44 M47 17 L44 20 M17 47 L20 44" stroke="#f59e0b" stroke-width="2.2" stroke-linecap="round"/><circle cx="32" cy="32" r="6" stroke="#c084fc" stroke-width="1.5" fill="none"/>'
    ]
  },

  gambits: {
    shrinking_shroom: [
      '#84cc16', '#a3e635', '#15803d',
      '<path d="M16 32 C16 18, 48 18, 48 32 Z" fill="url(#grad)" stroke="#ecfccb" stroke-width="2" stroke-linejoin="round"/><path d="M27 32 V46 C27 49, 37 49, 37 46 V32" fill="#fef3c7" stroke="#d97706" stroke-width="1.8"/><circle cx="25" cy="25" r="2.8" fill="#fef08a"/><circle cx="36" cy="23" r="2.2" fill="#fef08a"/><circle cx="41" cy="28" r="1.8" fill="#fef08a"/>'
    ],
    lucky_rabbit_paw: [
      '#fde047', '#fcd34d', '#b45309',
      '<ellipse cx="32" cy="36" rx="10" ry="12" fill="url(#grad)" stroke="#fef9c3" stroke-width="2"/><circle cx="22" cy="22" r="3.5" fill="url(#grad)" stroke="#fef9c3" stroke-width="1.5"/><circle cx="29" cy="18" r="3.5" fill="url(#grad)" stroke="#fef9c3" stroke-width="1.5"/><circle cx="36" cy="18" r="3.5" fill="url(#grad)" stroke="#fef9c3" stroke-width="1.5"/><circle cx="43" cy="22" r="3.5" fill="url(#grad)" stroke="#fef9c3" stroke-width="1.5"/>'
    ],
    butter_crust: [
      '#fde047', '#fbbf24', '#d97706',
      '<path d="M18 18 C28 14, 42 18, 48 28 L20 48 Z" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/><path d="M16 17 C28 12, 44 16, 50 28" stroke="#b45309" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="31" cy="29" r="3.2" fill="#dc2626"/><circle cx="26" cy="37" r="2.6" fill="#dc2626"/><circle cx="37" cy="34" r="2.4" fill="#fef08a"/>'
    ],
    amber_flea: [
      '#f59e0b', '#fde047', '#92400e',
      '<polygon points="32,12 48,26 42,48 22,48 16,26" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/><ellipse cx="32" cy="32" rx="6" ry="8" fill="#451a03"/><path d="M24 28 L19 25 M24 34 L18 35 M40 28 L45 25 M40 34 L46 35" stroke="#451a03" stroke-width="2" stroke-linecap="round"/>'
    ],
    plumb_bob: [
      '#fbbf24', '#38bdf8', '#b45309',
      '<line x1="32" y1="10" x2="32" y2="22" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/><polygon points="20,22 44,22 32,50" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="29" r="3.5" fill="#0f172a"/>'
    ],
    dali_clock: [
      '#2dd4bf', '#38bdf8', '#fbbf24',
      '<path d="M18 24 C18 15, 46 15, 46 25 C46 33, 41 37, 42 45 C43 50, 32 52, 28 47 C25 43, 27 36, 21 33 C17 31, 18 27, 18 24 Z" fill="url(#grad)" stroke="#fef9c3" stroke-width="2"/><polyline points="32,22 32,31 39,35" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="32" cy="31" r="2" fill="#0f172a"/>'
    ],
    echo_bell: [
      '#fde047', '#fbbf24', '#b45309',
      '<path d="M32 14 C23 14, 19 22, 19 33 L15 41 H49 L45 33 C45 22, 41 14, 32 14 Z" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="45" r="4" fill="#fde047"/><path d="M12 24 C9 29, 9 35, 12 40 M52 24 C55 29, 55 35, 52 40" stroke="#2dd4bf" stroke-width="2.2" stroke-linecap="round" fill="none"/>'
    ],
    coaster_apex: [
      '#38bdf8', '#2dd4bf', '#0284c7',
      '<path d="M12 46 Q32 10 52 46" stroke="url(#grad)" stroke-width="3.5" stroke-linecap="round" fill="none"/><line x1="22" y1="31" x2="22" y2="48" stroke="#64748b" stroke-width="2"/><line x1="32" y1="24" x2="32" y2="48" stroke="#64748b" stroke-width="2"/><line x1="42" y1="31" x2="42" y2="48" stroke="#64748b" stroke-width="2"/><rect x="25" y="15" width="14" height="8" rx="3" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.5"/>'
    ],
    copper_retort: [
      '#fb923c', '#f59e0b', '#9a3412',
      '<circle cx="26" cy="36" r="11" fill="url(#grad)" stroke="#ffedd5" stroke-width="2"/><path d="M26 25 C26 16, 42 16, 48 28" stroke="url(#grad)" stroke-width="4.5" stroke-linecap="round" fill="none"/><circle cx="49" cy="34" r="3" fill="#2dd4bf"/>'
    ],
    obsidian_cat: [
      '#fbbf24', '#a855f7', '#1e1b24',
      '<polygon points="18,28 18,14 27,22 37,22 46,14 46,28 43,45 21,45" fill="url(#grad)" stroke="#fbbf24" stroke-width="2" stroke-linejoin="round"/><polygon points="23,31 29,31 26,35" fill="#fde047"/><polygon points="35,31 41,31 38,35" fill="#fde047"/><polygon points="30,38 34,38 32,41" fill="#f43f5e"/>'
    ],
    jalapeno_overdrive: [
      '#fb7185', '#f43f5e', '#f97316',
      '<circle cx="32" cy="32" r="17" fill="url(#grad)" stroke="#fde047" stroke-width="2"/><circle cx="26" cy="26" r="3" fill="#7f1d1d"/><circle cx="38" cy="28" r="2.5" fill="#7f1d1d"/><circle cx="30" cy="38" r="3" fill="#7f1d1d"/><path d="M38 36 C42 36, 44 41, 39 44" stroke="#4ade80" stroke-width="3" stroke-linecap="round" fill="none"/>'
    ],
    jeweler_loupe: [
      '#2dd4bf', '#fde047', '#0f766e',
      '<circle cx="28" cy="28" r="12" fill="#0f172a" stroke="url(#grad)" stroke-width="3.5"/><path d="M37 37 L48 48" stroke="#fbbf24" stroke-width="4.5" stroke-linecap="round"/><polygon points="28,21 34,28 28,35 22,28" fill="#2dd4bf"/>'
    ],
    crimson_chalice: [
      '#f43f5e', '#fbbf24', '#881337',
      '<path d="M20 16 H44 C44 30, 36 34, 32 34 C28 34, 20 30, 20 16 Z" fill="url(#grad)" stroke="#fef08a" stroke-width="2"/><line x1="32" y1="34" x2="32" y2="48" stroke="#fbbf24" stroke-width="3.5"/><line x1="22" y1="48" x2="42" y2="48" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/>'
    ],
    flywheel_coil: [
      '#38bdf8', '#fbbf24', '#0284c7',
      '<circle cx="32" cy="32" r="16" stroke="url(#grad)" stroke-width="4" stroke-dasharray="7 3" fill="none"/><circle cx="32" cy="32" r="6" fill="#fbbf24" stroke="#ffffff" stroke-width="1.5"/><path d="M32 16 V26 M32 38 V48 M16 32 H26 M38 32 H48" stroke="#38bdf8" stroke-width="2.5"/>'
    ],
    sacred_heart_prism: [
      '#fde047', '#f43f5e', '#f59e0b',
      '<path d="M32 49 C32 49, 14 37, 14 24 C14 17, 20 14, 26 16 C29 17, 31 20, 32 22 C33 20, 35 17, 38 16 C44 14, 50 17, 50 24 C50 37, 32 49, 32 49 Z" fill="url(#grad)" stroke="#fef08a" stroke-width="2" stroke-linejoin="round"/><polygon points="32,23 39,32 32,41 25,32" fill="#38bdf8" stroke="#ffffff" stroke-width="1.2"/>'
    ],
    alkahest_vial: [
      '#a3e635', '#2dd4bf', '#3b0764',
      '<rect x="27" y="12" width="10" height="5" rx="1.5" fill="#fbbf24"/><polygon points="27,17 37,17 45,34 39,50 25,50 19,34" fill="url(#grad)" stroke="#ecfccb" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="36" r="4.5" fill="#fde047"/>'
    ],
    miner_helmet: [
      "#fde047", "#f59e0b", "#78350f",
      "<path d=\"M14 38 C14 21, 50 21, 50 38 Z\" fill=\"url(#grad)\" stroke=\"#fef3c7\" stroke-width=\"2\"/><path d=\"M11 38 H53\" stroke=\"#fbbf24\" stroke-width=\"3.5\" stroke-linecap=\"round\"/><circle cx=\"32\" cy=\"26\" r=\"5\" fill=\"#fef08a\" stroke=\"#09070d\" stroke-width=\"1.5\"/>"
    ],
    tin_lunchbox: [
      "#94a3b8", "#cbd5e1", "#475569",
      "<rect x=\"15\" y=\"23\" width=\"34\" height=\"24\" rx=\"4\" fill=\"url(#grad)\" stroke=\"#f8fafc\" stroke-width=\"2\"/><path d=\"M25 23 V18 C25 15, 39 15, 39 18 V23\" stroke=\"#fbbf24\" stroke-width=\"2.5\" fill=\"none\"/><line x1=\"15\" y1=\"33\" x2=\"49\" y2=\"33\" stroke=\"#334155\" stroke-width=\"2\"/><circle cx=\"32\" cy=\"33\" r=\"3\" fill=\"#fbbf24\"/>"
    ],
    lodestone_ring: [
      "#38bdf8", "#cbd5e1", "#0369a1",
      "<circle cx=\"32\" cy=\"35\" r=\"12\" stroke=\"url(#grad)\" stroke-width=\"4.5\" fill=\"none\"/><polygon points=\"25,21 39,21 35,14 29,14\" fill=\"#f43f5e\" stroke=\"#ffffff\" stroke-width=\"1.5\"/>"
    ],
    chalk_pouch: [
      "#fb923c", "#f97316", "#7c2d12",
      "<path d=\"M21 20 H43 L46 44 C46 48, 41 50, 32 50 C23 50, 18 48, 18 44 Z\" fill=\"url(#grad)\" stroke=\"#ffedd5\" stroke-width=\"2\"/><ellipse cx=\"32\" cy=\"20\" rx=\"11\" ry=\"3.5\" fill=\"#f8fafc\"/><path d=\"M43 24 C49 24, 49 32, 44 33\" stroke=\"#fde047\" stroke-width=\"2.2\" fill=\"none\"/>"
    ],
    spore_filter: [
      "#a3e635", "#4ade80", "#334155",
      "<path d=\"M20 26 C20 18, 44 18, 44 26 L47 40 C47 45, 17 45, 17 40 Z\" fill=\"url(#grad)\" stroke=\"#ecfccb\" stroke-width=\"2\"/><circle cx=\"24\" cy=\"37\" r=\"5.5\" fill=\"#1e293b\" stroke=\"#fde047\" stroke-width=\"1.8\"/><circle cx=\"40\" cy=\"37\" r=\"5.5\" fill=\"#1e293b\" stroke=\"#fde047\" stroke-width=\"1.8\"/>"
    ],
    brass_sextant: [
      "#fbbf24", "#fde047", "#92400e",
      "<path d=\"M16 18 L46 18 L16 48 Z\" stroke=\"url(#grad)\" stroke-width=\"3\" fill=\"none\" stroke-linejoin=\"round\"/><path d=\"M40 18 A24 24 0 0 1 16 42\" stroke=\"#38bdf8\" stroke-width=\"2.5\" fill=\"none\"/><line x1=\"16\" y1=\"18\" x2=\"42\" y2=\"42\" stroke=\"#fde047\" stroke-width=\"2.5\" stroke-linecap=\"round\"/>"
    ],
    smuggler_dice: [
      "#e879f9", "#fde047", "#6b21a8",
      "<rect x=\"14\" y=\"20\" width=\"17\" height=\"17\" rx=\"3.5\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"1.8\"/><circle cx=\"22.5\" cy=\"28.5\" r=\"2.2\" fill=\"#09070d\"/><rect x=\"33\" y=\"27\" width=\"17\" height=\"17\" rx=\"3.5\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"1.8\"/><circle cx=\"38\" cy=\"32\" r=\"1.8\" fill=\"#09070d\"/><circle cx=\"45\" cy=\"39\" r=\"1.8\" fill=\"#09070d\"/>"
    ],
    spider_brooch: [
      "#a855f7", "#f43f5e", "#3b0764",
      "<ellipse cx=\"32\" cy=\"35\" rx=\"7\" ry=\"9\" fill=\"url(#grad)\" stroke=\"#f5d0fe\" stroke-width=\"1.8\"/><circle cx=\"32\" cy=\"23\" r=\"4.5\" fill=\"#1e1b24\" stroke=\"#f5d0fe\" stroke-width=\"1.5\"/><path d=\"M25 28 L14 20 M25 33 L12 33 M25 38 L15 46 M39 28 L50 20 M39 33 L52 33 M39 38 L49 46\" stroke=\"#e9d5ff\" stroke-width=\"2\" stroke-linecap=\"round\"/>"
    ],
    quicksilver_hourglass: [
      "#38bdf8", "#e2e8f0", "#0284c7",
      "<path d=\"M20 14 H44 M20 50 H44\" stroke=\"#fbbf24\" stroke-width=\"3\" stroke-linecap=\"round\"/><polygon points=\"22,17 42,17 34,32 42,47 22,47 30,32\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"1.8\" stroke-linejoin=\"round\"/><circle cx=\"32\" cy=\"41\" r=\"3.5\" fill=\"#38bdf8\"/>"
    ],
    blast_goggles: [
      "#f97316", "#38bdf8", "#7c2d12",
      "<path d=\"M11 32 H53\" stroke=\"#78350f\" stroke-width=\"4\"/><circle cx=\"23\" cy=\"32\" r=\"9\" fill=\"url(#grad)\" stroke=\"#fbbf24\" stroke-width=\"2.8\"/><circle cx=\"41\" cy=\"32\" r=\"9\" fill=\"url(#grad)\" stroke=\"#fbbf24\" stroke-width=\"2.8\"/>"
    ],
    gilded_pickaxe_head: [
      "#fde047", "#fbbf24", "#b45309",
      "<path d=\"M14 26 C26 14, 38 14, 50 26 C40 23, 24 23, 14 26 Z\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"2\" stroke-linejoin=\"round\"/><rect x=\"29\" y=\"18\" width=\"6\" height=\"28\" rx=\"2\" fill=\"#92400e\" stroke=\"#fde047\" stroke-width=\"1.5\"/>"
    ],
    void_prism_monocle: [
      "#c084fc", "#38bdf8", "#4c1d95",
      "<circle cx=\"30\" cy=\"30\" r=\"14\" fill=\"url(#grad)\" stroke=\"#fde047\" stroke-width=\"2.6\"/><path d=\"M42 36 C48 40, 48 48, 42 52\" stroke=\"#fde047\" stroke-width=\"2.2\" fill=\"none\"/><polygon points=\"30,21 35,30 30,39 25,30\" fill=\"#ffffff\"/>"
    ],
    blood_anvil_crest: [
      "#f43f5e", "#94a3b8", "#7f1d1d",
      "<path d=\"M16 14 H48 V32 C48 44, 32 52, 32 52 C32 52, 16 44, 16 32 Z\" fill=\"url(#grad)\" stroke=\"#fecdd3\" stroke-width=\"2.2\"/><path d=\"M24 26 H40 L37 38 H27 Z\" fill=\"#09070d\" stroke=\"#fde047\" stroke-width=\"1.5\"/>"
    ],
    ouroboros_signet: [
      "#4ade80", "#fde047", "#065f46",
      "<circle cx=\"32\" cy=\"32\" r=\"16\" stroke=\"url(#grad)\" stroke-width=\"5\" stroke-dasharray=\"84 12\" fill=\"none\"/><polygon points=\"44,18 52,24 42,27\" fill=\"#fde047\"/><polygon points=\"32,24 38,32 32,40 26,32\" fill=\"#38bdf8\"/>"
    ],
    phoenix_cinder: [
      "#fb923c", "#fde047", "#dc2626",
      "<path d=\"M32 11 C40 20, 49 24, 46 38 C43 47, 36 52, 32 52 C28 52, 21 47, 18 38 C15 24, 24 20, 32 11 Z\" fill=\"url(#grad)\" stroke=\"#fef08a\" stroke-width=\"2\"/><path d=\"M22 30 L12 24 M42 30 L52 24\" stroke=\"#fde047\" stroke-width=\"2.8\" stroke-linecap=\"round\"/>"
    ],
    crown_of_magnificence: [
      "#fde047", "#f59e0b", "#7e22ce",
      "<polygon points=\"14,44 16,22 25,31 32,16 39,31 48,22 50,44\" fill=\"url(#grad)\" stroke=\"#ffffff\" stroke-width=\"2\" stroke-linejoin=\"round\"/><circle cx=\"32\" cy=\"35\" r=\"3.2\" fill=\"#38bdf8\"/><circle cx=\"22\" cy=\"37\" r=\"2.4\" fill=\"#f43f5e\"/><circle cx=\"42\" cy=\"37\" r=\"2.4\" fill=\"#4ade80\"/>"
    ]
  },

  bosses: {
    sentinel: [
      '#f59e0b', '#fbbf24', '#b45309',
      '<path d="M18 16 H46 V32 C46 43, 32 50, 32 50 C32 50, 18 43, 18 32 Z" fill="url(#grad)" stroke="#fef3c7" stroke-width="2.2" stroke-linejoin="round"/><line x1="32" y1="16" x2="32" y2="49" stroke="#78350f" stroke-width="2"/><polygon points="32,24 37,31 32,38 27,31" fill="#2dd4bf" stroke="#ccfbf1" stroke-width="1.2"/>'
    ],
    spore_queen: [
      '#a3e635', '#84cc16', '#15803d',
      '<path d="M14 34 C14 19, 50 19, 50 34 Z" fill="url(#grad)" stroke="#ecfccb" stroke-width="2"/><polygon points="22,22 26,13 32,20 38,13 42,22" fill="#fbbf24" stroke="#fef08a" stroke-width="1.5" stroke-linejoin="round"/><path d="M25 34 V47 H39 V34" fill="#365314" stroke="#a3e635" stroke-width="1.8"/><circle cx="29" cy="40" r="2" fill="#fde047"/><circle cx="35" cy="40" r="2" fill="#fde047"/>'
    ],
    chronos_dali: [
      '#fde047', '#38bdf8', '#a855f7',
      '<polygon points="20,14 44,14 35,31 44,48 20,48 29,31" fill="url(#grad)" stroke="#fef08a" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="31" r="4" fill="#fbbf24"/>'
    ],
    petrifier_archon: [
      '#f43f5e', '#a8a29e', '#44403c',
      '<polygon points="22,14 42,14 46,48 18,48" fill="url(#grad)" stroke="#e7e5e4" stroke-width="2" stroke-linejoin="round"/><polygon points="23,27 30,29 24,33" fill="#f43f5e"/><polygon points="41,27 34,29 40,33" fill="#f43f5e"/><line x1="26" y1="41" x2="38" y2="41" stroke="#1c1917" stroke-width="3" stroke-linecap="round"/>'
    ],
    mirror_virtuoso: [
      '#e879f9', '#2dd4bf', '#f59e0b',
      '<path d="M32 14 C21 14, 16 23, 18 35 C20 44, 27 49, 32 49 V14 Z" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.8"/><path d="M32 14 C43 14, 48 23, 46 35 C44 44, 37 49, 32 49 V14 Z" fill="#14b8a6" stroke="#ccfbf1" stroke-width="1.8"/><circle cx="25" cy="28" r="2.5" fill="#0f172a"/><circle cx="39" cy="28" r="2.5" fill="#0f172a"/>'
    ],
    magma_leviathan: [
      '#fde047', '#f97316', '#991b1b',
      '<polygon points="14,38 18,18 28,25 32,15 36,25 46,18 50,38 32,50" fill="url(#grad)" stroke="#fde047" stroke-width="2" stroke-linejoin="round"/><polygon points="23,33 29,35 25,38" fill="#fef08a"/><polygon points="41,33 35,35 39,38" fill="#fef08a"/>'
    ],
    tectonic_behemoth: [
      '#f59e0b', '#d97706', '#44403c',
      '<polygon points="12,30 22,14 42,14 52,30 44,49 20,49" fill="url(#grad)" stroke="#fed7aa" stroke-width="2" stroke-linejoin="round"/><polyline points="22,14 30,28 24,39 32,49" stroke="#fde047" stroke-width="2.2" fill="none"/><circle cx="24" cy="27" r="2.5" fill="#ef4444"/><circle cx="40" cy="27" r="2.5" fill="#ef4444"/>'
    ],
    abyssal_lodestone: [
      '#38bdf8', '#0284c7', '#4c1d95',
      '<path d="M18 16 V32 C18 41, 46 41, 46 32 V16 H38 V31 C38 35, 26 35, 26 31 V16 Z" fill="url(#grad)" stroke="#e0f2fe" stroke-width="2" stroke-linejoin="round"/><rect x="18" y="14" width="8" height="5" fill="#f43f5e" stroke="#fecdd3" stroke-width="1.2"/><rect x="38" y="14" width="8" height="5" fill="#38bdf8" stroke="#e0f2fe" stroke-width="1.2"/><circle cx="32" cy="46" r="4" fill="#fde047" stroke="#fef08a" stroke-width="1.4"/>'
    ],
    void_weaver: [
      '#c084fc', '#9333ea', '#1e1b4b',
      '<line x1="14" y1="14" x2="50" y2="50" stroke="#e9d5ff" stroke-width="1.5"/><line x1="50" y1="14" x2="14" y2="50" stroke="#e9d5ff" stroke-width="1.5"/><polygon points="32,14 48,32 32,50 16,32" fill="none" stroke="#c084fc" stroke-width="1.8"/><circle cx="32" cy="32" r="9" fill="url(#grad)" stroke="#f3e8ff" stroke-width="2"/><circle cx="29" cy="30" r="2" fill="#f43f5e"/><circle cx="35" cy="30" r="2" fill="#f43f5e"/>'
    ],
    sovereign_tesseract: [
      '#fbbf24', '#f43f5e', '#581c87',
      '<rect x="15" y="15" width="22" height="22" fill="none" stroke="#fde047" stroke-width="2"/><rect x="27" y="27" width="22" height="22" fill="url(#grad)" fill-opacity="0.65" stroke="#f43f5e" stroke-width="2"/><line x1="15" y1="15" x2="27" y2="27" stroke="#e879f9" stroke-width="1.6"/><line x1="37" y1="15" x2="49" y2="27" stroke="#e879f9" stroke-width="1.6"/><line x1="15" y1="37" x2="27" y2="49" stroke="#e879f9" stroke-width="1.6"/><circle cx="32" cy="32" r="4.5" fill="#fde047" stroke="#ffffff" stroke-width="1.5"/>'
    ]
  },

  topologies: {
    classic_grid: [
      '#f59e0b', '#fbbf24', '#b45309',
      '<rect x="14" y="16" width="36" height="32" rx="4" fill="#1c1917" stroke="url(#grad)" stroke-width="2.2"/><circle cx="23" cy="25" r="3" fill="#fbbf24"/><circle cx="32" cy="25" r="3" fill="#2dd4bf"/><circle cx="41" cy="25" r="3" fill="#fbbf24"/><circle cx="23" cy="37" r="3" fill="#2dd4bf"/><circle cx="32" cy="37" r="3" fill="#fbbf24"/><circle cx="41" cy="37" r="3" fill="#2dd4bf"/>'
    ],
    step_ziggurat: [
      '#fbbf24', '#f59e0b', '#92400e',
      '<polygon points="12,46 12,36 20,36 20,26 27,26 27,17 37,17 37,26 44,26 44,36 52,36 52,46" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/>'
    ],
    twin_spires: [
      '#2dd4bf', '#38bdf8', '#0369a1',
      '<polygon points="14,48 14,16 26,16 26,34 38,34 38,16 50,16 50,48" fill="url(#grad)" stroke="#e0f2fe" stroke-width="2" stroke-linejoin="round"/>'
    ],
    stalactite_arch: [
      '#c084fc', '#a855f7', '#4c1d95',
      '<polygon points="14,16 50,16 50,48 40,48 40,29 32,37 24,29 24,48 14,48" fill="url(#grad)" stroke="#f3e8ff" stroke-width="2" stroke-linejoin="round"/>'
    ],
    surrealist_chalice: [
      '#fde047', '#eab308', '#a16207',
      '<polygon points="16,16 48,16 38,31 46,48 18,48 26,31" fill="url(#grad)" stroke="#fef9c3" stroke-width="2" stroke-linejoin="round"/>'
    ],
    sunken_caldera: [
      '#fb923c', '#f97316', '#991b1b',
      '<polygon points="12,46 18,20 27,32 37,32 46,20 52,46" fill="url(#grad)" stroke="#fed7aa" stroke-width="2" stroke-linejoin="round"/><path d="M26 32 Q32 41 38 32" fill="#fde047"/>'
    ],
    obsidian_citadel: [
      '#cbd5e1', '#94a3b8', '#334155',
      '<polygon points="14,48 14,18 21,18 21,26 28,26 28,18 36,18 36,26 43,26 43,18 50,18 50,48" fill="url(#grad)" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round"/>'
    ],
    basalt_colonnade: [
      '#f59e0b', '#fbbf24', '#78350f',
      '<polygon points="12,48 12,18 20,18 20,40 28,40 28,16 36,16 36,40 44,40 44,18 52,18 52,48" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/><line x1="12" y1="24" x2="52" y2="24" stroke="#fde047" stroke-width="1.6"/>'
    ],
    crystalline_gorge: [
      '#38bdf8', '#7dd3fc', '#0369a1',
      '<polygon points="12,24 22,16 28,36 32,46 36,36 42,16 52,24 46,48 18,48" fill="url(#grad)" stroke="#e0f2fe" stroke-width="2" stroke-linejoin="round"/><polygon points="32,20 37,30 32,40 27,30" fill="#fde047" stroke="#ffffff" stroke-width="1.2"/>'
    ],
    dwarven_anvil: [
      '#94a3b8', '#e2e8f0', '#334155',
      '<polygon points="10,22 54,22 48,30 40,32 40,42 46,48 18,48 24,42 24,32 16,30" fill="url(#grad)" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round"/><line x1="20" y1="26" x2="44" y2="26" stroke="#fbbf24" stroke-width="2" stroke-linecap="round"/>'
    ],
    catacomb_nave: [
      '#a855f7', '#d8b4fe', '#581c87',
      '<polygon points="14,48 14,32 22,22 28,22 32,12 36,22 42,22 50,32 50,48" fill="url(#grad)" stroke="#f3e8ff" stroke-width="2" stroke-linejoin="round"/><path d="M26 48 V34 C26 29, 38 29, 38 34 V48" fill="#110e17" stroke="#fde047" stroke-width="1.6"/>'
    ],
    tectonic_mesa: [
      '#f97316', '#fdba74', '#9a3412',
      '<polygon points="12,48 12,26 20,26 24,18 40,18 44,26 52,26 52,48 42,48 42,38 22,38 22,48" fill="url(#grad)" stroke="#ffedd5" stroke-width="2" stroke-linejoin="round"/>'
    ],
    wyrm_fang_maw: [
      '#10b981', '#34d399', '#065f46',
      '<polygon points="12,16 52,16 52,48 12,48" fill="none" stroke="#6ee7b7" stroke-width="1.8"/><polygon points="14,16 22,36 28,16 36,16 42,36 50,16" fill="url(#grad)" stroke="#ecfdf5" stroke-width="1.8" stroke-linejoin="round"/><polygon points="20,48 26,32 32,48 38,32 44,48" fill="url(#grad)" stroke="#fde047" stroke-width="1.8" stroke-linejoin="round"/>'
    ],
    sheared_escarpment: [
      '#f43f5e', '#fb7185', '#881337',
      '<polygon points="12,34 22,34 22,26 32,26 32,16 52,16 52,36 42,36 42,46 12,46" fill="url(#grad)" stroke="#ffe4e6" stroke-width="2" stroke-linejoin="round"/><line x1="16" y1="44" x2="48" y2="18" stroke="#fde047" stroke-width="2" stroke-dasharray="3 2"/>'
    ],
    cyclops_monolith: [
      '#eab308', '#fde047', '#713f12',
      '<polygon points="12,48 12,32 22,32 22,24 34,24 34,16 52,16 52,40 44,40 44,30 36,30 36,48" fill="url(#grad)" stroke="#fef9c3" stroke-width="2" stroke-linejoin="round"/><circle cx="40" cy="23" r="3" fill="#f43f5e" stroke="#ffffff" stroke-width="1.2"/>'
    ]
  },

  slots: {
    gilded: [
      '#fde047', '#facc15', '#ca8a04',
      '<circle cx="32" cy="32" r="16" stroke="url(#grad)" stroke-width="5" fill="none"/><polygon points="32,21 39,32 32,43 25,32" fill="#fde047"/>'
    ],
    spice: [
      '#fb7185', '#f43f5e', '#dc2626',
      '<circle cx="32" cy="32" r="16" stroke="url(#grad)" stroke-width="5" fill="none"/><path d="M32 20 C37 26, 39 32, 32 42 C25 32, 27 26, 32 20 Z" fill="#fde047"/>'
    ],
    web: [
      '#c084fc', '#a855f7', '#6b21a8',
      '<circle cx="32" cy="32" r="16" stroke="url(#grad)" stroke-width="4" fill="none"/><line x1="16" y1="32" x2="48" y2="32" stroke="#e9d5ff" stroke-width="1.6"/><line x1="32" y1="16" x2="32" y2="48" stroke="#e9d5ff" stroke-width="1.6"/><line x1="21" y1="21" x2="43" y2="43" stroke="#e9d5ff" stroke-width="1.6"/><line x1="43" y1="21" x2="21" y2="43" stroke="#e9d5ff" stroke-width="1.6"/><circle cx="32" cy="32" r="7" stroke="#e9d5ff" stroke-width="1.5" fill="none"/>'
    ],
    amplifier: [
      '#7dd3fc', '#38bdf8', '#0284c7',
      '<circle cx="32" cy="32" r="16" stroke="url(#grad)" stroke-width="5" fill="none"/><polygon points="32,19 43,32 32,45 21,32" fill="#e0f2fe" stroke="#38bdf8" stroke-width="1.5"/>'
    ],
    cursed_spore: [
      '#a3e635', '#84cc16', '#3f6212',
      '<circle cx="32" cy="32" r="15" stroke="url(#grad)" stroke-width="4.5" stroke-dasharray="6 3" fill="none"/><circle cx="27" cy="29" r="3" fill="#a3e635"/><circle cx="37" cy="29" r="3" fill="#a3e635"/><circle cx="32" cy="37" r="3" fill="#fde047"/>'
    ]
  },

  wheel: {
    jackpot_hoard: [
      '#fbbf24', '#fde047', '#d97706',
      '<polygon points="14,44 18,22 27,30 32,16 37,30 46,22 50,44" fill="url(#grad)" stroke="#fef9c3" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="36" r="3.5" fill="#e879f9"/>'
    ],
    pickpocket_gremlin: [
      '#f43f5e', '#fb7185', '#881337',
      '<polygon points="12,24 22,26 28,18 36,18 42,26 52,24 44,44 20,44" fill="url(#grad)" stroke="#fecdd3" stroke-width="1.8" stroke-linejoin="round"/><circle cx="27" cy="31" r="2.5" fill="#fde047"/><circle cx="37" cy="31" r="2.5" fill="#fde047"/>'
    ],
    relic_vault: [
      '#5eead4', '#2dd4bf', '#0f766e',
      '<path d="M24 14 H40 L37 22 L44 32 L40 48 H24 L20 32 L27 22 Z" fill="url(#grad)" stroke="#ccfbf1" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="34" r="4" fill="#fde047"/>'
    ],
    cave_in_hazard: [
      '#ef4444', '#f87171', '#7f1d1d',
      '<polygon points="18,46 16,32 28,24 42,28 46,42 32,49" fill="url(#grad)" stroke="#fecaca" stroke-width="2"/><path d="M36 12 L48 22 M42 10 L52 18" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/>'
    ],
    arcane_surge: [
      '#6ee7b7', '#34d399', '#047857',
      '<polygon points="35,12 18,34 31,34 27,52 46,28 33,28" fill="url(#grad)" stroke="#ecfdf5" stroke-width="2" stroke-linejoin="round"/>'
    ],
    hex_of_abyss: [
      '#a855f7', '#c084fc', '#4c1d95',
      '<path d="M20 28 C20 16, 44 16, 44 28 C44 35, 40 38, 40 46 H24 C24 38, 20 35, 20 28 Z" fill="url(#grad)" stroke="#f3e8ff" stroke-width="2"/><circle cx="27" cy="29" r="3" fill="#09070d"/><circle cx="37" cy="29" r="3" fill="#09070d"/>'
    ],
    gilded_blessing: [
      '#fde047', '#fcd34d', '#b45309',
      '<circle cx="25" cy="26" r="7" stroke="#fde047" stroke-width="3" fill="none"/><circle cx="39" cy="26" r="7" stroke="#fde047" stroke-width="3" fill="none"/><circle cx="32" cy="39" r="7" stroke="#fde047" stroke-width="3" fill="none"/>'
    ],
    ai_headstart: [
      '#fdba74', '#fb923c', '#7c2d12',
      '<rect x="18" y="20" width="28" height="24" rx="5" fill="url(#grad)" stroke="#ffedd5" stroke-width="2"/><line x1="32" y1="12" x2="32" y2="20" stroke="#2dd4bf" stroke-width="2.5"/><circle cx="26" cy="30" r="3" fill="#2dd4bf"/><circle cx="38" cy="30" r="3" fill="#2dd4bf"/><line x1="24" y1="38" x2="40" y2="38" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round"/>'
    ],
    tectonic_reinforce: [
      '#93c5fd', '#60a5fa', '#1d4ed8',
      '<path d="M18 16 H46 V33 C46 43, 32 50, 32 50 C32 50, 18 43, 18 33 Z" fill="url(#grad)" stroke="#dbeafe" stroke-width="2"/><path d="M32 22 V42 M22 32 H42" stroke="#fef08a" stroke-width="3.5" stroke-linecap="round"/>'
    ]
  },

  loadouts: {
    spelunker: [
      '#fbbf24', '#fde047', '#b45309',
      '<path d="M16 32 C16 20, 48 20, 48 32 Z" fill="url(#grad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/><rect x="13" y="31" width="38" height="5" rx="2.5" fill="#d97706" stroke="#fef3c7" stroke-width="1.6"/><circle cx="32" cy="24" r="5" fill="#38bdf8" stroke="#ffffff" stroke-width="1.8"/><path d="M22 48 L42 36 M42 48 L22 36" stroke="#fde047" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="42" r="3" fill="#fbbf24" stroke="#78350f" stroke-width="1.2"/>'
    ],
    bloodletter: [
      '#f43f5e', '#fb7185', '#881337',
      '<path d="M18 22 L13 11 L25 18 H39 L51 11 L46 22 C48 34, 42 48, 32 51 C22 48, 16 34, 18 22 Z" fill="url(#grad)" stroke="#ffe4e6" stroke-width="2" stroke-linejoin="round"/><polygon points="32,21 36,28 32,35 28,28" fill="#fde047" stroke="#ffffff" stroke-width="1.2"/><circle cx="24" cy="34" r="2.5" fill="#09070d"/><circle cx="40" cy="34" r="2.5" fill="#09070d"/><path d="M26 43 H38" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>'
    ],
    croupier: [
      '#10b981', '#34d399', '#065f46',
      '<circle cx="32" cy="33" r="16" fill="url(#grad)" stroke="#fde047" stroke-width="2.2"/><circle cx="32" cy="33" r="10" stroke="#fef08a" stroke-width="1.5" stroke-dasharray="4 3" fill="none"/><polygon points="18,19 25,12 32,18 39,12 46,19" fill="#fde047" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/><polygon points="32,25 37,33 32,41 27,33" fill="#fde047" stroke="#064e3b" stroke-width="1.2"/>'
    ],
    bastion: [
      '#38bdf8', '#94a3b8', '#1e293b',
      '<path d="M16 15 H48 V33 C48 44, 32 52, 32 52 C32 52, 16 44, 16 33 Z" fill="url(#grad)" stroke="#e0f2fe" stroke-width="2.2" stroke-linejoin="round"/><rect x="21" y="23" width="22" height="5" rx="2" fill="#09070d" stroke="#fbbf24" stroke-width="1.5"/><line x1="32" y1="28" x2="32" y2="48" stroke="#fbbf24" stroke-width="3" stroke-linecap="round"/><polygon points="32,15 37,21 27,21" fill="#fbbf24"/>'
    ],
    chronomancer: [
      '#c084fc', '#38bdf8', '#6b21a8',
      '<circle cx="32" cy="32" r="18" stroke="#e9d5ff" stroke-width="1.8" stroke-dasharray="5 3" fill="none"/><polygon points="21,16 43,16 35,32 43,48 21,48 29,32" fill="url(#grad)" stroke="#fef08a" stroke-width="2" stroke-linejoin="round"/><circle cx="32" cy="32" r="4" fill="#fde047" stroke="#ffffff" stroke-width="1.4"/>'
    ],
    paradox: [
      '#e879f9', '#2dd4bf', '#701a75',
      '<polygon points="32,10 51,22 51,42 32,54 13,42 13,22" fill="url(#grad)" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><path d="M27 25 C27 20, 38 20, 38 26 C38 30, 32 31, 32 36" stroke="#fde047" stroke-width="3.2" stroke-linecap="round" fill="none"/><circle cx="32" cy="43" r="2.4" fill="#fde047"/>'
    ]
  },

  hud: {
    coin: [
      '#fbbf24', '#fde047', '#ca8a04',
      '<circle cx="32" cy="32" r="18" fill="url(#grad)" stroke="#fef9c3" stroke-width="2.2"/><polygon points="32,20 39,32 32,44 25,32" fill="#78350f" stroke="#fef08a" stroke-width="1.5"/>'
    ],
    stability: [
      '#f97316', '#fb923c', '#b91c1c',
      '<polygon points="12,48 24,22 40,22 52,48" fill="url(#grad)" stroke="#fed7aa" stroke-width="2" stroke-linejoin="round"/><path d="M27 22 Q32 34 37 22" fill="#fde047"/><path d="M26 14 L22 9 M32 13 V7 M38 14 L42 9" stroke="#fde047" stroke-width="2.2" stroke-linecap="round"/>'
    ],
    mana: [
      '#2dd4bf', '#38bdf8', '#fbbf24',
      '<polygon points="32,10 46,26 40,50 24,50 18,26" fill="url(#grad)" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><polyline points="32,10 32,50" stroke="#ffffff" stroke-width="1.4" stroke-opacity="0.6"/>'
    ],
    trophy: [
      '#fbbf24', '#fde047', '#b45309',
      '<path d="M20 16 H44 V28 C44 36, 37 40, 32 40 C27 40, 20 36, 20 28 Z" fill="url(#grad)" stroke="#fef9c3" stroke-width="2"/><path d="M32 40 V48 M22 48 H42" stroke="#fde047" stroke-width="3" stroke-linecap="round"/>'
    ],
    skull: [
      '#fb7185', '#f43f5e', '#881337',
      '<path d="M18 28 C18 15, 46 15, 46 28 C46 35, 41 38, 41 46 H23 C23 38, 18 35, 18 28 Z" fill="url(#grad)" stroke="#ffe4e6" stroke-width="2"/><circle cx="26" cy="29" r="3.5" fill="#09070d"/><circle cx="38" cy="29" r="3.5" fill="#09070d"/>'
    ],
    heart_full: [
      '#fda4af', '#f43f5e', '#be123c',
      '<path d="M32 48 C32 48, 14 36, 14 23 C14 16, 20 13, 26 15 C29 16, 31 19, 32 21 C33 19, 35 16, 38 15 C44 13, 50 16, 50 23 C50 36, 32 48, 32 48 Z" fill="url(#grad)" stroke="#ffe4e6" stroke-width="2" stroke-linejoin="round"/>'
    ],
    heart_empty: [
      '#64748b', '#475569', '#1e293b',
      '<path d="M32 48 C32 48, 14 36, 14 23 C14 16, 20 13, 26 15 C29 16, 31 19, 32 21 C33 19, 35 16, 38 15 C44 13, 50 16, 50 23 C50 36, 32 48, 32 48 Z" fill="url(#grad)" stroke="#94a3b8" stroke-width="2" stroke-linejoin="round"/><polyline points="29,19 34,28 28,35 33,44" stroke="#0f172a" stroke-width="2.2" fill="none"/>'
    ],
    wheel: [
      '#fde047', '#fbbf24', '#e11d48',
      '<circle cx="32" cy="32" r="18" fill="url(#grad)" stroke="#fef08a" stroke-width="2.2"/><circle cx="32" cy="32" r="5" fill="#1c1917" stroke="#fde047" stroke-width="2"/><path d="M32 14 V27 M32 37 V50 M14 32 H27 M37 32 H50" stroke="#fef08a" stroke-width="1.8"/>'
    ],
    chest: [
      '#fde047', '#f59e0b', '#991b1b',
      '<rect x="14" y="22" width="36" height="24" rx="4" fill="url(#grad)" stroke="#fef3c7" stroke-width="2"/><line x1="14" y1="31" x2="50" y2="31" stroke="#fef08a" stroke-width="2.5"/><rect x="29" y="28" width="6" height="7" rx="1.5" fill="#fde047"/>'
    ],
    reroll: [
      '#5eead4', '#2dd4bf', '#0f766e',
      '<rect x="16" y="16" width="32" height="32" rx="6" fill="url(#grad)" stroke="#ccfbf1" stroke-width="2"/><circle cx="24" cy="24" r="2.8" fill="#0f172a"/><circle cx="32" cy="32" r="2.8" fill="#0f172a"/><circle cx="40" cy="40" r="2.8" fill="#0f172a"/><circle cx="40" cy="24" r="2.8" fill="#0f172a"/><circle cx="24" cy="40" r="2.8" fill="#0f172a"/>'
    ],
    lock: [
      '#94a3b8', '#64748b', '#334155',
      '<rect x="18" y="28" width="28" height="20" rx="4" fill="url(#grad)" stroke="#cbd5e1" stroke-width="2"/><path d="M24 28 V21 C24 15, 40 15, 40 21 V28" stroke="#cbd5e1" stroke-width="2.5" fill="none"/><circle cx="32" cy="38" r="2.5" fill="#fbbf24"/>'
    ],
    warning: [
      '#fbbf24', '#f43f5e', '#b45309',
      '<polygon points="32,12 52,48 12,48" fill="url(#grad)" stroke="#fef08a" stroke-width="2" stroke-linejoin="round"/><line x1="32" y1="24" x2="32" y2="36" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="42" r="2" fill="#ffffff"/>'
    ]
  }
};

// Shared Subterranean Carved Obsidian Medallion SVG Builder
function buildMedallionSvgUri(category, id, spec) {
  const [rim, g0, g1, bodyMarkup] = spec;
  const uid = `${category}-${id}`;
  const body = bodyMarkup.replace(/url\(#grad\)/g, `url(#grad-${uid})`);

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" fill="none">` +
      `<defs>` +
        `<radialGradient id="bg-${uid}" cx="50%" cy="38%" r="65%">` +
          `<stop offset="0%" stop-color="#231c2e"/>` +
          `<stop offset="70%" stop-color="#110e17"/>` +
          `<stop offset="100%" stop-color="#070609"/>` +
        `</radialGradient>` +
        `<linearGradient id="grad-${uid}" x1="0%" y1="0%" x2="100%" y2="100%">` +
          `<stop offset="0%" stop-color="${g0}"/>` +
          `<stop offset="100%" stop-color="${g1}"/>` +
        `</linearGradient>` +
        `<filter id="glow-${uid}" x="-20%" y="-20%" width="140%" height="140%">` +
          `<feGaussianBlur in="SourceAlpha" stdDeviation="2" result="blur"/>` +
          `<feOffset in="blur" dx="0" dy="1.5" result="offsetBlur"/>` +
          `<feFlood flood-color="${g0}" flood-opacity="0.45" result="offsetColor"/>` +
          `<feComposite in="offsetColor" in2="offsetBlur" operator="in" result="offsetGlow"/>` +
          `<feMerge>` +
            `<feMergeNode in="offsetGlow"/>` +
            `<feMergeNode in="SourceGraphic"/>` +
          `</feMerge>` +
        `</filter>` +
      `</defs>` +
      `<rect x="4" y="4" width="56" height="56" rx="14" fill="url(#bg-${uid})" stroke="${rim}" stroke-width="2.2"/>` +
      `<rect x="7.5" y="7.5" width="49" height="49" rx="10.5" stroke="${g0}" stroke-opacity="0.22" stroke-width="1"/>` +
      `<circle cx="11" cy="11" r="1.3" fill="${rim}" opacity="0.7"/>` +
      `<circle cx="53" cy="11" r="1.3" fill="${rim}" opacity="0.7"/>` +
      `<circle cx="11" cy="53" r="1.3" fill="${rim}" opacity="0.7"/>` +
      `<circle cx="53" cy="53" r="1.3" fill="${rim}" opacity="0.7"/>` +
      `<g filter="url(#glow-${uid})">${body}</g>` +
    `</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const C4_ICON_MANIFEST = {};
const C4_INLINE_SVG_URIS = {};

for (const [category, items] of Object.entries(C4_MEDALLION_SPECS)) {
  C4_ICON_MANIFEST[category] = {};
  C4_INLINE_SVG_URIS[category] = {};
  for (const [id, spec] of Object.entries(items)) {
    C4_ICON_MANIFEST[category][id] = `./assets/icons/${category}/${id}.svg`;
    C4_INLINE_SVG_URIS[category][id] = buildMedallionSvgUri(category, id, spec);
  }
}

const C4_ROULETTE_IMAGE_CACHE = new Map();

function getC4IconUrl(category, id, preferInlineDataUri = true) {
  if (preferInlineDataUri && C4_INLINE_SVG_URIS[category] && C4_INLINE_SVG_URIS[category][id]) {
    return C4_INLINE_SVG_URIS[category][id];
  }
  if (C4_ICON_MANIFEST[category] && C4_ICON_MANIFEST[category][id]) {
    return C4_ICON_MANIFEST[category][id];
  }
  return C4_INLINE_SVG_URIS.hud.coin;
}

function renderC4IconHTML(category, id, sizeClass = '', altText = '') {
  const url = getC4IconUrl(category, id);
  const safeAlt = String(altText || id || 'icon')
    .replace(/<[^>]*>/g, '')
    .replace(/"/g, '&quot;')
    .trim();
  const cls = ['c4-item-icon', sizeClass].filter(Boolean).join(' ');
  return `<img src="${url}" alt="${safeAlt}" class="${cls}" loading="eager" decoding="async" />`;
}

function preloadRouletteWheelIcons() {
  if (!C4_ICON_MANIFEST.wheel) return;
  Object.keys(C4_ICON_MANIFEST.wheel).forEach((wedgeId) => {
    if (C4_ROULETTE_IMAGE_CACHE.has(wedgeId)) return;
    const img = new Image();
    img.src = getC4IconUrl('wheel', wedgeId, true);
    C4_ROULETTE_IMAGE_CACHE.set(wedgeId, img);
  });
}

function patchRouletteInstanceOrPrototype() {
  const targetProto = (typeof SubterraneanRouletteSimulator !== 'undefined' && SubterraneanRouletteSimulator.prototype)
    ? SubterraneanRouletteSimulator.prototype
    : (typeof rouletteSim !== 'undefined' && rouletteSim ? Object.getPrototypeOf(rouletteSim) : null);

  if (targetProto && !targetProto._c4WheelPatched) {
    targetProto._c4WheelPatched = true;
    const _origRender = targetProto.render;
    targetProto.render = function () {
      const savedIcons = this.wedges.map((w) => w.icon);
      for (let i = 0; i < this.wedges.length; i++) {
        this.wedges[i].icon = '';
      }

      _origRender.call(this);

      for (let i = 0; i < this.wedges.length; i++) {
        this.wedges[i].icon = savedIcons[i];
      }

      const ctx = this.ctx;
      const cx = this.canvas.width / 2;
      const cy = this.canvas.height / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.wheelAngle);
      for (let i = 0; i < this.numWedges; i++) {
        const wedge = this.wedges[i];
        let img = C4_ROULETTE_IMAGE_CACHE.get(wedge.id);
        if (!img) {
          img = new Image();
          img.src = getC4IconUrl('wheel', wedge.id, true);
          C4_ROULETTE_IMAGE_CACHE.set(wedge.id, img);
        }
        const mid = (i + 0.5) * this.arc;
        ctx.save();
        ctx.translate(Math.cos(mid) * 62, Math.sin(mid) * 62);
        ctx.rotate(mid + Math.PI / 2);
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, -12, -13, 24, 24);
        } else if (wedge.rawEmoji) {
          ctx.font = '14px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(wedge.rawEmoji, 0, -3);
        }
        ctx.restore();
      }
      ctx.restore();
    };
  }

  if (typeof rouletteSim !== 'undefined' && rouletteSim && typeof rouletteSim.populateLegend === 'function') {
    rouletteSim.populateLegend();
  }
}

function patchCatalogCollection(collection, category, sizeClass = '') {
  if (!collection) return;
  const list = Array.isArray(collection) ? collection : Object.values(collection);
  list.forEach((item) => {
    if (!item || !item.id) return;
    if (!item.rawEmoji && typeof item.icon === 'string' && !item.icon.includes('<img')) {
      item.rawEmoji = item.icon;
    }
    item.iconUrl = getC4IconUrl(category, item.id);
    item.icon = renderC4IconHTML(category, item.id, sizeClass, item.name);
  });
}

function patchGameCatalogsWithSVGIcons() {
  preloadRouletteWheelIcons();

  if (typeof CARD_CATALOG !== 'undefined') patchCatalogCollection(CARD_CATALOG, 'cards');
  if (typeof RESERVE_CATALOG !== 'undefined') patchCatalogCollection(RESERVE_CATALOG, 'reserves');
  if (typeof GAMBIT_CATALOG !== 'undefined') patchCatalogCollection(GAMBIT_CATALOG, 'gambits');
  if (typeof LOADOUT_CATALOG !== 'undefined') patchCatalogCollection(LOADOUT_CATALOG, 'loadouts');
  if (typeof BOARD_TOPOLOGIES !== 'undefined') patchCatalogCollection(BOARD_TOPOLOGIES, 'topologies', 'c4-item-icon-sm');
  if (typeof BOSS_ARCHETYPES !== 'undefined') patchCatalogCollection(BOSS_ARCHETYPES, 'bosses');
  if (typeof ROULETTE_WEDGES !== 'undefined') patchCatalogCollection(ROULETTE_WEDGES, 'wheel');

  const iconElementIds = [
    'inspector-icon',
    'sheet-icon',
    'sheet-title',
    'floor-intro-icon-wrap',
    'floor-intro-boss-name',
    'floor-intro-topo-name',
    'boss-name-label',
    'topology-badge',
    'roulette-center-icon',
    'gameover-emoji',
    'tutorial-step-icon'
  ];

  const stripImgElementIds = new Set([
    'floor-intro-boss-name'
  ]);

  const nativeTextContentDesc = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  function parseTrustedC4ImgTag(tagStr) {
    if (!/^<img\s+[^>]*?\/?>/i.test(tagStr)) return null;
    const body = tagStr.replace(/^<img\s+/i, "").replace(/\s*\/?>$/, "").trim();
    const attrRe = /([a-zA-Z0-9_-]+)\s*=\s*"([^"]*)"/g;
    const attrs = {};
    let consumed = "";
    let m;
    while ((m = attrRe.exec(body)) !== null) {
      const k = m[1].toLowerCase();
      if (!["src", "class", "alt", "aria-hidden", "loading", "decoding"].includes(k)) return null;
      attrs[k] = m[2];
      consumed += m[0] + " ";
    }
    if (body.replace(attrRe, "").trim() !== "") return null;
    if (!attrs.class || !/^c4-item-icon(?:\s+[a-z0-9_-]+)*$/i.test(attrs.class)) return null;
    if (!attrs.src || !/^(?:\.\/assets\/icons\/[a-z0-9_\/-]+\.svg|data:image\/svg\+xml;(?:utf8|base64),[^<>"]+)$/i.test(attrs.src)) return null;
    const img = document.createElement("img");
    img.className = attrs.class;
    img.src = attrs.src;
    img.alt = attrs.alt || "";
    img.setAttribute("aria-hidden", "true");
    img.loading = "eager";
    img.decoding = "async";
    return img;
  }

  iconElementIds.forEach((elId) => {
    const el = document.getElementById(elId);
    if (!el || el._c4IconPatched) return;
    el._c4IconPatched = true;
    Object.defineProperty(el, 'textContent', {
      get() {
        return nativeTextContentDesc && nativeTextContentDesc.get
          ? nativeTextContentDesc.get.call(this)
          : '';
      },
      set(val) {
        const strVal = String(val ?? '');
        if (this._c4LastRawVal === strVal && this.childNodes.length > 0) return;
        this._c4LastRawVal = strVal;
        while (this.firstChild) this.removeChild(this.firstChild);
        if (stripImgElementIds.has(elId)) {
          const cleanText = strVal.replace(/<img[^>]*>/gi, '').trim();
          this.appendChild(document.createTextNode(cleanText));
        } else if (strVal.includes('<img')) {
          const parts = strVal.split(/(<img[^>]*>)/gi);
          for (let i = 0; i < parts.length; i++) {
            const p = parts[i];
            if (!p) continue;
            const safeImg = parseTrustedC4ImgTag(p);
            if (safeImg) {
              this.appendChild(safeImg);
            } else {
              this.appendChild(document.createTextNode(p));
            }
          }
        } else {
          this.appendChild(document.createTextNode(strVal));
        }
      }
    });
  });

  patchRouletteInstanceOrPrototype();
  window.addEventListener('DOMContentLoaded', patchRouletteInstanceOrPrototype, { once: true });
  window.addEventListener('load', patchRouletteInstanceOrPrototype, { once: true });
}

if (typeof window !== 'undefined') {
  window.C4_ICONS = {
    specs: C4_MEDALLION_SPECS,
    manifest: C4_ICON_MANIFEST,
    inlineUris: C4_INLINE_SVG_URIS,
    buildUri: buildMedallionSvgUri,
    getUrl: getC4IconUrl,
    renderHTML: renderC4IconHTML,
    patchAll: patchGameCatalogsWithSVGIcons,
    patchWheel: patchRouletteInstanceOrPrototype
  };

  patchGameCatalogsWithSVGIcons();
}
