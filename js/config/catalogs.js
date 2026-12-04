// ============================================================================
// CARDS, ROULETTE WEDGES, RESERVES, GAMBITS, ENCHANTS & BOSS POOLS (js/config/catalogs.js)
//   • 62 Playable Arcane Cards across Tiers 1–5 (2 Starter-Only + 60 Shop Cards) + 1 Curse Card
//   • 11 Tactical Reserve Tokens across Tiers 1–5
//   • 32 Synergistic Gambit Relics across Tiers 1–5
//   • 5-Act Shop Tier Gating:
//       - Tier 1: Available from Floor 1 (Act I)
//       - Tier 2: Unlocks after defeating Boss Fight 1 (Floor 3)
//       - Tier 3: Unlocks after defeating Boss Fight 2 (Floor 6)
//       - Tier 4: Unlocks after defeating Boss Fight 3 (Floor 9)
//       - Tier 5: Unlocks after defeating Boss Fight 4 (Floor 12)
// ============================================================================

const CARD_CATALOG = {
  // --------------------------------------------------------------------------
  // TIER 1 ARCANE CARDS (Act I — Available from Floor 1; 2 Starter-Only + 12 Shop = 14 Cards)
  // --------------------------------------------------------------------------
  pebble: {
    id: 'pebble',
    name: 'Cavern Pebble Nudge',
    cost: 1,
    price: 4,
    tier: 1,
    starterOnly: true,
    icon: '🪨',
    shortDesc: 'Starter Only: +1 Stability & +$2 Gold.',
    desc: "Humble Starter Technique (Not sold in Bazaar): Reinforce a column's footing to gain +1 Seismic Stability and +$2 Gold."
  },
  oracle_peek: {
    id: 'oracle_peek',
    name: "Oracle's Lantern",
    cost: 0,
    price: 4,
    tier: 1,
    starterOnly: true,
    icon: '🏮',
    shortDesc: '0M Starter Only: Draw 1 card & +1 Stability.',
    desc: 'Guiding Starter Flame (Not sold in Bazaar): costs 0 Mana! Draw 1 card from your deck and restore +1 Seismic Stability.'
  },
  loaded_knucklebones: {
    id: 'loaded_knucklebones',
    name: 'Loaded Knucklebones',
    cost: 0,
    price: 5,
    tier: 1,
    icon: '🎲',
    shortDesc: '0M Dice Roll (2d6): +$2/+1 Stab or 8+ Free Drop!',
    desc: 'Roll 2 carved bone dice above a column for 0 Mana! Roll 2–7: gain +$2 Gold & +1 Stability. Roll 8–10: drop 1 Player token into the column! Roll 11–12: drop 1 Player token AND mint +$3 Gold!'
  },
  petrified: {
    id: 'petrified',
    name: 'Petrified Wood Block',
    cost: 1,
    price: 5,
    tier: 1,
    icon: '🪵',
    shortDesc: 'Drop neutral carved stone stepping-stone blocker.',
    desc: 'Drop a neutral carved stone blocker into a column that blocks 4-in-a-row lines and elevates the column by 1 slot during your turn.'
  },
  jar_of_flies: {
    id: 'jar_of_flies',
    name: 'Suspicious Jar of Cave Flies',
    cost: 1,
    price: 5,
    tier: 1,
    icon: '🪰',
    shortDesc: 'RNG: 50% eat AI piece +$2 / 50% drop Stone!',
    desc: 'Uncork a buzzing jar of blind cave flies! 50% chance they devour a random AI token and cough up +$2 Gold; 50% chance they get confused and drop a neutral Petrified Stone into your chosen column!'
  },
  pickaxe: {
    id: 'pickaxe',
    name: "Spelunker's Pickaxe",
    cost: 1,
    price: 6,
    tier: 1,
    icon: '⛏️',
    shortDesc: 'Shatter ALL Petrified Stone in a col!',
    desc: 'Swing a heavy iron mining pickaxe down a target column! Shatters EVERY neutral Petrified Stone token in that column, compacting remaining tokens downward.'
  },
  divining_wishbone: {
    id: 'divining_wishbone',
    name: 'Split Wishbone',
    cost: 1,
    price: 6,
    tier: 1,
    icon: '🦴',
    shortDesc: 'Compare col height vs Col 4 -> Free Drop or +$3!',
    desc: 'Snap a dried wishbone between your chosen column and the center column (Col 4): if their stack heights differ, gain +$3 Gold & +2 Stability; if they match, drop 1 free Player token into your chosen column & gain +$2 Gold!'
  },
  chalk_line: {
    id: "chalk_line",
    name: "Surveyor's Chalk Line",
    cost: 0,
    price: 5,
    tier: 1,
    icon: "📏",
    shortDesc: "0M: Empty col -> Gild base +1 Stab (else +$2 & +1 Stab).",
    desc: "Snap taut white chalk across a column for 0 Mana! If the column is empty, gilds its bottom playable slot and restores +1 Stability; otherwise awards +$2 Gold & +1 Stability!"
  },
  miner_canary: {
    id: "miner_canary",
    name: "Caged Miner's Canary",
    cost: 1,
    price: 5,
    tier: 1,
    icon: "🐤",
    shortDesc: "Purge col Spores, Draw 1, +2 Stab (+$2 if Spores/low Stab).",
    desc: "Lower a singing canary into a column: purges any Cursed Spores in that column, draws 1 Arcane Card, and restores +2 Seismic Stability (plus +$2 Gold if a Spore was purged or Stability was ≤6)!"
  },
  flint_striker: {
    id: "flint_striker",
    name: "Pyrite Flint Striker",
    cost: 1,
    price: 5,
    tier: 1,
    icon: "🔥",
    shortDesc: "Shatter top Stone -> +$3 & +1M (else plant Spice +$1)!",
    desc: "Strike iron against fool's gold above a column: if the top token is Petrified Stone, shatters it for +$3 Gold and refunds +1 Mana; otherwise plants a Volatile Spice Slot in the next open cell (+$1 Gold)!"
  },
  piton_spike: {
    id: "piton_spike",
    name: "Iron Climbing Piton",
    cost: 1,
    price: 6,
    tier: 1,
    icon: "🔩",
    shortDesc: "Drop Stone step, Gild slot above it & +1 Stab!",
    desc: "Hammer a Piton into a column: drops 1 neutral Petrified Stone stepping-stone, enchants the empty slot directly above it into a Gilded Slot, and restores +1 Seismic Stability!"
  },
  copper_diviner: {
    id: "copper_diviner",
    name: "Forked Dowsing Rod",
    cost: 1,
    price: 6,
    tier: 1,
    icon: "🥢",
    shortDesc: "+$2 (+$1 per ring in 3 cols) & Gild if barren!",
    desc: "Sweep copper dowsing rods across the target column and its neighbors: awards +$2 Gold plus +$1 for each Enchanted Slot in those 3 columns (up to +$5), and spawns a Gilded Slot if the target column has none!"
  },
  bat_whistle: {
    id: "bat_whistle",
    name: "Ultrasonic Bat Whistle",
    cost: 0,
    price: 6,
    tier: 1,
    icon: "🦇",
    shortDesc: "0M Board-Wide: Draw 1, +$1 (+2 Stab if outnumbered).",
    desc: "Blow a high-pitch brass whistle (0 Mana, Board-Wide): draws 1 Arcane Card, mints +$1 Gold, and restores +2 Seismic Stability whenever the AI currently controls at least as many tokens on the board as you!"
  },
  shale_wedge: {
    id: "shale_wedge",
    name: "Split Shale Wedge",
    cost: 1,
    price: 6,
    tier: 1,
    icon: "🪨",
    shortDesc: "Chisel bottom AI/Stone out +$2 (else +$2 & +2 Stab)!",
    desc: "Drive a tapered iron wedge under the base of a column: if the bottom-most token is AI or Petrified Stone, shatters it for +$2 Gold and drops the stack 1 row; otherwise grants +$2 Gold & +2 Stability!"
  },

  // --------------------------------------------------------------------------
  // TIER 2 ARCANE CARDS (Act II — Unlocks after Boss Fight 1, 14 Cards)
  // --------------------------------------------------------------------------
  leech_lancet: {
    id: 'leech_lancet',
    name: "Bloodletter's Lancet",
    cost: 0,
    price: 7,
    tier: 2,
    icon: '💉',
    shortDesc: '0M Pact: -2 Stability -> +1 Mana, Draw 1 & +$2!',
    desc: 'Forbidden surgical bloodletting: costs 0 Mana! Sacrifice -2 Seismic Stability (down to min 1) to immediately gain +1 Mana Crystal, draw 1 Arcane Card, and pocket +$2 Gold!'
  },
  guano_fertilizer: {
    id: 'guano_fertilizer',
    name: 'Volatile Guano Poultice',
    cost: 1,
    price: 7,
    tier: 2,
    icon: '🧪',
    shortDesc: 'Purge Spores & plant Volatile Spice Slot +1 Stab!',
    desc: 'Smear pungent alchemical guano inside a target column: purges any Cursed Spore hazards in that column, enchants the next open slot into a Volatile Spice Slot (+1 Mana & shatters adjacent AI), and restores +1 Seismic Stability!'
  },
  rusty_bear_trap: {
    id: 'rusty_bear_trap',
    name: 'Rusted Bear Trap',
    cost: 1,
    price: 7,
    tier: 2,
    icon: '🪤',
    shortDesc: 'Amputate top AI token +$2 OR rig Web Slot!',
    desc: 'Clamp serrated iron jaws onto a column! If the top token belongs to the AI, it is amputated (shattered) for +$2 Bounty Gold; otherwise, rigs the next empty cell with a Spider Web Slot and grants +1 Stability!'
  },
  tar_bubble: {
    id: 'tar_bubble',
    name: 'Boiling Tar Pitch',
    cost: 1,
    price: 8,
    tier: 2,
    icon: '🛢️',
    shortDesc: 'Drag buried AI token to bottom (or drop Stone +$2) & +1 Stab!',
    desc: 'Bubble viscous black tar beneath a column: drags the highest AI token in that column down to the bottom-most row to float your tokens upward (or coagulates into a Stone Blocker +$2 Gold if no AI token can be sunk) and restores +1 Seismic Stability!'
  },
  tectonic_anchor: {
    id: 'tectonic_anchor',
    name: 'Tectonic Anchor',
    cost: 1,
    price: 8,
    tier: 2,
    icon: '⏳',
    shortDesc: '+3 Stability & Gild/Amplify next slot!',
    desc: 'Reinforce the cavern ceiling for +3 Seismic Stability turns and enchant the next open slot in the target column into a Gilded Slot (or upgrade an existing Gilded Slot into a Wild Amplifier trap)!'
  },
  sinkhole_chute: {
    id: 'sinkhole_chute',
    name: 'Subterranean Trapdoor',
    cost: 1,
    price: 8,
    tier: 2,
    icon: '🕳️',
    shortDesc: 'Drop 3 bottom tokens out of board! (Min 3)',
    desc: 'Unbolt a subterranean trapdoor beneath the board! Shakes the cavern and causes 3 random tokens in the bottom rows to fall out of the board, shifting their columns down.'
  },
  hibachi: {
    id: 'hibachi',
    name: 'Spicy Miso Hibachi Flare',
    cost: 1,
    price: 8,
    tier: 2,
    icon: '🍜',
    shortDesc: 'Shatter top AI token & +2 Stability.',
    desc: 'Sear a column with hibachi fire: shatters the top token if it belongs to the AI and restores +2 Seismic Stability.'
  },
  cobweb_spindle: {
    id: "cobweb_spindle",
    name: "Arachnid Silk Spindle",
    cost: 1,
    price: 7,
    tier: 2,
    icon: "🕸️",
    shortDesc: "Weave up to 2 Spider Web Slots across 3 cols & +1 Stab!",
    desc: "Twirl a silk-wrapped bone spindle across the target column and its neighbors: weaves Spider Web Slots into the next open cell of up to 2 columns in that 3-column span and restores +1 Seismic Stability!"
  },
  fool_magnet: {
    id: "fool_magnet",
    name: "Pyrite Fool's Magnet",
    cost: 1,
    price: 7,
    tier: 2,
    icon: "🧲",
    shortDesc: "Yank neighbor top AI onto this col as Stone +$2!",
    desc: "Snap a crooked pyrite magnet onto a column: yanks an exposed top AI token from an adjacent neighbor column onto your chosen column—calcifying it into Petrified Stone (+$2 Gold & +1 Stability; or +$3 Gold & +2 Stability if no neighbor AI is exposed)!"
  },
  lantern_oil: {
    id: "lantern_oil",
    name: "Whale-Oil Lamp Splash",
    cost: 1,
    price: 7,
    tier: 2,
    icon: "🪔",
    shortDesc: "Shatter top AI/Stone & ignite Spice Slot +1 Stab!",
    desc: "Hurl burning whale-oil onto a column: shatters the topmost token if it is AI or Petrified Stone, ignites a Volatile Spice Slot in the newly opened top cell, and restores +1 Seismic Stability!"
  },
  seismic_tambourine: {
    id: "seismic_tambourine",
    name: "Brass Seismic Tambourine",
    cost: 1,
    price: 8,
    tier: 2,
    icon: "🥁",
    shortDesc: "Board-Wide: Shatter 2 Stones +$2 ea (or +3 Stab & +$2)!",
    desc: "Strike a resonant brass tambourine (Board-Wide): shatters up to 2 Petrified Stone tokens anywhere on the board for +$2 Gold each—or if the board has no Stone, restores +3 Seismic Stability and mints +$2 Gold!"
  },
  mushroom_ring: {
    id: "mushroom_ring",
    name: "Bioluminescent Fairy Ring",
    cost: 1,
    price: 8,
    tier: 2,
    icon: "🍄",
    shortDesc: "Purge Spores, Gild open slot, Draw 1 & +2 Stability!",
    desc: "Cultivate luminous cave toadstools in a column: purges all Cursed Spores in that column, enchants the next open cell into a Gilded Slot, draws 1 Arcane Card, and restores +2 Seismic Stability!"
  },
  slag_ladle: {
    id: "slag_ladle",
    name: "Molten Slag Ladle",
    cost: 1,
    price: 8,
    tier: 2,
    icon: "🥄",
    shortDesc: "Smelt top Stone -> Yours +$2 (else drop Stone +1M +$2)!",
    desc: "Tip white-hot foundry slag down a column: if the column contains any Petrified Stone, smelts the highest Stone into your Amber Player Token (+$2 Gold); otherwise pours 1 Petrified Stone blocker and refunds +1 Mana & +$2 Gold!"
  },
  grappling_hook: {
    id: "grappling_hook",
    name: "Clockwork Grappling Hook",
    cost: 1,
    price: 8,
    tier: 2,
    icon: "🪝",
    shortDesc: "Winch your lowest buried token in col to the top +2 Stab!",
    desc: "Fire a spring-loaded brass claw down a column: winches your lowest buried Amber Player Token straight to the very top of that column's stack and grants +2 Seismic Stability & +$1 Gold!"
  },

  // --------------------------------------------------------------------------
  // TIER 3 ARCANE CARDS (Act III — Unlocks after Boss Fight 2, 12 Cards)
  // --------------------------------------------------------------------------
  lodestone: {
    id: 'lodestone',
    name: 'Lodestone Polarity',
    cost: 1,
    price: 9,
    tier: 3,
    icon: '🧲',
    shortDesc: 'Float your tokens to top of column stack!',
    desc: 'Magnetically pull all of your Amber and Wild tokens in a column to the top of its stack while sinking AI and Petrified Stone pieces to the bottom!'
  },
  alchemy_crucible: {
    id: 'alchemy_crucible',
    name: 'Alchemical Crucible',
    cost: 1,
    price: 9,
    tier: 3,
    icon: '⚗️',
    shortDesc: 'Shatter top AI/Stone -> +$2 & Wild Slot!',
    desc: 'Dissolve the topmost AI or Petrified Stone blocker in a column! Awards +$2 Gold, triggers shatter synergies, and leaves a glowing Wild Amplifier Slot in its place.'
  },
  guillotine_blade: {
    id: 'guillotine_blade',
    name: 'Weighted Guillotine',
    cost: 1,
    price: 10,
    tier: 3,
    icon: '🪓',
    shortDesc: 'Decapitate tallest AI/Stone col in 3-col span & +$2!',
    desc: 'Drop a weighted executioner blade across the target column and its immediate left/right neighbors: shatters the topmost AI or Stone token in whichever enemy-topped column of those 3 is tallest and mints +$2 Gold!'
  },
  mercury_siphon: {
    id: 'mercury_siphon',
    name: 'Quicksilver Siphon',
    cost: 1,
    price: 10,
    tier: 3,
    icon: '🌡️',
    shortDesc: 'Purify & slide top token into neighbor col +1 Stab!',
    desc: 'Siphon the topmost token of the target column through a liquid mercury tube into the best adjacent open column—purifying any AI or Petrified Stone piece into your Amber Player token—and restore +1 Seismic Stability!'
  },
  mimic_tooth: {
    id: 'mimic_tooth',
    name: 'Ravenous Mimic Tooth',
    cost: 1,
    price: 10,
    tier: 3,
    icon: '🦷',
    shortDesc: 'Devour all Stone in col for +$3 each (or AI + Gild)!',
    desc: 'Unleash a ravenous treasure-mimic fang on a column: devours every Petrified Stone in that column for +$3 Gold each! If no Stone is in the column, chomps the top AI token and spawns a Gilded Slot above it!'
  },
  inversion: {
    id: 'inversion',
    name: 'Gravity Inversion',
    cost: 2,
    price: 10,
    tier: 3,
    icon: '🌀',
    shortDesc: 'Flip all tokens in a column upside down.',
    desc: 'Invert gravity in a target column, flipping the entire vertical stack of tokens upside down.'
  },
  prism_lens: {
    id: "prism_lens",
    name: "Refracting Prism Lens",
    cost: 1,
    price: 9,
    tier: 3,
    icon: "💎",
    shortDesc: "Plant Wild Amplifier Slot, Draw 1 & +1 Stability!",
    desc: "Focus subterranean light through a cut crystal prism: enchants the next open slot of the target column into a Wild Amplifier Slot, draws 1 Arcane Card, and restores +1 Seismic Stability!"
  },
  centrifuge_drum: {
    id: "centrifuge_drum",
    name: "Dwarven Ore Centrifuge",
    cost: 1,
    price: 9,
    tier: 3,
    icon: "⚙️",
    shortDesc: "Fling top AI/Stone to neighbor col as Stone & +$3!",
    desc: "Spin the target column inside a high-speed ore drum: flings the topmost AI or Stone blocker sideways into an open adjacent column as Petrified Stone, exposing your pieces underneath and minting +$3 Gold & +1 Stability!"
  },
  leech_jar: {
    id: "leech_jar",
    name: "Jar of Medicinal Leeches",
    cost: 1,
    price: 10,
    tier: 3,
    icon: "🩸",
    shortDesc: "Drain top AI in col -> Stone, +1 Mana & +2 Stability!",
    desc: "Uncork starving surgical leeches onto a column: drains the highest AI token in that column into lifeless Petrified Stone while restoring +1 Mana Crystal and +2 Seismic Stability (if no AI is in the column, grants +1 Mana, +2 Stability & +$2 Gold)!"
  },
  powder_charge: {
    id: "powder_charge",
    name: "Sapper's Satchel Charge",
    cost: 2,
    price: 10,
    tier: 3,
    icon: "🧨",
    shortDesc: "Blast up to 2 bottom AI/Stone in col (+$2 ea) & drop stack!",
    desc: "Wedge bundled dynamite sticks at the foot of a column: detonates up to 2 AI or Petrified Stone tokens from the bottom half of the stack (+$2 Gold each) and drops all surviving upper tokens downward!"
  },
  mirror_shard: {
    id: "mirror_shard",
    name: "Silvered Mirror Shard",
    cost: 2,
    price: 10,
    tier: 3,
    icon: "🪞",
    shortDesc: "Swap col stack with mirror-opposite col & +2 Stab!",
    desc: "Hold a jagged looking-glass shard to a column: swaps its entire vertical stack of tokens with the mirror-opposite column across the board (e.g. Col 1 ↔ Col 7, Col 2 ↔ Col 6), purifies 1 Stone in your chosen column to Amber, and grants +2 Stability!"
  },
  gold_pan: {
    id: "gold_pan",
    name: "Prospector's Sluice Pan",
    cost: 1,
    price: 10,
    tier: 3,
    icon: "🪙",
    shortDesc: "Sift out ALL Stone in col -> Gild 2 open slots & +$2!",
    desc: "Wash subterranean gravel down a column: dissolves EVERY Petrified Stone in that column, enchants up to 2 open slots in the column into Gilded Slots, and mints +$2 Gold!"
  },

  // --------------------------------------------------------------------------
  // TIER 4 ARCANE CARDS (Act IV — Unlocks after Boss Fight 3, 10 Cards)
  // --------------------------------------------------------------------------
  pendulum_scythe: {
    id: 'pendulum_scythe',
    name: 'Swinging Pendulum Scythe',
    cost: 2,
    price: 12,
    tier: 4,
    icon: '⚔️',
    shortDesc: 'Sweep row horizontally -> Shatter 2 AI/Stone!',
    desc: 'Release a dungeon pendulum across the horizontal row of the target column’s top token! Slices across all 7 columns at that row height, shattering up to 2 AI or Stone tokens and compacting their stacks downward!'
  },
  wax_effigy: {
    id: 'wax_effigy',
    name: 'Pins & Wax Effigy',
    cost: 2,
    price: 12,
    tier: 4,
    icon: '🪡',
    shortDesc: 'Steal top AI token in col & hex neighbor Web!',
    desc: 'Pierce a sympathetic wax effigy: corrupts the highest AI token in the target column into your Amber Player Token, and hexes the next open slot of an adjacent column into a Spider Web Slot (+1 Stability)!'
  },
  transmute: {
    id: 'transmute',
    name: 'Surrealist Transmute',
    cost: 2,
    price: 12,
    tier: 4,
    icon: '✨',
    shortDesc: 'Convert top AI/Stone into your color +$2!',
    desc: 'Warp reality to convert the topmost AI or Stone token of a chosen column into your warm amber token and mint +$2 Gold.'
  },
  echo_drop: {
    id: 'echo_drop',
    name: 'Subterranean Echo Drop',
    cost: 2,
    price: 13,
    tier: 4,
    icon: '♊',
    shortDesc: 'Mastery: Drop 2 Player tokens in 1 col!',
    desc: 'High-Tier Mastery: Instantly drop TWO of your amber tokens stacked into the target column!'
  },
  hydraulic_piston: {
    id: 'hydraulic_piston',
    name: 'Steam Hydraulic Piston',
    cost: 2,
    price: 13,
    tier: 4,
    icon: '🔩',
    shortDesc: 'Swap entire col stack with neighbor & +2 Stab!',
    desc: 'Fire a dwarven steam-ram that swaps the entire vertical stack of tokens in the target column with its adjacent neighbor column and reinforces the cavern for +2 Seismic Stability!'
  },
  tesla_pylon: {
    id: "tesla_pylon",
    name: "Voltaic Arc Pylon",
    cost: 2,
    price: 12,
    tier: 4,
    icon: "⚡",
    shortDesc: "Chain-shatter top AI in col + neighbor AI & refund +1M!",
    desc: "Plant a crackling copper coil above a column: zaps and shatters the highest AI token in the target column, arcs sideways to shatter 1 exposed AI token in an adjacent column, and refunds +1 Mana Crystal!"
  },
  sandworm_lure: {
    id: "sandworm_lure",
    name: "Thumping Tremor Lure",
    cost: 2,
    price: 12,
    tier: 4,
    icon: "🪱",
    shortDesc: "Devour bottom AI/Stone across 3 cols (+$2 ea)!",
    desc: "Drive a rhythmic thumper into a column: summons a blind tunnel wyrm across the target column and its left/right neighbors, devouring the bottom-most AI or Stone blocker in each of those 3 columns (+$2 Gold each)!"
  },
  astral_compass: {
    id: "astral_compass",
    name: "Astrolabe of Convergence",
    cost: 2,
    price: 12,
    tier: 4,
    icon: "🧭",
    shortDesc: "Drop Player Token, Gild slot above & Draw 2 Cards!",
    desc: "Align brass celestial rings above a column: drops 1 Amber Player Token into the column, enchants the empty slot above it into a Gilded Slot, and draws 2 Arcane Cards!"
  },
  vampiric_siphon: {
    id: "vampiric_siphon",
    name: "Crimson Soul Siphon",
    cost: 2,
    price: 13,
    tier: 4,
    icon: "🦇",
    shortDesc: "Board-Wide: Convert highest AI token -> Yours, +$2 & +2 Stab!",
    desc: "Unleash a crimson soul-tether across the cavern (Board-Wide): targets the highest-row AI token on the entire board, converting it into your Amber Player Token while restoring +2 Seismic Stability and minting +$2 Gold!"
  },
  tectonic_press: {
    id: "tectonic_press",
    name: "Dwarven Stamp Mill",
    cost: 2,
    price: 13,
    tier: 4,
    icon: "🔨",
    shortDesc: "Pulverize ALL Stone in 3 cols (+$2 ea) + top AI & +2 Stab!",
    desc: "Drop three cast-iron ore stamps across the target column and its neighbors: shatters EVERY Petrified Stone across all 3 columns (+$2 Gold per stone, max +$6), plus shatters the top AI token in the center column if fewer than 2 stones existed (+2 Stability)!"
  },

  // --------------------------------------------------------------------------
  // TIER 5 ARCANE CARDS (Act V — Unlocks after Boss Fight 4, 12 Cards)
  // --------------------------------------------------------------------------
  abyssal_upheaval: {
    id: 'abyssal_upheaval',
    name: 'Abyssal Upheaval',
    cost: 2,
    price: 15,
    tier: 5,
    icon: '🔄',
    shortDesc: 'Flip ENTIRE board 180° & invert all cols!',
    desc: 'Physically flip the entire 3D cavern board 180° upside down! Inverts procedural board geometry, Enchanted Slots, and all token stacks.'
  },
  ouroboros_fang: {
    id: 'ouroboros_fang',
    name: 'Ouroboros World-Eater',
    cost: 2,
    price: 15,
    tier: 5,
    icon: '🐍',
    shortDesc: 'Cycle bottom of 3 cols: digest AI/Stone +$2, loop yours to top!',
    desc: 'The eternal serpent devours the base of the target column and its two neighbors! Bottom AI/Stone tokens are digested for +$2 Gold each, while bottom Player/Wild tokens are regurgitated onto the very top of their columns!'
  },
  croupier_jackpot: {
    id: 'croupier_jackpot',
    name: "Croupier's Rigged Jackpot",
    cost: 2,
    price: 15,
    tier: 5,
    icon: '🎰',
    shortDesc: 'Drop Token, Gild 2 slots & +$1 per Enchanted Slot!',
    desc: 'Rig the house table: drops 1 Amber Player Token into the target column, gilds up to 2 open slots above it, and pays out +$1 Gold for EVERY Enchanted Slot currently active across the entire board (min +$3)!'
  },
  brimstone_beam: {
    id: 'brimstone_beam',
    name: 'Sulfuric Brimstone Laser',
    cost: 3,
    price: 16,
    tier: 5,
    icon: '🩸',
    shortDesc: 'Vaporize ALL AI & Stone in a col!',
    desc: 'Fire a subterranean blood-sulfur laser down an entire column! Vaporizes EVERY AI and Petrified Stone token in that column while leaving your Player & Wild tokens untouched!'
  },
  basilisk_gaze: {
    id: 'basilisk_gaze',
    name: 'Petrifying Basilisk Gaze',
    cost: 3,
    price: 16,
    tier: 5,
    icon: '🦎',
    shortDesc: 'Calcify 2 top AI tokens, shatter 1 for +$4 & +3 Stab!',
    desc: 'Sweep the board with a lethal reptilian gaze: calcifies up to 2 topmost AI tokens into Petrified Stone, immediately shatters 1 of them into +$4 Gold, and restores +3 Seismic Stability!'
  },
  seraphim_halo: {
    id: 'seraphim_halo',
    name: 'Six-Winged Seraphim Halo',
    cost: 3,
    price: 17,
    tier: 5,
    icon: '🪽',
    shortDesc: 'Convert col AI/Stone to yours, drop Player token & +3 Stab!',
    desc: 'Blinding Abyssal Benediction: sanctifies the highest AI or Stone blocker in the target column into your Amber Player Token, drops 1 additional Amber Player Token on top of the column, and restores +3 Seismic Stability!'
  },
  twin_eclipse: {
    id: "twin_eclipse",
    name: "Syzygy Twin Eclipse",
    cost: 2,
    price: 15,
    tier: 5,
    icon: "🌗",
    shortDesc: "Mastery: Drop 1 Player token in col + 1 in neighbor & +2 Stab!",
    desc: "Celestial Syzygy Alignment: simultaneously drops 1 Amber Player Token into your chosen column AND 1 Amber Player Token into an open adjacent neighbor column, plus restores +2 Seismic Stability!"
  },
  chronos_rewind: {
    id: "chronos_rewind",
    name: "Chronos Hourglass Shatter",
    cost: 2,
    price: 15,
    tier: 5,
    icon: "⌛",
    shortDesc: "Board-Wide: Erase 2 highest AI tokens, Draw 1 & +3 Stab!",
    desc: "Smash a gilded hourglass (Board-Wide): rewinds the opponent's momentum by shattering up to 2 highest-row AI tokens across the board, drawing 1 Arcane Card, and restoring +3 Seismic Stability!"
  },
  philosopher_stone: {
    id: "philosopher_stone",
    name: "Rubedo Philosopher's Stone",
    cost: 2,
    price: 16,
    tier: 5,
    icon: "♦️",
    shortDesc: "Board-Wide: Transmute 2 Stones -> Your Tokens & +$4!",
    desc: "Invoke the Alchemical Magnum Opus (Board-Wide): transmutes up to 2 Petrified Stone tokens anywhere on the board into your Amber Player Tokens (if fewer than 2 Stones exist, also converts 1 exposed AI token) and mints +$4 Gold!"
  },
  void_singularity: {
    id: "void_singularity",
    name: "Pocket Event Horizon",
    cost: 3,
    price: 16,
    tier: 5,
    icon: "🕳️",
    shortDesc: "Crush top AI in col & pull 2 neighbor Player tokens onto col!",
    desc: "Tear open a gravitational singularity above a column: crushes the topmost AI/Stone blocker in that column, then pulls up to 2 of your exposed surface tokens from neighboring columns onto the top of the target column (+2 Stability)!"
  },
  ophanim_wheel: {
    id: "ophanim_wheel",
    name: "Blazing Ophanim Chariot",
    cost: 3,
    price: 16,
    tier: 5,
    icon: "☸️",
    shortDesc: "Turn col blocker -> Wild, drop Player token & Gild neighbors!",
    desc: "Summon interlocking wheels of celestial fire: converts the highest AI or Stone blocker in the column into a Wild Prismatic Token, drops 1 Amber Player Token on top, and gilds the next open slot in both adjacent columns!"
  },
  ragnarok_anvil: {
    id: "ragnarok_anvil",
    name: "World-Breaker Forge Hammer",
    cost: 3,
    price: 17,
    tier: 5,
    icon: "⚒️",
    shortDesc: "Shatter 2 blockers in col, drop Player token, +$3 & +3 Stab!",
    desc: "Bring down the mythic forge maul on a column: shatters up to 2 AI or Stone blockers in that column, drops 1 Amber Player Token onto the cleared stack, and awards +$3 Gold & +3 Seismic Stability!"
  },

  // --------------------------------------------------------------------------
  // CURSE CARD (Tier 0 — Injected by Wheel of Fate)
  // --------------------------------------------------------------------------
  dead_weight: {
    id: 'dead_weight',
    name: 'Dead Weight Stone',
    cost: 1,
    price: 2,
    tier: 0,
    icon: '🪨',
    shortDesc: 'CURSE: Spend 1M on any col to exhaust.',
    desc: 'Cursed Stone from the Wheel of Fate: clutters your hand! Cast on any column for 1 Mana to permanently banish it from your deck.'
  }
};

// Wheel of Subterranean Fate Pockets (Alternating High-Reward Blessings & High-Risk Curses)
const ROULETTE_WEDGES = [
  {
    id: 'jackpot_hoard',
    name: 'Jackpot Hoard',
    shortLabel: '+$12 & Prize Token',
    icon: '👑',
    isCurse: false,
    color: '#d97706',
    accent: '#fde047',
    desc: 'JACKPOT BLESSING! Grants +$12 Gold (+$15 in Acts IV–V) and +1 top-tier unlocked Reserve Token!'
  },
  {
    id: 'pickpocket_gremlin',
    name: 'Pickpocket Gremlin',
    shortLabel: '-50% Gold / Lien',
    icon: '👺',
    isCurse: true,
    color: '#881337',
    accent: '#fb7185',
    desc: 'CURSED HAZARD! Steals 50% of your Gold—or slaps a 50% Gremlin Bounty Lien on next floor’s clear payout if your pouch is under $6!'
  },
  {
    id: 'relic_vault',
    name: 'Relic Vault',
    shortLabel: 'Free Gambit',
    icon: '🏺',
    isCurse: false,
    color: '#0d9488',
    accent: '#5eead4',
    desc: 'VAULT BLESSING! Unlocks a random unowned Synergistic Gambit Relic from your unlocked tiers (or +$10 Gold if full)!'
  },
  {
    id: 'cave_in_hazard',
    name: 'Cave-In Hazard',
    shortLabel: '3 Stones & -2🌋',
    icon: '☄️',
    isCurse: true,
    color: '#7f1d1d',
    accent: '#f87171',
    desc: 'CURSED HAZARD! Next floor starts with 3 Petrified Stone Blocks dropped into random columns & -2 Seismic Stability!'
  },
  {
    id: 'arcane_surge',
    name: 'Arcane Surge',
    shortLabel: '+1M & Bomb',
    icon: '⚡',
    isCurse: false,
    color: '#059669',
    accent: '#6ee7b7',
    desc: 'ARCANE BLESSING! Grants +1 Starting Mana on the next floor and +1 Jalapeño Core Bomb Token!'
  },
  {
    id: 'hex_of_abyss',
    name: 'Hex of the Abyss',
    shortLabel: 'Curse & -1M',
    icon: '💀',
    isCurse: true,
    color: '#4c1d95',
    accent: '#c4b5fd',
    desc: 'CURSED HAZARD! Injects a "Dead Weight Stone" curse card into your deck and drains -1 Starting Mana next floor!'
  },
  {
    id: 'gilded_blessing',
    name: 'Gilded Blessing',
    shortLabel: '+3 Gold Slots',
    icon: '✨',
    isCurse: false,
    color: '#b45309',
    accent: '#fcd34d',
    desc: "CAVERN BLESSING! Spawns +3 extra Gilded & Amplifier Enchanted Slots on the next floor's board!"
  },
  {
    id: 'ai_headstart',
    name: 'AI Headstart',
    shortLabel: 'AI +2 Tokens',
    icon: '🤖',
    isCurse: true,
    color: '#7c2d12',
    accent: '#fdba74',
    desc: 'CURSED HAZARD! The Grandmaster AI drops 2 immediate tokens at the very start of the next floor!'
  },
  {
    id: 'tectonic_reinforce',
    name: 'Tectonic Shield',
    shortLabel: '+4 Stability',
    icon: '🛡️',
    isCurse: false,
    color: '#1d4ed8',
    accent: '#93c5fd',
    desc: 'TECTONIC BLESSING! Reinforces the cavern ceiling for +4 bonus Seismic Stability turns on the next floor!'
  }
];

// ============================================================================
// OFF-BOARD TACTICAL RESERVE POUCH TOKENS (11 Total across Tiers 1–5)
// ============================================================================
const RESERVE_CATALOG = {
  // TIER 1 (Act I — 3 Reserve Tokens)
  fools_penny: {
    id: 'fools_penny',
    name: "Fool's Counterfeit Penny",
    icon: '💩',
    price: 4,
    tier: 1,
    desc: 'Tier 1 Gamble: Drops your token and flips a crooked coin! 65% chance to mint +$5 Gold & +1 Mana; 35% chance it calcifies into neutral Petrified Stone (+$2 consolation Gold)!'
  },
  loaded_die: {
    id: 'loaded_die',
    name: 'Weighted Bone Die Token',
    icon: '🎲',
    price: 6,
    tier: 1,
    desc: 'Tier 1 High-Roller: Drops your token and rolls a 1d6 on impact! Roll 1–3: +$2 Gold & +1 Stability; Roll 4–5: +$3 Gold & Draw 1 Card; Roll 6 Jackpot: +$4 Gold, +1 Mana, +1 Stability & Draw 1 Card!'
  },
  anvil: {
    id: 'anvil',
    name: 'Heavy Anvil Token',
    icon: '⚓',
    price: 6,
    tier: 1,
    desc: 'Tier 1 Demolition: Drops onto a column topped by an AI or Stone blocker, CRUSHING (shattering) the blocker beneath it and minting +$2 Bounty Gold!'
  },

  // TIER 2 (Act II — Unlocks after Boss Fight 1, 3 Reserve Tokens)
  cave_bat: {
    id: 'cave_bat',
    name: 'Vampire Bat Token',
    icon: '🦇',
    price: 7,
    tier: 2,
    desc: 'Tier 2 Utility: Drops your token and latches onto the AI or Stone blocker directly below, converting it to your color!'
  },
  jalapeno_bomb: {
    id: 'jalapeno_bomb',
    name: 'Jalapeño Core Bomb',
    icon: '🌶️',
    price: 9,
    tier: 2,
    desc: 'Tier 2 Synergy: Drops your token and explodes in a 3x3 cross, shattering up to 2 adjacent AI tokens!'
  },
  acid_slug: {
    id: 'acid_slug',
    name: 'Corrosive Brine Slug Token',
    icon: '🐌',
    price: 9,
    tier: 2,
    desc: 'Tier 2 Dissolver: Drops your token and secretes acidic brine down the column—dissolving ALL Petrified Stone blockers in that column for +$2 Gold each (plus +2 Stability)!'
  },

  // TIER 3 (Act III — Unlocks after Boss Fight 2, 1 Reserve Token)
  parasite_egg: {
    id: 'parasite_egg',
    name: 'Brood Spider Egg Token',
    icon: '🥚',
    price: 10,
    tier: 3,
    desc: 'Tier 3 Trap-Layer: Drops your token and hatches on impact—spinning Spider Web Enchanted Slots into the next open cells of both adjacent columns and restoring +2 Seismic Stability!'
  },

  // TIER 4 (Act IV — Unlocks after Boss Fight 3, 2 Reserve Tokens)
  powder_keg: {
    id: 'powder_keg',
    name: 'Dwarven Nitro Cask Token',
    icon: '🧨',
    price: 12,
    tier: 4,
    desc: 'Tier 4 Demolition: Drops your token and blasts downward—shattering up to 2 AI or Stone tokens beneath it in the column and minting +$2 Gold per token blasted!'
  },
  quicksilver_glob: {
    id: 'quicksilver_glob',
    name: 'Living Quicksilver Token',
    icon: '💧',
    price: 13,
    tier: 4,
    desc: 'Tier 4 Alchemical Fluid: Drops your Amber Token and slips underneath any AI or Stone blocker directly below to convert it to your color, plus restores +1 Mana & +2 Seismic Stability!'
  },

  // TIER 5 (Act V — Unlocks after Boss Fight 4, 2 Reserve Tokens)
  midas_eye: {
    id: 'midas_eye',
    name: 'Golden Midas Eye Token',
    icon: '👁️‍🗨️',
    price: 15,
    tier: 5,
    desc: 'Tier 5 Powerhouse: Drops your Amber Token, transmutes up to 2 orthogonally adjacent AI/Stone tokens into your color, and enchants the cell above into a Gilded Slot!'
  },
  eclipse_idol: {
    id: 'eclipse_idol',
    name: 'Black Sun Idol Token',
    icon: '🌑',
    price: 16,
    tier: 5,
    desc: 'Tier 5 Totem: Drops your Amber Token, draws 1 Arcane Card, enchants the empty slot above into a Wild Amplifier Slot to bait the AI, and grants +1 Mana & +3 Seismic Stability!'
  }
};

// ============================================================================
// SYNERGISTIC GAMBITS (32 Total across Tiers 1–5)
// ============================================================================
const GAMBIT_CATALOG = {
  // TIER 1 (Act I — 4 Gambits)
  shrinking_shroom: {
    id: 'shrinking_shroom',
    name: 'Oddly Shrinking Cave Shroom',
    icon: '🍄',
    price: 6,
    tier: 1,
    desc: 'Tier 1 Relic: Visually shrinks your 3D tokens to cute 68% mini-size! Every 3rd token you drop squeaks and awards +$2 Gold & +1 Stability!'
  },
  lucky_rabbit_paw: {
    id: 'lucky_rabbit_paw',
    name: 'Lucky Fossilized Paw',
    icon: '🐾',
    price: 7,
    tier: 1,
    desc: 'Tier 1 Talisman: Start every floor with +2 bonus Seismic Stability, and gain +$1 Gold whenever you cast a 0-Mana or 1-Mana Arcane Card!'
  },
  butter_crust: {
    id: 'butter_crust',
    name: 'Butter-Cheese Golden Crust',
    icon: '🍕',
    price: 8,
    tier: 1,
    desc: 'Tier 1 Edge Artisan: Dropping a token into outer columns (Col 1 or Col 7) awards +$1 Gold and +1 Seismic Stability.'
  },
  plumb_bob: {
    id: 'plumb_bob',
    name: "Geomancer's Brass Plumb",
    icon: '🧭',
    price: 8,
    tier: 1,
    desc: 'Tier 1 Center Axis: Dropping a token into the center column (Col 4) awards +$1 Gold and restores +1 Seismic Stability!'
  },
  miner_helmet: {
    id: "miner_helmet",
    name: "Carbide Miner's Headlamp",
    icon: "🪖",
    price: 6,
    tier: 1,
    desc: "Tier 1 Gear: Start every floor with +1 extra Enchanted Slot on the board and +1 bonus Seismic Stability!"
  },
  tin_lunchbox: {
    id: "tin_lunchbox",
    name: "Dented Tin Lunchbox",
    icon: "🍱",
    price: 7,
    tier: 1,
    desc: "Tier 1 Rations: Clearing any floor awards +$3 bonus Gold alongside your floor bounty!"
  },
  lodestone_ring: {
    id: "lodestone_ring",
    name: "Iron Lodestone Signet",
    icon: "💍",
    price: 7,
    tier: 1,
    desc: "Tier 1 Flank Axis: Dropping a token into the inner flank columns (Col 2 or Col 6) awards +$1 Gold and +1 Seismic Stability!"
  },
  chalk_pouch: {
    id: "chalk_pouch",
    name: "Climber's Rosin Chalk Bag",
    icon: "👝",
    price: 8,
    tier: 1,
    desc: "Tier 1 Grip: Deploying your first Tactical Reserve Token on each floor refunds +1 Mana Crystal and mints +$2 Gold!"
  },

  // TIER 2 (Act II — Unlocks after Boss Fight 1, 3 Gambits)
  amber_flea: {
    id: 'amber_flea',
    name: 'Prehistoric Amber Flea',
    icon: '🪲',
    price: 8,
    tier: 2,
    desc: 'Tier 2 Resin Specimen: Start every floor with +1 extra Gilded Slot on the board, and claiming a Gilded Slot pays out +$4 Gold instead of +$3!'
  },
  coaster_apex: {
    id: 'coaster_apex',
    name: 'Coaster Apex Momentum',
    icon: '🎢',
    price: 9,
    tier: 2,
    desc: 'Tier 2 Airtime Thrill: Dropping tokens in ascending columns (e.g., Col 2 → 3 → 4) awards +1 Mana & +$2 Gold!'
  },
  copper_retort: {
    id: 'copper_retort',
    name: 'Copper Retort Flask',
    icon: '🏺',
    price: 9,
    tier: 2,
    desc: 'Tier 2 Distillation: Casting 2 Arcane Cards in the same turn distills +1 Mana Crystal and +$1 Gold (once per turn)!'
  },
  spore_filter: {
    id: "spore_filter",
    name: "Charcoal Spore Respirator",
    icon: "😷",
    price: 8,
    tier: 2,
    desc: "Tier 2 Hazmat: Grants full immunity to Cursed Spore Slots—landing on one purges it into +$3 Gold & +1 Stability! Also spawns +1 Spider Web Slot each floor."
  },
  brass_sextant: {
    id: "brass_sextant",
    name: "Subterranean Brass Sextant",
    icon: "📐",
    price: 9,
    tier: 2,
    desc: "Tier 2 Descent Angle: Dropping tokens in descending columns (e.g., Col 5 → 4 → 3) triggers a triangulation surge for +1 Mana & +$2 Gold!"
  },
  smuggler_dice: {
    id: "smuggler_dice",
    name: "Weighted Smuggler's Bones",
    icon: "🎲",
    price: 9,
    tier: 2,
    desc: "Tier 2 Contraband: Grants 1 Free Bazaar Reroll every shop visit, and boosts Knucklebones, Bone Die & Fool's Penny luck (+1 to dice & +$1 Gold)!"
  },

  // TIER 3 (Act III — Unlocks after Boss Fight 2, 3 Gambits)
  dali_clock: {
    id: 'dali_clock',
    name: 'Surrealist Dalí Clock',
    icon: '🕰️',
    price: 10,
    tier: 3,
    desc: 'Tier 3 Melting Time: Unlocks live Grandmaster AI column evaluations, and your first spatial-warp card each turn (Inversion, Lodestone, Transmute, Steam Piston, or Abyssal Upheaval) costs -1 Mana!'
  },
  echo_bell: {
    id: 'echo_bell',
    name: 'Subterranean Echo Bell',
    icon: '🔔',
    price: 11,
    tier: 3,
    desc: 'Tier 3 Resonance: Deploying a Tier 1–3 Reserve Token triggers its landing effect a second time (+$1 Gold); Tier 4–5 Apex Reserve Tokens instead pulse for +$2 Gold & +1 Seismic Stability!'
  },
  jalapeno_overdrive: {
    id: 'jalapeno_overdrive',
    name: 'Jalapeño Pepperoni Overdrive',
    icon: '🌶️',
    price: 11,
    tier: 3,
    desc: 'Tier 3 Spicy Ignition: Start each floor with +1 Mana. Every 2 tokens shattered converts 1 random AI token into your color!'
  },
  spider_brooch: {
    id: "spider_brooch",
    name: "Venomous Brood Brooch",
    icon: "🕷️",
    price: 10,
    tier: 3,
    desc: "Tier 3 Silk Snare: Start every floor with +2 extra Spider Web Slots, and whenever an AI token gets trapped in a Web Slot, gain +$3 Gold & draw 1 Card!"
  },
  quicksilver_hourglass: {
    id: "quicksilver_hourglass",
    name: "Quicksilver Pendulum Glass",
    icon: "⏳",
    price: 11,
    tier: 3,
    desc: "Tier 3 Cadence: At the start of every 4th turn on a floor (Turns 4, 8, 12...), gain +1 Mana Crystal, draw +1 Arcane Card, and restore +2 Stability!"
  },
  blast_goggles: {
    id: "blast_goggles",
    name: "Dwarven Sapper Goggles",
    icon: "🥽",
    price: 11,
    tier: 3,
    desc: "Tier 3 Demolitionist: Your first token shatter each turn also generates +1 Mana Crystal and +1 Seismic Stability!"
  },

  // TIER 4 (Act IV — Unlocks after Boss Fight 3, 3 Gambits)
  obsidian_cat: {
    id: 'obsidian_cat',
    name: 'Obsidian Cat Figurine',
    icon: '🐈‍⬛',
    price: 12,
    tier: 4,
    desc: "Tier 4 Nine Lives: Shatters the AI's winning 4th token once per floor + grants +$2 Bounty Gold per shatter action!"
  },
  jeweler_loupe: {
    id: 'jeweler_loupe',
    name: "Master Jeweler's Loupe",
    icon: '🔍',
    price: 13,
    tier: 4,
    desc: 'Tier 4 Appraiser: Draw +1 extra Arcane Card at the start of every floor, and casting any Tier 3+ Arcane Card awards +$2 Gold!'
  },
  crimson_chalice: {
    id: 'crimson_chalice',
    name: 'Crimson Blood Chalice',
    icon: '🍷',
    price: 14,
    tier: 4,
    desc: 'Tier 4 Sanguine Harvest: Shattering tokens restores +1 Seismic Stability (up to +2/turn) and mints +$1 Gold per token (up to +$2/action)!'
  },
  gilded_pickaxe_head: {
    id: "gilded_pickaxe_head",
    name: "Auric Assay Pick-Head",
    icon: "⛏️",
    price: 12,
    tier: 4,
    desc: "Tier 4 Motherlode: Start every floor with +$2 Gold, and your first token dropped into an empty column each floor gilds the slot above it & mints +$2 Gold!"
  },
  void_prism_monocle: {
    id: "void_prism_monocle",
    name: "Astral Singularity Lens",
    icon: "🔮",
    price: 13,
    tier: 4,
    desc: "Tier 4 Foresight: Expands your maximum Hand Size by +1 card while equipped, and triggering any Wild Amplifier Slot grants +1 Mana & +$2 Gold!"
  },
  blood_anvil_crest: {
    id: "blood_anvil_crest",
    name: "Executioner's Iron Crest",
    icon: "🛡️",
    price: 14,
    tier: 4,
    desc: "Tier 4 Brutality: Start Boss floors with +3 Stability, double all Overkill Connect-4 Gold payouts (2x), and gain +$2 bonus Gold on standard 4-in-a-row wins!"
  },

  // TIER 5 (Act V — Unlocks after Boss Fight 4, 3 Gambits)
  flywheel_coil: {
    id: 'flywheel_coil',
    name: 'Perpetual Flywheel Coil',
    icon: '⚙️',
    price: 15,
    tier: 5,
    desc: 'Tier 5 Kinetic Overcharge: Every 3rd token you drop onto the board generates +1 Mana Crystal and +$2 Gold!'
  },
  sacred_heart_prism: {
    id: 'sacred_heart_prism',
    name: 'Sacred Prismatic Heart',
    icon: '❤️‍🔥',
    price: 16,
    tier: 5,
    desc: 'Tier 5 Divinity: Start every floor with +1 extra Amplifier Slot on the board and +1 Mana. Landing on ANY Enchanted Slot also draws 1 card and restores +1 Mana!'
  },
  alkahest_vial: {
    id: 'alkahest_vial',
    name: 'Universal Alkahest Vial',
    icon: '🧪',
    price: 16,
    tier: 5,
    desc: 'Tier 5 Universal Solvent: Start every floor with +1 Mana, and clearing a floor dissolves all Petrified Stone on the board for +$2 bonus Gold each (minimum +$2 Gold)!'
  },
  ouroboros_signet: {
    id: "ouroboros_signet",
    name: "Eternal Ouroboros Torc",
    icon: "🐍",
    price: 15,
    tier: 5,
    desc: "Tier 5 Eternity: Start every floor with +1 Mana. The first Arcane Card you cast each floor conjures a free Astral Copy into your floor Draw Pile & mints +$2 Gold!"
  },
  phoenix_cinder: {
    id: "phoenix_cinder",
    name: "Undying Phoenix Cinder",
    icon: "🔥",
    price: 16,
    tier: 5,
    desc: "Tier 5 Rebirth: Start every floor with +2 Stability. Once per floor when Stability hits ≤0, prevents collapse—restoring 5 Stability, shattering 2 AI/Stone tokens & minting +$3 Gold!"
  },
  crown_of_magnificence: {
    id: "crown_of_magnificence",
    name: "Sovereign's Astral Crown",
    icon: "👑",
    price: 17,
    tier: 5,
    desc: "Tier 5 Regalia: Start every floor with +1 Mana, +1 extra Opening Card Draw, +1 Gilded Slot, and +1 Volatile Spice Slot on the board!"
  }
};

// Slot Enchantments on the 7x6 Board
const ENCHANT_TYPES = {
  NONE: 0,
  GILDED: 1,      // +$3 Gold when filled (+$4 with Prehistoric Amber Flea)
  SPICE: 2,       // +1 Mana & shatters adjacent AI token
  WEB: 3,         // Converts AI token dropped here into Petrified Stone
  AMPLIFIER: 4,   // Token dropped here becomes a Wild Prismatic Token & triggers +$2
  CURSED_SPORE: 5 // Boss Spore Queen hazard: drains 1 Mana or turns Player token into Stone!
};

// Non-Boss Standard Cavern Guardians (Floors 1, 2, 4, 5, 7, 8, 10, 11, 13, 14)
const SENTINEL_NAMES = [
  'Cavern Pebble Scout',
  'Deep Slate Sentinel',
  'Basalt Gatekeeper',
  'Obsidian Patrolman',
  'Subterranean Watcher',
  'Abyssal Vanguard',
  'Astral Rift Warden',
  'Singularity Stalker',
  'Tesseract Prelate',
  'Sovereign Herald'
];

// ============================================================================
// TIERED BOSS ABILITY POOLS BY ACT (Act I -> Act II -> Act III -> Act IV -> Act V)
// ============================================================================
const BOSS_POOLS_BY_ACT = {
  EASY: [
    {
      id: 'spore_queen',
      poolTier: 'EASY',
      poolLabel: 'Act I Boss Pool',
      maxHp: 2,
      name: 'Mycelial Spore Queen',
      icon: '🍄',
      interval: 3,
      shortTelegraph: 'Infects 2 slots with Cursed Spore Webs',
      fullRule: 'Every 3 turns, infects 2 empty board cells with Cursed Green Spores that petrify Player tokens into stone or drain 1 Mana!'
    },
    {
      id: 'chronos_dali',
      poolTier: 'EASY',
      poolLabel: 'Act I Boss Pool',
      maxHp: 2,
      name: 'Chronos Dalí Warden',
      icon: '🕰️',
      interval: 3,
      shortTelegraph: 'Inverts gravity of marked column',
      fullRule: 'Every 3 turns, triggers a Temporal Flip—inverting the entire token stack upside down in the pre-marked warning column!'
    }
  ],
  MEDIUM: [
    {
      id: 'petrifier_archon',
      poolTier: 'MEDIUM',
      poolLabel: 'Act II Boss Pool',
      maxHp: 3,
      name: 'The Petrifier Archon',
      icon: '🗿',
      interval: 4,
      shortTelegraph: 'Petrifies top Player token in fullest col',
      fullRule: 'Every 4 turns, calcifies the highest Player token in the most-populated column into neutral Petrified Stone!'
    },
    {
      id: 'mirror_virtuoso',
      poolTier: 'MEDIUM',
      poolLabel: 'Act II Boss Pool',
      maxHp: 3,
      name: 'The Mirror Virtuoso',
      icon: '🎭',
      interval: 3,
      shortTelegraph: 'Swaps colors of 2 surface tokens',
      fullRule: 'Every 3 turns, warps reflections across the board—swapping the colors of your highest token and an AI surface token!'
    }
  ],
  HARD: [
    {
      id: 'magma_leviathan',
      poolTier: 'HARD',
      poolLabel: 'Act III Boss Pool',
      maxHp: 3,
      name: 'The Magma Leviathan',
      icon: '🌋',
      interval: 3,
      shortTelegraph: 'Scorches bottom token & shifts col down',
      fullRule: 'Every 3 turns, erupts magma across the base of a populated column, shattering its bottom-most token and shifting the stack down!'
    },
    {
      id: 'tectonic_behemoth',
      poolTier: 'HARD',
      poolLabel: 'Act III Boss Pool',
      maxHp: 3,
      interval: 3,
      name: 'Tectonic Behemoth',
      icon: '🦖',
      shortTelegraph: 'Quakes -1 Stability & drops Blocker Stone',
      fullRule: 'Every 3 turns, slams the cavern floor—draining -1 extra Seismic Stability and dropping a heavy Petrified Stone blocker!'
    }
  ],
  ACT4: [
    {
      id: 'abyssal_lodestone',
      poolTier: 'ACT4',
      poolLabel: 'Act IV Singularity Boss Pool',
      maxHp: 4,
      name: 'The Abyssal Lodestone',
      icon: '🧲',
      interval: 3,
      shortTelegraph: 'Pulls neighbor tokens into Singularity Col (Flushes board at 2/4 ❤️)',
      fullRule: 'Every 3 turns, triggers a Magnetic Pulse—pulling the top tokens from adjacent columns horizontally into the marked Singularity Column! MIDPOINT CATACLYSM: After taking 2 hearts of damage (at 2/4 ❤️), violently shakes ALL pieces out of the board for a clean arena!'
    },
    {
      id: 'void_weaver',
      poolTier: 'ACT4',
      poolLabel: 'Act IV Singularity Boss Pool',
      maxHp: 4,
      name: 'The Void Weaver',
      icon: '🕸️',
      interval: 3,
      shortTelegraph: 'Spins Cursed Silk snares & drags top Player token (Flushes at 2/4 ❤️)',
      fullRule: 'Every 3 turns, weaves Cursed Spore & Spider Web snares across open slots and drags your highest token laterally into a silk-bound column! MIDPOINT CATACLYSM: After taking 2 hearts of damage (at 2/4 ❤️), violently shakes ALL pieces out of the board for a clean arena!'
    }
  ],
  FINAL: [
    {
      id: 'sovereign_tesseract',
      poolTier: 'FINAL',
      poolLabel: 'Act V Sovereign Final Boss',
      maxHp: 5,
      name: 'The Sovereign Tesseract',
      icon: '🌌',
      interval: 3,
      shortTelegraph: '4 Warped Boards (Shatter to Destroy) → Last-Board Upheaval → 12-Col Ethereal Cylinder!',
      fullRule: 'THE FOURFOLD CONVERGENCE (5 HP Phases): Commands 4 uniquely warped Connect-4 Boards in rotation! Scoring a 4-in-a-row (or Overkill) shatters the active board out of rotation. At 1 board left (2/5 ❤️), shatters 50% of tokens and flips the board 180°. Shattering the 4th board (1/5 ❤️) crumbles the cavern into an Ethereal Plane and lowers a rotating 12-Column Edgeless Cylindrical Board where ≤0 Stability drops 2 Stones!'
    }
  ]
};

const BOSS_ARCHETYPES = [
  ...BOSS_POOLS_BY_ACT.EASY,
  ...BOSS_POOLS_BY_ACT.MEDIUM,
  ...BOSS_POOLS_BY_ACT.HARD,
  ...BOSS_POOLS_BY_ACT.ACT4,
  ...BOSS_POOLS_BY_ACT.FINAL
];


// ============================================================================
// BINDING OF ISAAC-STYLE SIMPLIFIED LORE TOOLTIPS (ENRICHMENT TABLE)
// Suggests item effects through atmospheric subterranean lore without dense math
// ============================================================================
const C4_LORE_TOOLTIPS = {
  cards: {
    pebble: {
      loreShortDesc: 'Steady ceiling • Loose coin',
      loreDesc: '“A humble wedge stone.” Bolsters the trembling cavern roof and shakes loose a glint of gold.'
    },
    oracle_peek: {
      loreShortDesc: 'Free light • Draw & steady',
      loreDesc: '“Guiding subterranean flame.” Costs no mana; illuminates your next arcane card and calms the ceiling.'
    },
    loaded_knucklebones: {
      loreShortDesc: 'Free bone roll • Fate decides',
      loreDesc: '“Shaved ivory dice.” Cast for free above a column—low rolls steady the earth, high rolls drop a piece and mint gold.'
    },
    leech_lancet: {
      loreShortDesc: 'Blood price • Mana, card & coin',
      loreDesc: '“Forbidden surgical pact.” Trades cavern stability for an immediate surge of mana, card draw, and two gold coins.'
    },
    petrified: {
      loreShortDesc: 'Drop dead-stone blocker',
      loreDesc: '“Calcified ancient timber.” Seals a slot with neutral stone that blocks lines and elevates the column in one turn.'
    },
    jar_of_flies: {
      loreShortDesc: 'Fickle swarm • Feast or stone',
      loreDesc: '“Buzzing blind accompaniment.” Either devours an exposed rival piece for gold or calcifies into a stone blocker.'
    },
    pickaxe: {
      loreShortDesc: 'Shatter all column stone',
      loreDesc: '“Heavy iron miner’s swing.” Cleaves every petrified stone blocker out of the chosen column.'
    },
    guano_fertilizer: {
      loreShortDesc: 'Purge spores • Plant Spice',
      loreDesc: '“Pungent alchemical poultice.” Cleanses toxic spores from a column and seeds the next slot with fiery Spice.'
    },
    rusty_bear_trap: {
      loreShortDesc: 'Snap top foe or rig Web',
      loreDesc: '“Serrated iron jaws.” Bites off an exposed rival piece for bounty gold, or rigs an empty slot with a spider web.'
    },
    divining_wishbone: {
      loreShortDesc: 'Measure vs. center spire',
      loreDesc: '“Snap for fortune.” Compares column height against the center spire to grant either a free piece drop or bonus coin.'
    },
    tar_bubble: {
      loreShortDesc: 'Sink highest foe to bedrock',
      loreDesc: '“Viscous black pitch.” Drags the column’s highest rival piece down to the very bottom, floating yours upward.'
    },
    tectonic_anchor: {
      loreShortDesc: 'Bolster roof • Gild slot',
      loreDesc: '“Dwarven keystone press.” Heavily reinforces the cavern ceiling and gilds or amplifies the next open slot below.'
    },
    sinkhole_chute: {
      loreShortDesc: 'Flush bottom-row pieces',
      loreDesc: '“Unbolt the cellar.” Shakes the floor and drops random bottom-row tokens out of the board.'
    },
    lodestone: {
      loreShortDesc: 'Float your pieces to top',
      loreDesc: '“Magnetic polarity.” Pulls all of your amber tokens in a column to the top of the stack while sinking the rest.'
    },
    hibachi: {
      loreShortDesc: 'Sear exposed foe • Steady',
      loreDesc: '“Sizzling wok flare.” Incinerates an exposed rival token at the top of the column and steadies the cavern.'
    },
    alchemy_crucible: {
      loreShortDesc: 'Melt blocker -> Wild ring',
      loreDesc: '“Transmuting acid.” Dissolves a column’s top rival or stone blocker into gold and leaves a Wild Amplifier ring behind.'
    },
    guillotine_blade: {
      loreShortDesc: 'Behead tallest foe of 3 cols',
      loreDesc: '“Weighted executioner.” Sweeps a 3-column span and severs the topmost piece of the tallest rival or stone stack.'
    },
    mercury_siphon: {
      loreShortDesc: 'Purify & slide top piece',
      loreDesc: '“Alembic tube.” Siphons a column’s top token into the best adjacent column, purifying rival or stone into your color.'
    },
    mimic_tooth: {
      loreShortDesc: 'Chew column stone into gold',
      loreDesc: '“Ravenous treasure fang.” Devours every stone blocker in a column for rich coin—or chomps the top foe if none exist.'
    },
    inversion: {
      loreShortDesc: 'Flip column upside down',
      loreDesc: '“As above, so below.” Reverses gravity in a single column, flipping its entire token stack upside down.'
    },
    pendulum_scythe: {
      loreShortDesc: 'Reap across horizontal row',
      loreDesc: '“Clockwork crescent.” Swings horizontally across the board to cleave rival and stone tokens at the target height.'
    },
    wax_effigy: {
      loreShortDesc: 'Convert top foe • Hex neighbor',
      loreDesc: '“Sympathetic voodoo.” Turns a column’s highest rival token to your side and spins a web trap next door.'
    },
    transmute: {
      loreShortDesc: 'Turn top blocker into yours',
      loreDesc: '“Philosopher’s touch.” Warps the topmost rival or stone piece in a column into your own amber token.'
    },
    echo_drop: {
      loreShortDesc: 'Drop 2 tokens at once',
      loreDesc: '“Twin tuning forks.” Resonant acoustic waves drop two of your amber tokens stacked into one column.'
    },
    hydraulic_piston: {
      loreShortDesc: 'Swap two neighboring columns',
      loreDesc: '“Dwarven steam-ram.” Pushes the entire vertical stack of a column across to trade places with its neighbor.'
    },
    abyssal_upheaval: {
      loreShortDesc: 'Flip the entire board 180°',
      loreDesc: '“Cataclysmic table-turn.” Physically flips the entire cavern board and every column stack upside down.'
    },
    ouroboros_fang: {
      loreShortDesc: 'Devour 3 bases • Loop yours up',
      loreDesc: '“The eternal serpent.” Swallows the bottom of three columns—digesting foes into gold and regurgitating your pieces on top.'
    },
    croupier_jackpot: {
      loreShortDesc: 'Drop piece • Gild • Ring payout',
      loreDesc: '“The house always wins.” Drops your token, gilds the column above, and pays out coin for every active board ring.'
    },
    brimstone_beam: {
      loreShortDesc: 'Vaporize all foes in column',
      loreDesc: '“Blood-sulfur barrage.” Obliterates every rival and stone piece in an entire column while leaving yours untouched.'
    },
    basilisk_gaze: {
      loreShortDesc: 'Petrify foes & shatter for gold',
      loreDesc: '“Lethal reptilian stare.” Turns exposed rival tokens into stone and shatters one into a shower of gold.'
    },
    seraphim_halo: {
      loreShortDesc: 'Sanctify foe to yours + drop',
      loreDesc: '“Six-winged benediction.” Converts the highest rival or stone piece in the column to your side and drops another piece on top.'
    },
    dead_weight: {
      loreShortDesc: 'Curse • Spend mana to banish',
      loreDesc: '“Hexed burden.” Clutters your hand until you spend mana on any column to pulverize it forever.'
    },
    chalk_line: {
      loreShortDesc: "Snap chalk • Gild empty base",
      loreDesc: "“Plumb and true.” Marks an empty column’s foundation with a golden ring, or shakes loose two coins from an active stack."
    },
    miner_canary: {
      loreShortDesc: "Cleanse air • Draw & steady",
      loreDesc: "“Sings until the air sours.” Purges toxic spores from a column, draws a spell, and calms the trembling ceiling."
    },
    flint_striker: {
      loreShortDesc: "Crack top stone or spark Spice",
      loreDesc: "“Shower of hot sparks.” Splits an exposed stone blocker into coin and mana, or seeds an open slot with fiery Spice."
    },
    piton_spike: {
      loreShortDesc: "Stone step + Gilded ring above",
      loreDesc: "“Driven into solid rock.” Drops a stone foothold into the column and crowns the slot above it with gold."
    },
    copper_diviner: {
      loreShortDesc: "Dowse 3 cols for ring gold",
      loreDesc: "“Twitches over rich veins.” Pays out coin for nearby enchanted rings and coaxes gold from barren rock."
    },
    bat_whistle: {
      loreShortDesc: "Free echo • Draw, coin & rally",
      loreDesc: "“Heard only by wings in the dark.” Costs no mana; draws a card, pockets a coin, and steadies the roof when outnumbered."
    },
    shale_wedge: {
      loreShortDesc: "Knock out column base blocker",
      loreDesc: "“Undercut the foundation.” Chips away an enemy or stone piece at the very bottom of a column so the stack drops."
    },
    cobweb_spindle: {
      loreShortDesc: "Spin twin Web traps nearby",
      loreDesc: "“Sticky brood-thread.” Rigs neighboring open slots with spider webs that petrify incoming AI tokens into stone."
    },
    fool_magnet: {
      loreShortDesc: "Yank neighbor foe into Stone",
      loreDesc: "“Warped attraction.” Rips the top enemy token off a neighboring stack and slams it down here as dead stone."
    },
    lantern_oil: {
      loreShortDesc: "Burn top blocker -> Spice ring",
      loreDesc: "“Searing amber oil.” Incinerates a column’s top blocker and leaves the slot blazing with Volatile Spice."
    },
    seismic_tambourine: {
      loreShortDesc: "Quake shatters 2 board Stones",
      loreDesc: "“Jangling tremor-rings.” Vibrates at the exact pitch of petrified stone, cracking two blockers across the board into coin."
    },
    mushroom_ring: {
      loreShortDesc: "Gild slot • Draw 1 • Steady +2",
      loreDesc: "“Benevolent mycelium.” Replaces toxic spores with a golden fairy ring, drawing a fresh spell and calming the cavern."
    },
    slag_ladle: {
      loreShortDesc: "Smelt column Stone into yours",
      loreDesc: "“Foundry crucible pour.” Re-casts dead stone inside a column into glowing amber—or pours a fresh stone plug with refund mana."
    },
    grappling_hook: {
      loreShortDesc: "Hoist your buried token to top",
      loreDesc: "“Ratcheting brass winch.” Snags your deepest buried piece in the column and hauls it above every blocker."
    },
    prism_lens: {
      loreShortDesc: "Seed Amplifier ring & draw",
      loreDesc: "“Splits lantern-light into seven.” Imbues the next empty cell with a Wild Amplifier ring and illuminates a card."
    },
    centrifuge_drum: {
      loreShortDesc: "Fling top blocker next door",
      loreDesc: "“Separates gold from dross.” Hurls a column’s top blocker sideways into a neighboring lane as dead stone."
    },
    leech_jar: {
      loreShortDesc: "Drain rival to Stone +1 Mana",
      loreDesc: "“Sanguine apothecary cure.” Sucks the life out of a rival token—leaving neutral stone while refunding mana and stability."
    },
    powder_charge: {
      loreShortDesc: "Demolish column base blockers",
      loreDesc: "“Tamped demolition bundle.” Blows up two enemy or stone blockers near the bottom of a column, dropping upper pieces into place."
    },
    mirror_shard: {
      loreShortDesc: "Mirror-swap opposite columns",
      loreDesc: "“Through the cavern glass.” Trades an entire column stack with its mirror twin on the opposite side of the board."
    },
    gold_pan: {
      loreShortDesc: "Wash stone -> 2 Gilded rings",
      loreDesc: "“Swirl away the gravel.” Dissolves all stone blockers in a column and leaves gleaming Gilded rings behind."
    },
    tesla_pylon: {
      loreShortDesc: "Chain-zap 2 foes & +1 Mana",
      loreDesc: "“High-voltage arc.” Vaporizes an enemy piece in the column, leaps next door to zap another, and sparks back one mana."
    },
    sandworm_lure: {
      loreShortDesc: "Wyrm eats 3 column-base foes",
      loreDesc: "“Rhythmic thumping.” Lures a tunnel worm that swallows enemy and stone foundations across three adjacent columns."
    },
    astral_compass: {
      loreShortDesc: "Drop piece • Gild • Draw 2",
      loreDesc: "“Chart the subterranean stars.” Places your amber token, crowns it with a golden ring, and draws two fresh spells."
    },
    vampiric_siphon: {
      loreShortDesc: "Steal highest rival piece on board",
      loreDesc: "“Drinks from the apex.” Seizes the highest enemy token anywhere on the board and turns it warm amber."
    },
    tectonic_press: {
      loreShortDesc: "Crush 3-col stone & top foe",
      loreDesc: "“Triple-hammer ore crusher.” Pulverizes every stone blocker across three neighboring columns into gold coins."
    },
    twin_eclipse: {
      loreShortDesc: "Drop twin pieces side-by-side",
      loreDesc: "“Two moons align.” Drops two of your amber tokens side-by-side into adjacent columns in a single cast."
    },
    chronos_rewind: {
      loreShortDesc: "Unmake 2 highest rival pieces",
      loreDesc: "“Turn back the enemy’s hand.” Erases two exposed rival tokens from the board, draws a spell, and restores ceiling time."
    },
    philosopher_stone: {
      loreShortDesc: "Turn 2 board Stones into yours",
      loreDesc: "“The Red Work completed.” Awakens dead petrified stones across the board into glowing amber pieces and pure gold."
    },
    void_singularity: {
      loreShortDesc: "Pull nearby pieces into 1 spire",
      loreDesc: "“Inescapable gravity well.” Crushes the top blocker here and drags your nearby tokens laterally onto this spire."
    },
    ophanim_wheel: {
      loreShortDesc: "Wild-sanctify + drop + 2 Gilds",
      loreDesc: "“Wheels within wheels.” Turns a blocker into prismatic Wild light, drops your piece above it, and gilds neighboring columns."
    },
    ragnarok_anvil: {
      loreShortDesc: "Smash 2 blockers + drop + coin",
      loreDesc: "“Forged in the core.” Pulverizes two blockers in the target column, plants your amber token, and shores up the cavern."
    }
  },

  reserves: {
    fools_penny: {
      loreDesc: '“Heads you win.” Drops your piece and flips a crooked coin—usually minting rich gold and mana, unless it turns to stone.'
    },
    loaded_die: {
      loreDesc: '“High roller’s bone.” Drops your piece and rolls for bonus gold, stability, card draw, or a natural-6 full jackpot.'
    },
    anvil: {
      loreDesc: '“Crushing weight.” Drops onto an exposed rival or stone piece, pulverizing it for bounty gold.'
    },
    cave_bat: {
      loreDesc: '“Vampiric bite.” Drops your piece and latches onto the blocker below, converting it to your color.'
    },
    jalapeno_bomb: {
      loreDesc: '“Spicy demolition.” Drops your piece and detonates in a fiery cross, shattering nearby rival tokens.'
    },
    acid_slug: {
      loreDesc: '“Corrosive trail.” Drops your piece and dissolves every petrified stone in the column into gold coins.'
    },
    parasite_egg: {
      loreDesc: '“Silken brood.” Hatches on impact to spin sticky spider web traps into both neighboring columns.'
    },
    powder_keg: {
      loreDesc: '“Downward blast.” Drops your piece and blows away blockers underneath it for demolition gold.'
    },
    quicksilver_glob: {
      loreDesc: '“Slippery mercury.” Drops your piece and sinks underneath a rival or stone blocker below to convert it.'
    },
    midas_eye: {
      loreDesc: '“Golden touch.” Drops your piece, converts adjacent blockers to your side, and gilds the slot above.'
    },
    eclipse_idol: {
      loreDesc: '“Black sun totem.” Drops your piece, draws a spell, restores mana, and crowns the column with an Amplifier trap.'
    }
  },

  gambits: {
    shrinking_shroom: {
      loreDesc: '“Fun-sized tokens!” Visually shrinks your pieces and squeaks out bonus gold and stability every few drops.'
    },
    lucky_rabbit_paw: {
      loreDesc: '“Lucky charm.” Shores up starting cavern stability each floor and tips a gold coin whenever you cast a cheap spell.'
    },
    butter_crust: {
      loreDesc: '“Edge artisan.” Dropping tokens along the far left or right walls rewards bonus coin and stability.'
    },
    amber_flea: {
      loreDesc: '“Ancient resin.” Spawns an extra Gilded ring on every floor and makes Gilded slots pay out richer gold.'
    },
    plumb_bob: {
      loreDesc: '“True center.” Dropping tokens down the middle spire mints a gold coin and steadies the ceiling.'
    },
    dali_clock: {
      loreDesc: '“Persistence of memory.” Unlocks the AI’s inner column evaluation scores and discounts gravity-warping spells.'
    },
    echo_bell: {
      loreDesc: '“Ringing resonance.” Reserve tokens echo on impact, triggering their landing power a second time.'
    },
    coaster_apex: {
      loreDesc: '“Airtime momentum.” Dropping tokens in ascending left-to-right steps surges with bonus mana and gold.'
    },
    copper_retort: {
      loreDesc: '“Spellweaver’s flask.” Casting two arcane cards in the same turn distills refund mana and coin.'
    },
    obsidian_cat: {
      loreDesc: '“Nine lives.” Claws away the AI’s winning fourth piece once per floor and pays bounty coin on shatters.'
    },
    jalapeno_overdrive: {
      loreDesc: '“Spicy ignition.” Grants extra starting mana, and shattering tokens periodically converts a random foe to your side.'
    },
    jeweler_loupe: {
      loreDesc: '“Master appraiser.” Draws an extra opening card each floor and rewards gold when casting mastery spells.'
    },
    crimson_chalice: {
      loreDesc: '“Blood harvest.” Every token shattered on the board restores ceiling stability and mints gold.'
    },
    flywheel_coil: {
      loreDesc: '“Perpetual motion.” Every third token you drop onto the board sparks a burst of mana and coin.'
    },
    sacred_heart_prism: {
      loreDesc: '“Divine prism.” Spawns extra Amplifier rings, and landing on any enchanted ring draws a card and mana.'
    },
    alkahest_vial: {
      loreDesc: '“Universal solvent.” Grants extra starting mana and dissolves all stone on the board into gold upon floor victory.'
    },
    miner_helmet: {
      loreDesc: "“Bright brass reflector.” Illuminates an extra enchanted board ring on every floor and shores up starting ceiling stability."
    },
    tin_lunchbox: {
      loreDesc: "“Emergency shift rations.” Tucks away three extra gold coins every time you survive a cavern floor."
    },
    lodestone_ring: {
      loreDesc: "“Twin magnetic poles.” Rewards bonus coin and stability whenever you play down the second or sixth column."
    },
    chalk_pouch: {
      loreDesc: "“Dry grip for slick stone.” Your first side-pouch token deployed each floor sparks bonus mana and two gold coins."
    },
    spore_filter: {
      loreDesc: "“Activated charcoal canister.” Turns toxic Cursed Spores into harmless gold and stability, and seeds an extra Web trap."
    },
    brass_sextant: {
      loreDesc: "“Sight the downward slope.” Dropping three pieces in descending right-to-left steps sparks bonus mana and gold."
    },
    smuggler_dice: {
      loreDesc: "“Lead-filled ivory.” Guarantees one free Bazaar restock each floor and tips every dice or coin gamble in your favor."
    },
    spider_brooch: {
      loreDesc: "“Eight-legged cameo.” Seeds extra spider webs each floor and rewards gold and card draw whenever the rival steps into one."
    },
    quicksilver_hourglass: {
      loreDesc: "“Mercury flows fourfold.” Every fourth turn chimes with bonus mana, extra spell draw, and ceiling reinforcement."
    },
    blast_goggles: {
      loreDesc: "“Smoked quartz lenses.” Your first demolition shatter each turn channels shockwaves into bonus mana and stability."
    },
    gilded_pickaxe_head: {
      loreDesc: "“Solid gold point.” Grants floor starting coin, and your first drop into a fresh column crowns it with a Gilded ring."
    },
    void_prism_monocle: {
      loreDesc: "“Gaze beyond the veil.” Lets you hold one additional arcane card in hand and supercharges Wild Amplifier slots."
    },
    blood_anvil_crest: {
      loreDesc: "“Forged for overkill.” Fortifies you against Bosses and doubles the golden payout of multi-line or 5-in-a-row victories."
    },
    ouroboros_signet: {
      loreDesc: "“End is beginning.” Grants bonus starting mana, and the first spell you cast each floor echoes back into your draw pile."
    },
    phoenix_cinder: {
      loreDesc: "“Ashes of the deep.” Shores up starting stability, and once per floor erupts when the ceiling collapses—restoring time and blasting foes."
    },
    crown_of_magnificence: {
      loreDesc: "“Diadem of the deep king.” Crowns every floor with extra mana, an additional opening spell, a Gilded ring, and a Spice ring."
    }
  },

  wheel: {
    jackpot_hoard: 'A royal windfall of gold coins and a top-tier unlocked Reserve token!',
    pickpocket_gremlin: 'Steals half your gold—or garnishes half of next floor’s bounty if your pouch is nearly empty!',
    relic_vault: 'Cracks open an ancient vault containing a free Gambit Relic!',
    cave_in_hazard: 'Starts the next floor with falling stone blockers and a weakened ceiling!',
    arcane_surge: 'Charges the next floor with bonus mana and a volatile Jalapeño Bomb!',
    hex_of_abyss: 'Slips a Dead Weight stone curse into your deck and drains next floor’s mana!',
    gilded_blessing: 'Seeds the next cavern floor with three extra golden enchanted rings!',
    ai_headstart: 'The cavern guardian claims a two-token headstart on the next floor!',
    tectonic_reinforce: 'Reinforces the next cavern ceiling with extra turns of stability!'
  },

  bosses: {
    spore_queen: 'Every 3 turns, infects empty board slots with mana-draining Cursed Spores.',
    chronos_dali: 'Every 3 turns, flips the entire token stack upside down in the marked warning column.',
    petrifier_archon: 'Every 4 turns, turns your highest token in the fullest column into neutral stone.',
    mirror_virtuoso: 'Every 3 turns, swaps the colors of one of your tokens and an enemy token.',
    magma_leviathan: 'Every 3 turns, melts the bottom token of a column and shifts the stack down.',
    tectonic_behemoth: 'Every 3 turns, quakes the cavern ceiling (-1 Stability) and drops a stone blocker.',
    abyssal_lodestone: 'Every 3 turns, pulls adjacent tokens into its marked column—and shakes the board clean at half health!',
    void_weaver: 'Every 3 turns, spins cursed silk snares & drags a token sideways—and shakes the board clean at half health!',
    sovereign_tesseract: 'Shatter all 4 parallel boards, survive the Last-Board Upheaval, and conquer the 12-column rotating Ethereal Cylinder!'
  }
};

(function applyLoreTooltipsToCatalogs() {
  if (typeof CARD_CATALOG !== 'undefined') {
    for (const [id, data] of Object.entries(C4_LORE_TOOLTIPS.cards)) {
      if (CARD_CATALOG[id]) Object.assign(CARD_CATALOG[id], data);
    }
  }
  if (typeof RESERVE_CATALOG !== 'undefined') {
    for (const [id, data] of Object.entries(C4_LORE_TOOLTIPS.reserves)) {
      if (RESERVE_CATALOG[id]) Object.assign(RESERVE_CATALOG[id], data);
    }
  }
  if (typeof GAMBIT_CATALOG !== 'undefined') {
    for (const [id, data] of Object.entries(C4_LORE_TOOLTIPS.gambits)) {
      if (GAMBIT_CATALOG[id]) Object.assign(GAMBIT_CATALOG[id], data);
    }
  }
  if (typeof ROULETTE_WEDGES !== 'undefined' && Array.isArray(ROULETTE_WEDGES)) {
    ROULETTE_WEDGES.forEach((w) => {
      if (w && C4_LORE_TOOLTIPS.wheel[w.id]) {
        w.loreDesc = C4_LORE_TOOLTIPS.wheel[w.id];
      }
    });
  }
  if (typeof BOSS_ARCHETYPES !== 'undefined' && Array.isArray(BOSS_ARCHETYPES)) {
    BOSS_ARCHETYPES.forEach((b) => {
      if (b && C4_LORE_TOOLTIPS.bosses[b.id]) {
        b.loreRule = C4_LORE_TOOLTIPS.bosses[b.id];
      }
    });
  }
})();


// ============================================================================
// ONE-LINE ISAAC-STYLE SHOP WHISPERS FOR SIMPLIFIED BAZAAR & BOSS CHEST VIEW
// Boiled down to just the brief quoted lore blurb for shop pedestals/rows
// ============================================================================
const C4_SHOP_WHISPERS = {
  cards: {
    pebble: '“A humble wedge stone.”',
    oracle_peek: '“Guiding subterranean flame.”',
    loaded_knucklebones: '“Shaved ivory dice.”',
    leech_lancet: '“Forbidden surgical pact.”',
    petrified: '“Calcified ancient timber.”',
    jar_of_flies: '“Buzzing blind accompaniment.”',
    pickaxe: '“Heavy iron miner’s swing.”',
    guano_fertilizer: '“Pungent alchemical poultice.”',
    rusty_bear_trap: '“Serrated iron jaws.”',
    divining_wishbone: '“Snap for fortune.”',
    tar_bubble: '“Viscous black pitch.”',
    tectonic_anchor: '“Dwarven keystone press.”',
    sinkhole_chute: '“Unbolt the cellar.”',
    lodestone: '“Magnetic polarity.”',
    hibachi: '“Sizzling wok flare.”',
    alchemy_crucible: '“Transmuting acid.”',
    guillotine_blade: '“Weighted executioner.”',
    mercury_siphon: '“Alembic siphon tube.”',
    mimic_tooth: '“Ravenous treasure fang.”',
    inversion: '“As above, so below.”',
    pendulum_scythe: '“Clockwork crescent.”',
    wax_effigy: '“Sympathetic voodoo.”',
    transmute: '“Philosopher’s touch.”',
    echo_drop: '“Twin tuning forks.”',
    hydraulic_piston: '“Dwarven steam-ram.”',
    abyssal_upheaval: '“Cataclysmic table-turn.”',
    ouroboros_fang: '“The eternal serpent.”',
    croupier_jackpot: '“The house always wins.”',
    brimstone_beam: '“Blood-sulfur barrage.”',
    basilisk_gaze: '“Lethal reptilian stare.”',
    seraphim_halo: '“Six-winged benediction.”',
    dead_weight: '“Hexed burden.”',
    chalk_line: "“Snap the taut white cord.”",
    miner_canary: "“Sings in the deep dark.”",
    flint_striker: "“Sparks from iron and pyrite.”",
    piton_spike: "“Hammered into the cliffside.”",
    copper_diviner: "“Trembles over hidden gold.”",
    bat_whistle: "“Silent to mortal ears.”",
    shale_wedge: "“Driven beneath the base.”",
    cobweb_spindle: "“Wound with sticky cave silk.”",
    fool_magnet: "“Attracts all the wrong metal.”",
    lantern_oil: "“Rendered from blind leviathans.”",
    seismic_tambourine: "“Shakes brittle stone to dust.”",
    mushroom_ring: "“Glows with gentle gold.”",
    slag_ladle: "“Brimming with liquid amber.”",
    grappling_hook: "“Three prongs on a taut chain.”",
    prism_lens: "“Splits darkness into spectrums.”",
    centrifuge_drum: "“Whirring separation drum.”",
    leech_jar: "“Thirsty apothecary specimens.”",
    powder_charge: "“Short fuse, heavy boom.”",
    mirror_shard: "“Reflects the opposite wall.”",
    gold_pan: "“Color in the bottom of the pan!”",
    tesla_pylon: "“Hums with blue cavern lightning.”",
    sandworm_lure: "“Thump... thump... CRUNCH.”",
    astral_compass: "“Charts unseen ley-lines.”",
    vampiric_siphon: "“Drinks from the highest spire.”",
    tectonic_press: "“Three iron rams fall as one.”",
    twin_eclipse: "“Twin orbs fall in lockstep.”",
    chronos_rewind: "“Unwinds two enemy turns.”",
    philosopher_stone: "“Lead and stone into amber gold.”",
    void_singularity: "“Bends adjacent lanes inward.”",
    ophanim_wheel: "“Eyes of fire upon brass rims.”",
    ragnarok_anvil: "“Splits mountains and monarchs.”"
  },
  reserves: {
    fools_penny: '“Heads you win.”',
    loaded_die: '“High roller’s bone.”',
    anvil: '“Crushing deadweight.”',
    cave_bat: '“Vampiric night-fang.”',
    jalapeno_bomb: '“Spicy core demolition.”',
    acid_slug: '“Corrosive brine trail.”',
    parasite_egg: '“Silken spider clutch.”',
    powder_keg: '“Downward black-powder blast.”',
    quicksilver_glob: '“Slippery liquid metal.”',
    midas_eye: '“All-gilding gaze.”',
    eclipse_idol: '“Black sun totem.”'
  },
  gambits: {
    shrinking_shroom: '“Fun-sized tokens!”',
    lucky_rabbit_paw: '“Charm of the warren.”',
    butter_crust: '“Crispy golden edge.”',
    amber_flea: '“Trapped in golden resin.”',
    plumb_bob: '“True center weight.”',
    dali_clock: '“Persistence of memory.”',
    echo_bell: '“Ringing twin resonance.”',
    coaster_apex: '“Ascending airtime thrill.”',
    copper_retort: '“Spellweaver’s condensing flask.”',
    obsidian_cat: '“Nine lives.”',
    jalapeno_overdrive: '“Heartburn ignition.”',
    jeweler_loupe: '“Master appraiser’s eye.”',
    crimson_chalice: '“Sanguine blood harvest.”',
    flywheel_coil: '“Perpetual kinetic dynamo.”',
    sacred_heart_prism: '“Blessed prismatic radiance.”',
    alkahest_vial: '“Universal stone solvent.”',
    miner_helmet: "“Lights hidden seams in the dark.”",
    tin_lunchbox: "“Still holds three lucky coins.”",
    lodestone_ring: "“Hums along the inner flanks.”",
    chalk_pouch: "“Dusted with dry white rosin.”",
    spore_filter: "“Breathe easy in the spore-mist.”",
    brass_sextant: "“Measures the descending arc.”",
    smuggler_dice: "“Never rolls snake-eyes twice.”",
    spider_brooch: "“Every web vibrates back to you.”",
    quicksilver_hourglass: "“Strikes on the fourth beat.”",
    blast_goggles: "“Built for close-range blasts.”",
    gilded_pickaxe_head: "“Strikes gold on first swing.”",
    void_prism_monocle: "“Holds an extra spell in mind.”",
    blood_anvil_crest: "“Rewards overwhelming victory.”",
    ouroboros_signet: "“Your opening spell returns.”",
    phoenix_cinder: "“Blazes brightest at zero hour.”",
    crown_of_magnificence: "“Worn by the Sovereign below.”"
  }
};

(function applyShopWhispers() {
  if (typeof CARD_CATALOG !== 'undefined') {
    for (const [id, w] of Object.entries(C4_SHOP_WHISPERS.cards)) {
      if (CARD_CATALOG[id]) CARD_CATALOG[id].shopWhisper = w;
    }
  }
  if (typeof RESERVE_CATALOG !== 'undefined') {
    for (const [id, w] of Object.entries(C4_SHOP_WHISPERS.reserves)) {
      if (RESERVE_CATALOG[id]) RESERVE_CATALOG[id].shopWhisper = w;
    }
  }
  if (typeof GAMBIT_CATALOG !== 'undefined') {
    for (const [id, w] of Object.entries(C4_SHOP_WHISPERS.gambits)) {
      if (GAMBIT_CATALOG[id]) GAMBIT_CATALOG[id].shopWhisper = w;
    }
  }
})();
