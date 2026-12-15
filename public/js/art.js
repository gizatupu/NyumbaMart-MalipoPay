const TONES = {
  clay: { bg1: '#FBEDE3', bg2: '#F3D6C2', mid: '#E3A87F', deep: '#B45309', line: '#43332A' },
  sage: { bg1: '#EDF3E9', bg2: '#D8E6D0', mid: '#A8C39C', deep: '#3F6B4A', line: '#2F3B2E' },
  sand: { bg1: '#FAF1DD', bg2: '#F0DFB9', mid: '#E0C489', deep: '#A16207', line: '#43392A' },
  sky: { bg1: '#EAF1F7', bg2: '#D2E2EF', mid: '#A6C4DB', deep: '#2B5F8A', line: '#2C3A45' },
  rose: { bg1: '#FBECEC', bg2: '#F2D3D5', mid: '#DFA9AE', deep: '#A63D5A', line: '#45302F' },
  slate: { bg1: '#EFF0F2', bg2: '#DEE0E4', mid: '#BFC4CC', deep: '#374151', line: '#2F3136' },
};

const S = (p) => `fill="none" stroke="${p.line}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;

const renderers = {
  kettle: (p) => `
    <path d="M41 46h34l-3 36a8 8 0 0 1-8 7H52a8 8 0 0 1-8-7z" fill="${p.mid}" ${S(p)}/>
    <path d="M41 52c-10 2-14 10-12 18l6 2" ${S(p)}/>
    <path d="M75 52c10 0 13 6 13 12s-5 11-12 11" ${S(p)}/>
    <rect x="44" y="38" width="28" height="8" rx="4" fill="${p.deep}" ${S(p)}/>
    <circle cx="58" cy="35" r="2.4" fill="${p.line}"/>
    <rect x="52" y="62" width="12" height="12" rx="2" fill="#fff" opacity=".75"/>
    <path d="M48 93h24" ${S(p)}/>`,

  toaster: (p) => `
    <rect x="26" y="52" width="68" height="36" rx="9" fill="${p.mid}" ${S(p)}/>
    <rect x="34" y="58" width="20" height="5" rx="2.5" fill="${p.line}" opacity=".55"/>
    <rect x="58" y="58" width="20" height="5" rx="2.5" fill="${p.line}" opacity=".55"/>
    <circle cx="85" cy="74" r="4.5" fill="${p.deep}"/>
    <path d="M85 68v-8" ${S(p)}/>
    <path d="M26 79h68" stroke="${p.line}" stroke-width="1.4" opacity=".3"/>
    <path d="M40 88v6M80 88v6" ${S(p)}/>`,

  cooker: (p) => `
    <rect x="30" y="22" width="60" height="78" rx="5" fill="${p.mid}" ${S(p)}/>
    <rect x="35" y="27" width="50" height="24" rx="3" fill="#fff" opacity=".5"/>
    <circle cx="47" cy="35" r="4.5" fill="${p.deep}"/><circle cx="66" cy="35" r="4.5" fill="${p.deep}"/>
    <circle cx="47" cy="45" r="4.5" fill="${p.deep}"/><circle cx="66" cy="45" r="4.5" fill="${p.deep}"/>
    <rect x="36" y="58" width="48" height="34" rx="4" fill="${p.deep}" opacity=".85"/>
    <path d="M36 64h48" ${S(p)}/>
    <rect x="44" y="72" width="32" height="14" rx="3" fill="#fff" opacity=".18"/>
    <circle cx="78" cy="53" r="2.4" fill="${p.line}"/><circle cx="70" cy="53" r="2.4" fill="${p.line}"/>`,

  microwave: (p) => `
    <rect x="22" y="38" width="76" height="46" rx="6" fill="${p.mid}" ${S(p)}/>
    <rect x="28" y="44" width="44" height="34" rx="3" fill="#fff" opacity=".6" ${S(p)}/>
    <rect x="76" y="44" width="16" height="34" rx="3" fill="${p.deep}" opacity=".9"/>
    <circle cx="84" cy="52" r="2" fill="#fff" opacity=".8"/>
    <circle cx="84" cy="60" r="2" fill="#fff" opacity=".8"/>
    <circle cx="84" cy="68" r="2" fill="#fff" opacity=".8"/>
    <path d="M70 44v34" stroke="${p.line}" stroke-width="1.6" opacity=".4"/>`,

  fridge: (p) => `
    <rect x="38" y="18" width="44" height="84" rx="7" fill="${p.mid}" ${S(p)}/>
    <path d="M38 46h44" ${S(p)}/>
    <rect x="72" y="27" width="3" height="12" rx="1.5" fill="${p.line}"/>
    <rect x="72" y="55" width="3" height="16" rx="1.5" fill="${p.line}"/>
    <circle cx="60" cy="22" r="2" fill="${p.deep}"/>`,

  airfryer: (p) => `
    <path d="M36 48h48l-4 40a8 8 0 0 1-8 7H48a8 8 0 0 1-8-7z" fill="${p.mid}" ${S(p)}/>
    <rect x="43" y="39" width="34" height="11" rx="5.5" fill="${p.deep}" ${S(p)}/>
    <rect x="50" y="58" width="20" height="13" rx="3" fill="#fff" opacity=".7"/>
    <path d="M41 79h38" stroke="${p.line}" stroke-width="1.4" opacity=".35"/>
    <path d="M56 64h8" ${S(p)}/>`,

  sandwich: (p) => `
    <path d="M30 70a30 12 0 0 1 60 0v6a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6z" fill="${p.mid}" ${S(p)}/>
    <path d="M34 66 60 44l26 22" fill="${p.deep}" opacity=".85" ${S(p)}/>
    <circle cx="26" cy="76" r="4" fill="${p.deep}"/>
    <path d="M38 82h44" stroke="#fff" stroke-width="2" opacity=".5"/>`,

  blender: (p) => `
    <path d="M45 26h30l-5 40H50z" fill="#fff" opacity=".65" ${S(p)}/>
    <rect x="43" y="21" width="34" height="7" rx="3.5" fill="${p.deep}" ${S(p)}/>
    <rect x="43" y="66" width="34" height="27" rx="7" fill="${p.mid}" ${S(p)}/>
    <circle cx="60" cy="79" r="5" fill="#fff" opacity=".75"/>
    <path d="M52 66h16" ${S(p)}/>
    <path d="M52 44h16" stroke="${p.line}" stroke-width="1.3" opacity=".3"/>`,

  pot: (p) => `
    <path d="M34 52h52v20a13 13 0 0 1-13 13H47a13 13 0 0 1-13-13z" fill="${p.mid}" ${S(p)}/>
    <rect x="30" y="46" width="60" height="7" rx="3.5" fill="${p.deep}" ${S(p)}/>
    <path d="M30 56h-6M90 56h6" ${S(p)}/>
    <circle cx="60" cy="42" r="3" fill="${p.line}"/>
    <path d="M44 64h22" stroke="#fff" stroke-width="2.4" opacity=".55" stroke-linecap="round"/>`,

  pressure: (p) => `
    <path d="M34 54h52v18a13 13 0 0 1-13 13H47a13 13 0 0 1-13-13z" fill="${p.mid}" ${S(p)}/>
    <rect x="31" y="46" width="58" height="9" rx="4" fill="${p.deep}" ${S(p)}/>
    <rect x="54" y="34" width="12" height="9" rx="3" fill="${p.line}" opacity=".7"/>
    <path d="M56 38h8" stroke="#fff" stroke-width="1.5" opacity=".6"/>
    <path d="M38 50v6M82 50v6" ${S(p)}/>
    <path d="M46 66h20" stroke="#fff" stroke-width="2.2" opacity=".5" stroke-linecap="round"/>`,

  cookware: (p) => `
    <ellipse cx="52" cy="64" rx="27" ry="13" fill="${p.mid}" ${S(p)}/>
    <ellipse cx="52" cy="60" rx="21" ry="9" fill="#fff" opacity=".45"/>
    <path d="M79 64h16" stroke="${p.deep}" stroke-width="6" stroke-linecap="round"/>
    <path d="M88 64h10" stroke="${p.line}" stroke-width="2" stroke-linecap="round" opacity=".5"/>`,

  cutlery: (p) => `
    <path d="M40 26v18M34 26v12a6 6 0 0 0 12 0V26M40 44v50" ${S(p)}/>
    <path d="M58 26c6 8 6 20 0 28v40" ${S(p)}/>
    <ellipse cx="80" cy="38" rx="7" ry="11" fill="${p.mid}" ${S(p)}/>
    <path d="M80 49v45" ${S(p)}/>`,

  board: (p) => `
    <rect x="22" y="38" width="60" height="46" rx="7" fill="${p.mid}" ${S(p)}/>
    <circle cx="32" cy="48" r="3" fill="${p.bg1}"/>
    <rect x="82" y="57" width="12" height="8" rx="3" fill="${p.deep}"/>
    <path d="M32 62h40M32 70h26" stroke="${p.line}" stroke-width="1.3" opacity=".3"/>`,

  dinner: (p) => `
    <circle cx="50" cy="58" r="27" fill="${p.mid}" ${S(p)}/>
    <circle cx="50" cy="58" r="17" fill="#fff" opacity=".55" ${S(p)}/>
    <path d="M76 70a14 14 0 1 0 0 .1" fill="${p.deep}" opacity=".9" ${S(p)}/>`,

  jar: (p) => `
    <rect x="40" y="36" width="40" height="54" rx="6" fill="#fff" opacity=".6" ${S(p)}/>
    <rect x="37" y="27" width="46" height="11" rx="4" fill="${p.deep}" ${S(p)}/>
    <path d="M41 62h38v22a5 5 0 0 1-5 5H46a5 5 0 0 1-5-5z" fill="${p.mid}" opacity=".85"/>
    <path d="M50 46h20" stroke="${p.line}" stroke-width="1.3" opacity=".3"/>`,

  powder: (p) => `
    <path d="M36 34h48l-5 52a7 7 0 0 1-7 6H48a7 7 0 0 1-7-6z" fill="${p.mid}" ${S(p)}/>
    <rect x="40" y="27" width="40" height="9" rx="4" fill="${p.deep}" ${S(p)}/>
    <rect x="47" y="52" width="26" height="18" rx="3" fill="#fff" opacity=".8"/>
    <circle cx="60" cy="61" r="5" fill="${p.deep}" opacity=".8"/>`,

  bottle: (p) => `
    <rect x="46" y="34" width="28" height="56" rx="6" fill="${p.mid}" ${S(p)}/>
    <rect x="53" y="24" width="14" height="11" rx="3" fill="${p.deep}" ${S(p)}/>
    <rect x="50" y="50" width="20" height="20" rx="2" fill="#fff" opacity=".8"/>
    <path d="M54 60h12M54 65h8" stroke="${p.deep}" stroke-width="1.6" opacity=".7"/>`,

  spray: (p) => `
    <rect x="48" y="44" width="26" height="46" rx="6" fill="${p.mid}" ${S(p)}/>
    <path d="M53 44V32h9l9-6v9l-9 5" ${S(p)}/>
    <rect x="51" y="56" width="20" height="18" rx="2" fill="#fff" opacity=".8"/>
    <path d="M55 65h12" stroke="${p.deep}" stroke-width="1.6"/>`,

  toiletcleaner: (p) => `
    <path d="M50 48h24v36a6 6 0 0 1-6 6H56a6 6 0 0 1-6-6z" fill="${p.mid}" ${S(p)}/>
    <path d="M50 48c0-8-7-11-7-19h14v19" ${S(p)}/>
    <rect x="55" y="60" width="14" height="16" rx="2" fill="#fff" opacity=".8"/>`,

  bleach: (p) => `
    <path d="M47 32h26v52a6 6 0 0 1-6 6H53a6 6 0 0 1-6-6z" fill="${p.mid}" ${S(p)}/>
    <rect x="54" y="22" width="12" height="10" rx="3" fill="${p.deep}" ${S(p)}/>
    <path d="M52 48h16v20H52z" fill="#fff" opacity=".8"/>
    <path d="M55 58h10" stroke="${p.deep}" stroke-width="1.8"/>`,

  tissue: (p) => `
    <rect x="34" y="42" width="46" height="40" rx="10" fill="${p.mid}" ${S(p)}/>
    <ellipse cx="57" cy="42" rx="23" ry="8" fill="${p.bg2}" ${S(p)}/>
    <ellipse cx="57" cy="42" rx="9" ry="3.4" fill="${p.bg1}" ${S(p)}/>
    <path d="M80 56h12c3 0 5 2 5 5s-2 5-5 5H80" fill="#fff" opacity=".85" ${S(p)}/>`,

  mop: (p) => `
    <path d="M74 22 46 76" ${S(p)} stroke-width="4"/>
    <path d="M34 74h30l6 14H28z" fill="${p.mid}" ${S(p)}/>
    <path d="M36 88h32" stroke="${p.deep}" stroke-width="4" stroke-linecap="round"/>
    <path d="M40 80v8M52 80v8M64 80v8" stroke="${p.line}" stroke-width="1.4" opacity=".4"/>`,

  spinmop: (p) => `
    <path d="M74 20 48 66" ${S(p)} stroke-width="4"/>
    <path d="M36 66h28l4 12H32z" fill="${p.mid}" ${S(p)}/>
    <path d="M28 82h52l-4 12a6 6 0 0 1-6 5H38a6 6 0 0 1-6-5z" fill="${p.bg2}" ${S(p)}/>
    <path d="M38 88h32" stroke="${p.deep}" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,

  broom: (p) => `
    <path d="M70 22 52 64" ${S(p)} stroke-width="4"/>
    <path d="M40 64h28l10 28H30z" fill="${p.mid}" ${S(p)}/>
    <path d="M40 74h32M38 84h36" stroke="${p.line}" stroke-width="1.3" opacity=".4"/>`,

  bin: (p) => `
    <path d="M38 42h44l-4 46a7 7 0 0 1-7 6H49a7 7 0 0 1-7-6z" fill="${p.mid}" ${S(p)}/>
    <rect x="33" y="33" width="54" height="10" rx="5" fill="${p.deep}" ${S(p)}/>
    <path d="M42 72h36" stroke="${p.line}" stroke-width="1.4" opacity=".3"/>
    <rect x="53" y="88" width="14" height="5" rx="2.5" fill="${p.deep}"/>`,

  basket: (p) => `
    <path d="M30 46h60l-6 44a7 7 0 0 1-7 6H43a7 7 0 0 1-7-6z" fill="${p.mid}" ${S(p)}/>
    <path d="M38 46c0-14 44-14 44 0" ${S(p)}/>
    <path d="M42 58h36M41 68h38M42 78h36" stroke="${p.line}" stroke-width="1.4" opacity=".35"/>`,

  bedding: (p) => `
    <rect x="24" y="56" width="72" height="28" rx="6" fill="${p.mid}" ${S(p)}/>
    <path d="M24 68h72" stroke="${p.deep}" stroke-width="4" opacity=".55"/>
    <rect x="30" y="38" width="32" height="20" rx="7" fill="#fff" opacity=".9" ${S(p)}/>
    <path d="M38 48h16" stroke="${p.line}" stroke-width="1.2" opacity=".25"/>
    <path d="M40 84v6M80 84v6" ${S(p)}/>`,

  pillow: (p) => `
    <path d="M30 44c0-5 4-8 9-8h42c5 0 9 3 9 8v32c0 5-4 8-9 8H39c-5 0-9-3-9-8z" fill="#fff" opacity=".85" ${S(p)}/>
    <path d="M38 46c8 6 36 6 44 0M38 78c8-6 36-6 44 0" stroke="${p.line}" stroke-width="1.4" opacity=".3"/>
    <path d="M34 54h52" stroke="${p.deep}" stroke-width="3" opacity=".25"/>`,

  blanket: (p) => `
    <rect x="26" y="40" width="68" height="42" rx="6" fill="${p.mid}" ${S(p)}/>
    <path d="M26 54h68M26 68h68" stroke="#fff" stroke-width="3" opacity=".5"/>
    <path d="M32 82v8M42 82v8M52 82v8M62 82v8M72 82v8M82 82v8" stroke="${p.deep}" stroke-width="2.4" stroke-linecap="round"/>`,

  towel: (p) => `
    <rect x="30" y="40" width="60" height="16" rx="5" fill="${p.mid}" ${S(p)}/>
    <rect x="30" y="56" width="60" height="16" rx="5" fill="#fff" opacity=".8" ${S(p)}/>
    <rect x="30" y="72" width="60" height="14" rx="5" fill="${p.deep}" opacity=".8" ${S(p)}/>
    <path d="M40 48h40M40 64h40" stroke="${p.line}" stroke-width="1.3" opacity=".3"/>`,

  shower: (p) => `
    <path d="M24 30h72" ${S(p)}/>
    <path d="M32 30c0 6 6 10 6 24s-4 24-4 32h52c0-8-4-18-4-32s6-18 6-24" fill="${p.mid}" opacity=".85" ${S(p)}/>
    <circle cx="40" cy="30" r="2.5" fill="${p.deep}"/><circle cx="54" cy="30" r="2.5" fill="${p.deep}"/>
    <circle cx="68" cy="30" r="2.5" fill="${p.deep}"/><circle cx="82" cy="30" r="2.5" fill="${p.deep}"/>
    <path d="M44 50h32M44 62h32" stroke="#fff" stroke-width="2" opacity=".45"/>`,

  rack: (p) => `
    <path d="M32 30v66M88 30v66" ${S(p)}/>
    <path d="M32 40h56M32 62h56M32 84h56" stroke="${p.deep}" stroke-width="5" stroke-linecap="round"/>
    <path d="M40 30v66M80 30v66" stroke="${p.line}" stroke-width="1.2" opacity=".2"/>
    <rect x="40" y="44" width="14" height="14" rx="3" fill="${p.mid}"/>
    <rect x="62" y="66" width="16" height="14" rx="3" fill="${p.mid}"/>`,

  box: (p) => `
    <rect x="28" y="52" width="64" height="34" rx="4" fill="${p.mid}" ${S(p)}/>
    <path d="M28 62h64" stroke="${p.deep}" stroke-width="4" opacity=".6"/>
    <rect x="40" y="30" width="44" height="22" rx="4" fill="${p.bg2}" ${S(p)}/>
    <path d="M40 38h44" stroke="${p.deep}" stroke-width="3.4" opacity=".5"/>`,

  clock: (p) => `
    <circle cx="60" cy="60" r="30" fill="#fff" opacity=".9" ${S(p)}/>
    <circle cx="60" cy="60" r="2.4" fill="${p.deep}"/>
    <path d="M60 40v20l13 8" stroke="${p.deep}" stroke-width="3" stroke-linecap="round"/>
    <path d="M60 32v4M60 84v4M32 60h4M84 60h4" stroke="${p.line}" stroke-width="2" stroke-linecap="round" opacity=".5"/>`,

  iron: (p) => `
    <path d="M30 68c0-16 12-26 28-26h20c8 0 14 6 14 14v8H30z" fill="${p.mid}" ${S(p)}/>
    <path d="M22 74h84l-6 10H30z" fill="${p.deep}" ${S(p)}/>
    <path d="M52 42v-8a6 6 0 0 1 6-6h10" ${S(p)}/>
    <path d="M46 60h24" stroke="#fff" stroke-width="2.2" opacity=".6" stroke-linecap="round"/>`,

  ironboard: (p) => `
    <path d="M22 52h62l10 12H30z" fill="${p.mid}" ${S(p)}/>
    <path d="M40 64 34 92M70 64l8 28M44 78h26" ${S(p)}/>
    <path d="M52 40h16l4 12H48z" fill="${p.deep}" opacity=".85" ${S(p)}/>`,

  cable: (p) => `
    <rect x="24" y="44" width="58" height="30" rx="6" fill="${p.mid}" ${S(p)}/>
    <circle cx="38" cy="59" r="5" fill="${p.bg1}" ${S(p)}/>
    <circle cx="54" cy="59" r="5" fill="${p.bg1}" ${S(p)}/>
    <circle cx="70" cy="59" r="5" fill="${p.bg1}" ${S(p)}/>
    <path d="M82 59h8c6 0 8-6 8-12" ${S(p)}/>
    <path d="M38 74v6M70 74v6" stroke="${p.line}" stroke-width="2" opacity=".4"/>`,

  phone: (p) => `
    <rect x="40" y="20" width="40" height="80" rx="8" fill="${p.deep}" ${S(p)}/>
    <rect x="44" y="29" width="32" height="60" rx="3" fill="${p.bg1}" ${S(p)}/>
    <circle cx="60" cy="94" r="2.2" fill="#fff" opacity=".8"/>
    <circle cx="52" cy="40" r="4" fill="${p.mid}"/><circle cx="60" cy="40" r="4" fill="${p.mid}"/><circle cx="68" cy="40" r="4" fill="${p.mid}"/>
    <rect x="49" y="52" width="22" height="3" rx="1.5" fill="${p.line}" opacity=".28"/>
    <rect x="49" y="60" width="16" height="3" rx="1.5" fill="${p.line}" opacity=".28"/>
    <rect x="49" y="72" width="22" height="9" rx="2" fill="${p.mid}" opacity=".55"/>`,

  tv: (p) => `
    <rect x="16" y="30" width="88" height="54" rx="5" fill="${p.deep}" ${S(p)}/>
    <rect x="21" y="35" width="78" height="44" rx="3" fill="${p.mid}" opacity=".85"/>
    <path d="M21 79 51 35" stroke="#fff" stroke-width="7" opacity=".16"/>
    <path d="M52 86h16l4 8H48z" fill="${p.deep}" ${S(p)}/>
    <path d="M40 98h40" ${S(p)}/>`,

  laptop: (p) => `
    <rect x="28" y="28" width="64" height="44" rx="4" fill="${p.deep}" ${S(p)}/>
    <rect x="33" y="33" width="54" height="34" rx="2" fill="${p.bg1}" opacity=".92"/>
    <path d="M16 78h88l6 10H10z" fill="${p.mid}" ${S(p)}/>
    <path d="M50 83h20" stroke="${p.line}" stroke-width="2.4" opacity=".45" stroke-linecap="round"/>`,

  headphones: (p) => `
    <path d="M32 66V54a28 28 0 0 1 56 0v12" ${S(p)}/>
    <rect x="22" y="62" width="16" height="28" rx="7" fill="${p.mid}" ${S(p)}/>
    <rect x="82" y="62" width="16" height="28" rx="7" fill="${p.mid}" ${S(p)}/>
    <path d="M38 82h8M74 82h8" stroke="${p.line}" stroke-width="2" opacity=".4" stroke-linecap="round"/>`,

  speaker: (p) => `
    <rect x="42" y="18" width="36" height="84" rx="9" fill="${p.deep}" ${S(p)}/>
    <circle cx="60" cy="44" r="11" fill="${p.bg1}" ${S(p)}/>
    <circle cx="60" cy="74" r="7" fill="${p.bg1}" ${S(p)}/>
    <path d="M54 25h12" stroke="#fff" stroke-width="2" opacity=".55" stroke-linecap="round"/>`,

  fan: (p) => `
    <circle cx="60" cy="44" r="23" fill="${p.mid}" ${S(p)}/>
    <circle cx="60" cy="44" r="5.5" fill="${p.deep}"/>
    <path d="M60 44c0-9 6-14 11-14s7 7 2 11M60 44c-9 0-14 6-14 11s7 7 11 2M60 44c0 9-6 14-11 14s-7-7-2-11" ${S(p)}/>
    <path d="M60 67v18M45 94h30" ${S(p)}/>`,

  vacuum: (p) => `
    <rect x="20" y="58" width="50" height="30" rx="9" fill="${p.mid}" ${S(p)}/>
    <circle cx="34" cy="90" r="5" fill="${p.deep}" ${S(p)}/>
    <circle cx="56" cy="90" r="5" fill="${p.deep}" ${S(p)}/>
    <path d="M70 64c12-8 14-22 8-32" ${S(p)}/>
    <path d="M78 32l6 6" ${S(p)}/>
    <path d="M26 58c3-10 10-16 20-16" ${S(p)}/>`,

  printer: (p) => `
    <rect x="24" y="54" width="72" height="28" rx="5" fill="${p.mid}" ${S(p)}/>
    <rect x="38" y="30" width="44" height="24" rx="3" fill="#fff" opacity=".9" ${S(p)}/>
    <rect x="40" y="66" width="40" height="22" rx="2" fill="#fff" opacity=".85" ${S(p)}/>
    <path d="M50 76h20" stroke="${p.line}" stroke-width="2" opacity=".4" stroke-linecap="round"/>
    <circle cx="86" cy="62" r="2.4" fill="${p.deep}"/>`,

  router: (p) => `
    <rect x="24" y="66" width="72" height="20" rx="7" fill="${p.deep}" ${S(p)}/>
    <path d="M42 66V46M78 66V46M42 46 34 34M78 46l8-12" ${S(p)}/>
    <circle cx="38" cy="76" r="2.2" fill="#fff" opacity=".85"/>
    <circle cx="48" cy="76" r="2.2" fill="#fff" opacity=".5"/>
    <circle cx="58" cy="76" r="2.2" fill="#fff" opacity=".85"/>`,

  powerbank: (p) => `
    <rect x="36" y="24" width="48" height="72" rx="9" fill="${p.deep}" ${S(p)}/>
    <rect x="46" y="44" width="28" height="16" rx="3" fill="${p.bg1}" opacity=".92"/>
    <path d="M58 47l-6 8h6l-2 6 8-9h-6z" fill="${p.deep}"/>
    <path d="M52 32h16" stroke="#fff" stroke-width="2" opacity=".5" stroke-linecap="round"/>
    <path d="M52 84h16" stroke="#fff" stroke-width="2" opacity=".3" stroke-linecap="round"/>`,

  ups: (p) => `
    <rect x="22" y="44" width="76" height="42" rx="5" fill="${p.mid}" ${S(p)}/>
    <rect x="30" y="52" width="34" height="16" rx="2" fill="${p.bg1}" opacity=".92"/>
    <circle cx="82" cy="56" r="4" fill="${p.deep}"/>
    <path d="M32 78h56" stroke="${p.line}" stroke-width="1.6" opacity=".35"/>
    <path d="M44 86v6M76 86v6" ${S(p)}/>`,

  solar: (p) => `
    <rect x="24" y="24" width="56" height="30" rx="3" fill="${p.deep}" ${S(p)}/>
    <path d="M24 34h56M24 44h56M42 24v30M62 24v30" stroke="#fff" stroke-width="1.3" opacity=".35"/>
    <path d="M52 54v10" ${S(p)}/>
    <path d="M36 64h32l7 26H29z" fill="${p.mid}" ${S(p)}/>
    <path d="M62 72l-4 8h6l-2 6 6-9h-5z" fill="${p.deep}"/>`,

  keyboard: (p) => `
    <rect x="16" y="46" width="88" height="34" rx="5" fill="${p.mid}" ${S(p)}/>
    <g fill="${p.deep}" opacity=".7">
      <rect x="24" y="54" width="8" height="6" rx="1.5"/><rect x="36" y="54" width="8" height="6" rx="1.5"/>
      <rect x="48" y="54" width="8" height="6" rx="1.5"/><rect x="60" y="54" width="8" height="6" rx="1.5"/>
      <rect x="72" y="54" width="8" height="6" rx="1.5"/><rect x="84" y="54" width="8" height="6" rx="1.5"/>
      <rect x="28" y="66" width="60" height="6" rx="1.5"/>
    </g>
    <path d="M16 88h88" ${S(p)}/>`,

  drive: (p) => `
    <rect x="24" y="38" width="72" height="44" rx="6" fill="${p.mid}" ${S(p)}/>
    <rect x="32" y="46" width="42" height="28" rx="3" fill="#fff" opacity=".55"/>
    <circle cx="86" cy="52" r="2.4" fill="${p.deep}"/>
    <path d="M60 82v8" ${S(p)}/>
    <rect x="46" y="90" width="28" height="6" rx="3" fill="${p.deep}"/>`,

  dispenser: (p) => `
    <rect x="38" y="24" width="44" height="72" rx="6" fill="${p.mid}" ${S(p)}/>
    <rect x="46" y="32" width="12" height="18" rx="3" fill="${p.bg1}"/>
    <rect x="64" y="32" width="12" height="18" rx="3" fill="${p.deep}" opacity=".75"/>
    <path d="M52 58h16" ${S(p)}/>
    <rect x="44" y="68" width="32" height="20" rx="3" fill="${p.deep}" opacity=".22"/>
    <path d="M82 58h8v10" ${S(p)}/>`,

  ac: (p) => `
    <rect x="16" y="40" width="88" height="30" rx="8" fill="#fff" opacity=".94" ${S(p)}/>
    <path d="M24 63h72" ${S(p)}/>
    <path d="M38 70c-4 8-2 14 2 18M56 70c-4 8-2 14 2 18M74 70c-4 8-2 14 2 18" ${S(p)}/>
    <circle cx="94" cy="49" r="2" fill="${p.deep}"/>`,
};

const FALLBACK = renderers.box;

export function productArt(kind, tone = 'clay', fill = false) {
  const p = TONES[tone] || TONES.clay;
  const shape = (renderers[kind] || FALLBACK)(p);
  return `<svg class="art${fill ? ' art--fill' : ''}" viewBox="0 0 120 120" preserveAspectRatio="${fill ? 'xMidYMid slice' : 'xMidYMid meet'}" aria-hidden="true">
    <defs>
      <linearGradient id="bg-${tone}-${kind}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${p.bg1}"/><stop offset="1" stop-color="${p.bg2}"/>
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#bg-${tone}-${kind})"/>
    <circle cx="96" cy="24" r="16" fill="#fff" opacity=".22"/>
    <ellipse cx="60" cy="99" rx="30" ry="4.5" fill="${p.line}" opacity=".1"/>
    ${shape}
  </svg>`;
}

export const toneFor = (tone) => (TONES[tone] ? tone : 'clay');
