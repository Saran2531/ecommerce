import fs from 'fs';
import path from 'path';

export function ensureProductSvgs() {
  const dir = path.resolve(process.cwd(), 'public', 'assets', 'products');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const svgs: Record<string, string> = {
    'hero-banner.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 560" fill="none">
      <defs>
        <linearGradient id="hb-bg" x1="0" y1="0" x2="1200" y2="560" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0F172A"/>
          <stop offset="55%" stop-color="#1E3A8A"/>
          <stop offset="100%" stop-color="#2874F0"/>
        </linearGradient>
        <radialGradient id="hb-glow1" cx="0.72" cy="0.35" r="0.45">
          <stop offset="0%" stop-color="#60A5FA" stop-opacity="0.42"/>
          <stop offset="100%" stop-color="#60A5FA" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="hb-glow2" cx="0.25" cy="0.8" r="0.4">
          <stop offset="0%" stop-color="#FB641B" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#FB641B" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="hb-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0.04"/>
        </linearGradient>
        <linearGradient id="hb-metal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#E2E8F0"/>
          <stop offset="50%" stop-color="#94A3B8"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <rect width="1200" height="560" fill="url(#hb-bg)"/>
      <rect width="1200" height="560" fill="url(#hb-glow1)"/>
      <rect width="1200" height="560" fill="url(#hb-glow2)"/>
      <path d="M0 440 Q360 390 720 450 T1200 410 L1200 560 L0 560 Z" fill="#0B1220" fill-opacity="0.5"/>
      <!-- Studio Pedestal Discs -->
      <ellipse cx="420" cy="445" rx="200" ry="26" fill="#000000" fill-opacity="0.35"/>
      <ellipse cx="830" cy="430" rx="220" ry="28" fill="#000000" fill-opacity="0.38"/>
      <!-- Laptop Left Showcase -->
      <g transform="translate(170, 145)">
        <rect x="44" y="12" width="332" height="214" rx="16" fill="#0F172A" stroke="url(#hb-metal)" stroke-width="5"/>
        <rect x="58" y="26" width="304" height="186" rx="8" fill="#1E293B"/>
        <rect x="58" y="26" width="304" height="186" rx="8" fill="url(#hb-glass)"/>
        <circle cx="210" cy="119" r="56" fill="#2874F0" fill-opacity="0.45"/>
        <path d="M180 119 L204 143 L242 97" stroke="#F8FAFC" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M12 232 H408 L386 258 H34 Z" fill="url(#hb-metal)"/>
        <rect x="174" y="234" width="72" height="6" rx="3" fill="#475569"/>
      </g>
      <!-- Flagship Smartphone Center -->
      <g transform="translate(515, 76)">
        <rect x="0" y="0" width="214" height="378" rx="34" fill="#0F172A" stroke="url(#hb-metal)" stroke-width="6"/>
        <rect x="14" y="14" width="186" height="350" rx="24" fill="#1D4ED8"/>
        <rect x="14" y="14" width="186" height="350" rx="24" fill="url(#hb-glass)"/>
        <rect x="76" y="24" width="62" height="13" rx="6.5" fill="#0F172A"/>
        <circle cx="107" cy="148" r="52" fill="#FFFFFF" fill-opacity="0.14" stroke="#93C5FD" stroke-width="2"/>
        <circle cx="107" cy="148" r="32" fill="#38BDF8" fill-opacity="0.45"/>
        <rect x="44" y="236" width="126" height="14" rx="7" fill="#FFFFFF" fill-opacity="0.9"/>
        <rect x="64" y="262" width="86" height="10" rx="5" fill="#BFDBFE" fill-opacity="0.75"/>
        <rect x="44" y="302" width="126" height="34" rx="10" fill="#FB641B"/>
      </g>
      <!-- Studio Headphones Right -->
      <g transform="translate(770, 92)">
        <circle cx="150" cy="175" r="145" fill="#FFFFFF" fill-opacity="0.06" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="2"/>
        <path d="M62 185 C62 104 102 58 150 58 C198 58 238 104 238 185" stroke="#E2E8F0" stroke-width="22" stroke-linecap="round"/>
        <path d="M74 176 C74 114 108 74 150 74 C192 74 226 114 226 176" stroke="#334155" stroke-width="8" stroke-linecap="round"/>
        <rect x="38" y="160" width="46" height="106" rx="22" fill="#0F172A" stroke="#64748B" stroke-width="3"/>
        <rect x="216" y="160" width="46" height="106" rx="22" fill="#0F172A" stroke="#64748B" stroke-width="3"/>
        <circle cx="61" cy="213" r="12" fill="#FB641B"/>
        <circle cx="239" cy="213" r="12" fill="#FB641B"/>
      </g>
    </svg>`,

    'smartphone.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <radialGradient id="sp-halo" cx="0.5" cy="0.45" r="0.45">
          <stop offset="0%" stop-color="#DBEAFE"/>
          <stop offset="70%" stop-color="#EFF6FF" stop-opacity="0.6"/>
          <stop offset="100%" stop-color="#F8FAFC" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="sp-frame" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#E2E8F0"/>
          <stop offset="45%" stop-color="#94A3B8"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
        <linearGradient id="sp-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0F172A"/>
          <stop offset="50%" stop-color="#1D4ED8"/>
          <stop offset="100%" stop-color="#38BDF8"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="228" r="185" fill="url(#sp-halo)"/>
      <ellipse cx="240" cy="414" rx="96" ry="14" fill="#0F172A" fill-opacity="0.16"/>
      <rect x="148" y="64" width="184" height="346" rx="34" fill="#0F172A" stroke="url(#sp-frame)" stroke-width="7"/>
      <rect x="160" y="76" width="160" height="322" rx="24" fill="url(#sp-screen)"/>
      <path d="M160 155 Q240 115 320 185 L320 398 L160 398 Z" fill="#FFFFFF" fill-opacity="0.08"/>
      <rect x="208" y="88" width="64" height="14" rx="7" fill="#0F172A"/>
      <circle cx="256" cy="95" r="3" fill="#38BDF8"/>
      <circle cx="240" cy="194" r="46" fill="#FFFFFF" fill-opacity="0.16" stroke="#93C5FD" stroke-width="2"/>
      <circle cx="240" cy="194" r="24" fill="#60A5FA" fill-opacity="0.65"/>
      <rect x="184" y="266" width="112" height="14" rx="7" fill="#FFFFFF" fill-opacity="0.9"/>
      <rect x="202" y="290" width="76" height="9" rx="4.5" fill="#BFDBFE" fill-opacity="0.8"/>
      <rect x="188" y="336" width="104" height="28" rx="14" fill="#FB641B"/>
      <rect x="210" y="384" width="60" height="4" rx="2" fill="#FFFFFF" fill-opacity="0.65"/>
    </svg>`,

    'smartphone-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="spd-back" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#F1F5F9"/>
          <stop offset="50%" stop-color="#CBD5E1"/>
          <stop offset="100%" stop-color="#94A3B8"/>
        </linearGradient>
        <radialGradient id="spd-lens" cx="0.35" cy="0.35" r="0.65">
          <stop offset="0%" stop-color="#60A5FA"/>
          <stop offset="45%" stop-color="#1E3A8A"/>
          <stop offset="100%" stop-color="#090D16"/>
        </radialGradient>
      </defs>
      <circle cx="240" cy="235" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="414" rx="105" ry="14" fill="#0F172A" fill-opacity="0.14"/>
      <rect x="148" y="64" width="184" height="346" rx="34" fill="url(#spd-back)" stroke="#64748B" stroke-width="5"/>
      <!-- Pro Triple Camera Island -->
      <rect x="166" y="84" width="104" height="108" rx="22" fill="#1E293B" stroke="#94A3B8" stroke-width="3"/>
      <circle cx="196" cy="116" r="20" fill="#0F172A" stroke="#CBD5E1" stroke-width="3"/>
      <circle cx="196" cy="116" r="12" fill="url(#spd-lens)"/>
      <circle cx="196" cy="160" r="20" fill="#0F172A" stroke="#CBD5E1" stroke-width="3"/>
      <circle cx="196" cy="160" r="12" fill="url(#spd-lens)"/>
      <circle cx="242" cy="138" r="20" fill="#0F172A" stroke="#CBD5E1" stroke-width="3"/>
      <circle cx="242" cy="138" r="12" fill="url(#spd-lens)"/>
      <circle cx="242" cy="103" r="6" fill="#FEF08A"/>
      <!-- Titanium Mag Ring -->
      <circle cx="240" cy="268" r="44" stroke="#64748B" stroke-opacity="0.45" stroke-width="8"/>
      <rect x="236" y="318" width="8" height="22" rx="4" fill="#64748B" fill-opacity="0.45"/>
      <rect x="218" y="370" width="44" height="8" rx="4" fill="#475569" fill-opacity="0.4"/>
    </svg>`,

    'headphones.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <radialGradient id="hp-halo" cx="0.5" cy="0.48" r="0.45">
          <stop offset="0%" stop-color="#DBEAFE"/>
          <stop offset="100%" stop-color="#F8FAFC" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="hp-band" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#334155"/>
          <stop offset="50%" stop-color="#0F172A"/>
          <stop offset="100%" stop-color="#1E293B"/>
        </linearGradient>
        <linearGradient id="hp-cup" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#090D16"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="235" r="185" fill="url(#hp-halo)"/>
      <ellipse cx="240" cy="396" rx="120" ry="15" fill="#0F172A" fill-opacity="0.16"/>
      <path d="M126 244 C126 148 174 96 240 96 C306 96 354 148 354 244" stroke="url(#hp-band)" stroke-width="26" stroke-linecap="round"/>
      <path d="M142 232 C142 158 184 114 240 114 C296 114 338 158 338 232" stroke="#64748B" stroke-width="7" stroke-linecap="round"/>
      <rect x="94" y="218" width="56" height="124" rx="26" fill="url(#hp-cup)" stroke="#475569" stroke-width="3"/>
      <rect x="142" y="228" width="22" height="104" rx="11" fill="#334155"/>
      <rect x="330" y="218" width="56" height="124" rx="26" fill="url(#hp-cup)" stroke="#475569" stroke-width="3"/>
      <rect x="316" y="228" width="22" height="104" rx="11" fill="#334155"/>
      <circle cx="122" cy="280" r="14" fill="#2874F0"/>
      <circle cx="122" cy="280" r="6" fill="#93C5FD"/>
      <circle cx="358" cy="280" r="14" fill="#2874F0"/>
      <circle cx="358" cy="280" r="6" fill="#93C5FD"/>
    </svg>`,

    'headphones-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <radialGradient id="hpd-driver" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stop-color="#38BDF8"/>
          <stop offset="45%" stop-color="#1D4ED8"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </radialGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="408" rx="110" ry="14" fill="#0F172A" fill-opacity="0.14"/>
      <rect x="130" y="96" width="220" height="278" rx="88" fill="#1E293B" stroke="#64748B" stroke-width="6"/>
      <rect x="156" y="122" width="168" height="226" rx="68" fill="#0F172A" stroke="#334155" stroke-width="4"/>
      <circle cx="240" cy="235" r="64" fill="url(#hpd-driver)" stroke="#93C5FD" stroke-width="3"/>
      <circle cx="240" cy="235" r="28" fill="#0F172A" stroke="#60A5FA" stroke-width="2"/>
      <!-- Acoustic Sound Wave Arcs -->
      <path d="M88 188 Q62 235 88 282" stroke="#2874F0" stroke-width="6" stroke-linecap="round"/>
      <path d="M68 164 Q32 235 68 306" stroke="#93C5FD" stroke-width="5" stroke-linecap="round"/>
      <path d="M392 188 Q418 235 392 282" stroke="#2874F0" stroke-width="6" stroke-linecap="round"/>
      <path d="M412 164 Q448 235 412 306" stroke="#93C5FD" stroke-width="5" stroke-linecap="round"/>
    </svg>`,

    'laptop.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="lp-screen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E3A8A"/>
          <stop offset="55%" stop-color="#2874F0"/>
          <stop offset="100%" stop-color="#38BDF8"/>
        </linearGradient>
        <linearGradient id="lp-alu" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#CBD5E1"/>
          <stop offset="50%" stop-color="#F1F5F9"/>
          <stop offset="100%" stop-color="#94A3B8"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="235" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="368" rx="185" ry="18" fill="#0F172A" fill-opacity="0.16"/>
      <rect x="86" y="114" width="308" height="204" rx="16" fill="#0F172A" stroke="#94A3B8" stroke-width="5"/>
      <rect x="100" y="128" width="280" height="176" rx="8" fill="url(#lp-screen)"/>
      <path d="M100 198 Q240 148 380 220 L380 304 L100 304 Z" fill="#FFFFFF" fill-opacity="0.1"/>
      <circle cx="240" cy="214" r="48" fill="#FFFFFF" fill-opacity="0.16"/>
      <rect x="180" y="206" width="120" height="14" rx="7" fill="#FFFFFF" fill-opacity="0.92"/>
      <rect x="206" y="230" width="68" height="9" rx="4.5" fill="#DBEAFE" fill-opacity="0.8"/>
      <path d="M52 324 H428 L408 352 H72 Z" fill="url(#lp-alu)" stroke="#94A3B8" stroke-width="2"/>
      <rect x="202" y="327" width="76" height="7" rx="3.5" fill="#64748B"/>
    </svg>`,

    'laptop-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="235" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="382" rx="170" ry="15" fill="#0F172A" fill-opacity="0.14"/>
      <!-- Top-down Unibody Keyboard & Trackpad View -->
      <rect x="74" y="106" width="332" height="252" rx="20" fill="#E2E8F0" stroke="#94A3B8" stroke-width="5"/>
      <rect x="98" y="128" width="284" height="114" rx="10" fill="#1E293B"/>
      <g fill="#475569">
        <rect x="110" y="140" width="28" height="16" rx="3"/><rect x="144" y="140" width="28" height="16" rx="3"/><rect x="178" y="140" width="28" height="16" rx="3"/><rect x="212" y="140" width="28" height="16" rx="3"/><rect x="246" y="140" width="28" height="16" rx="3"/><rect x="280" y="140" width="28" height="16" rx="3"/><rect x="314" y="140" width="56" height="16" rx="3"/>
        <rect x="110" y="164" width="40" height="16" rx="3"/><rect x="156" y="164" width="28" height="16" rx="3"/><rect x="190" y="164" width="28" height="16" rx="3"/><rect x="224" y="164" width="28" height="16" rx="3"/><rect x="258" y="164" width="28" height="16" rx="3"/><rect x="292" y="164" width="28" height="16" rx="3"/><rect x="326" y="164" width="44" height="16" rx="3"/>
        <rect x="110" y="188" width="52" height="16" rx="3"/><rect x="168" y="188" width="28" height="16" rx="3"/><rect x="202" y="188" width="28" height="16" rx="3"/><rect x="236" y="188" width="28" height="16" rx="3"/><rect x="270" y="188" width="28" height="16" rx="3"/><rect x="304" y="188" width="66" height="16" rx="3"/>
        <rect x="110" y="212" width="42" height="16" rx="3"/><rect x="158" y="212" width="144" height="16" rx="3"/><rect x="308" y="212" width="62" height="16" rx="3"/>
      </g>
      <rect x="172" y="258" width="136" height="82" rx="10" fill="#CBD5E1" stroke="#94A3B8" stroke-width="2"/>
      <!-- Thunderbolt & USB-C Callouts -->
      <rect x="64" y="156" width="10" height="26" rx="3" fill="#2874F0"/>
      <rect x="64" y="192" width="10" height="26" rx="3" fill="#2874F0"/>
    </svg>`,

    'smartwatch.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="sw-case" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#E2E8F0"/>
          <stop offset="50%" stop-color="#94A3B8"/>
          <stop offset="100%" stop-color="#475569"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="422" rx="88" ry="13" fill="#0F172A" fill-opacity="0.16"/>
      <rect x="192" y="56" width="96" height="106" rx="18" fill="#1E293B"/>
      <rect x="192" y="318" width="96" height="106" rx="18" fill="#1E293B"/>
      <rect x="154" y="138" width="172" height="204" rx="44" fill="url(#sw-case)" stroke="#64748B" stroke-width="4"/>
      <rect x="168" y="152" width="144" height="176" rx="32" fill="#0F172A"/>
      <circle cx="240" cy="240" r="48" stroke="#1E293B" stroke-width="10"/>
      <circle cx="240" cy="240" r="48" stroke="#2874F0" stroke-width="10" stroke-dasharray="220 90" stroke-linecap="round"/>
      <circle cx="240" cy="240" r="32" stroke="#FB641B" stroke-width="6" stroke-dasharray="145 70" stroke-linecap="round"/>
      <path d="M240 214 V240 L258 252" stroke="#F8FAFC" stroke-width="5" stroke-linecap="round"/>
      <rect x="328" y="210" width="14" height="38" rx="6" fill="#64748B"/>
    </svg>`,

    'smartwatch-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="410" rx="100" ry="14" fill="#0F172A" fill-opacity="0.15"/>
      <!-- Bio-Sensor Caseback Detail -->
      <rect x="148" y="128" width="184" height="224" rx="48" fill="#334155" stroke="#94A3B8" stroke-width="6"/>
      <circle cx="240" cy="240" r="74" fill="#0F172A" stroke="#64748B" stroke-width="5"/>
      <circle cx="240" cy="240" r="48" fill="#1E293B"/>
      <circle cx="240" cy="212" r="10" fill="#10B981"/>
      <circle cx="216" cy="252" r="10" fill="#EF4444"/>
      <circle cx="264" cy="252" r="10" fill="#10B981"/>
      <circle cx="240" cy="240" r="60" stroke="#38BDF8" stroke-opacity="0.35" stroke-width="3" stroke-dasharray="8 6"/>
    </svg>`,

    'sneakers.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="sn-upper" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#3B82F6"/>
          <stop offset="60%" stop-color="#2874F0"/>
          <stop offset="100%" stop-color="#1E3A8A"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="364" rx="168" ry="18" fill="#0F172A" fill-opacity="0.16"/>
      <path d="M74 300 C74 276 106 248 150 232 L194 166 C203 152 218 156 232 172 C258 200 296 218 348 232 C386 242 408 262 408 292 V324 H74 V300 Z" fill="url(#sn-upper)"/>
      <path d="M70 308 H410 C414 330 400 346 376 346 H94 C78 346 70 332 70 308 Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="4"/>
      <path d="M88 336 H392" stroke="#FB641B" stroke-width="6" stroke-linecap="round"/>
      <path d="M196 212 L234 230 M182 232 L220 250 M168 252 L206 270" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round"/>
      <path d="M254 270 L356 270" stroke="#F59E0B" stroke-width="10" stroke-linecap="round"/>
    </svg>`,

    'sneakers-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="396" rx="130" ry="15" fill="#0F172A" fill-opacity="0.14"/>
      <!-- Nitrogen Cushion Outsole Tread Profile -->
      <rect x="136" y="88" width="208" height="296" rx="92" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="6"/>
      <rect x="156" y="110" width="168" height="252" rx="74" fill="#F1F5F9"/>
      <path d="M174 160 H306 M168 194 H312 M168 228 H312 M176 262 H304 M186 296 H294" stroke="#2874F0" stroke-width="12" stroke-linecap="round"/>
      <circle cx="240" cy="328" r="24" fill="#FB641B"/>
    </svg>`,

    'backpack.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="bp-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E40AF"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="408" rx="115" ry="15" fill="#0F172A" fill-opacity="0.16"/>
      <path d="M198 112 C198 88 216 74 240 74 C264 74 282 88 282 112" stroke="#1E293B" stroke-width="14" stroke-linecap="round"/>
      <rect x="134" y="112" width="212" height="278" rx="54" fill="url(#bp-body)"/>
      <rect x="158" y="220" width="164" height="134" rx="26" fill="#0F172A" stroke="#334155" stroke-width="3"/>
      <rect x="186" y="168" width="108" height="12" rx="6" fill="#93C5FD"/>
      <rect x="218" y="246" width="44" height="14" rx="5" fill="#FB641B"/>
    </svg>`,

    'backpack-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <!-- Padded 16-inch Laptop Sleeve Interior Cutaway -->
      <rect x="132" y="102" width="216" height="276" rx="34" fill="#1E293B" stroke="#475569" stroke-width="5"/>
      <rect x="156" y="128" width="168" height="222" rx="16" fill="#334155"/>
      <rect x="172" y="148" width="136" height="162" rx="10" fill="#94A3B8" stroke="#E2E8F0" stroke-width="3"/>
      <rect x="194" y="182" width="92" height="12" rx="6" fill="#1E293B"/>
      <rect x="212" y="206" width="56" height="10" rx="5" fill="#1E293B" fill-opacity="0.6"/>
      <rect x="156" y="324" width="168" height="14" rx="7" fill="#FB641B"/>
    </svg>`,

    'airfryer.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="af-body" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#334155"/>
          <stop offset="60%" stop-color="#1E293B"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="404" rx="116" ry="15" fill="#0F172A" fill-opacity="0.16"/>
      <path d="M148 130 C148 98 186 84 240 84 C294 84 332 98 332 130 L346 356 C346 378 326 392 298 392 H182 C154 392 134 378 134 356 L148 130 Z" fill="url(#af-body)"/>
      <rect x="176" y="122" width="128" height="64" rx="16" fill="#0F172A" stroke="#64748B" stroke-width="2.5"/>
      <circle cx="240" cy="154" r="18" fill="#2874F0"/>
      <circle cx="240" cy="154" r="8" fill="#93C5FD"/>
      <rect x="158" y="232" width="164" height="118" rx="20" fill="#334155" stroke="#475569" stroke-width="2"/>
      <rect x="222" y="256" width="36" height="72" rx="14" fill="#CBD5E1"/>
    </svg>`,

    'airfryer-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <!-- 5.5L Non-Stick Basket + Rapid Airflow Vortex -->
      <rect x="128" y="164" width="224" height="176" rx="24" fill="#1E293B" stroke="#64748B" stroke-width="4"/>
      <rect x="152" y="188" width="176" height="118" rx="14" fill="#0F172A"/>
      <path d="M180 238 Q240 198 300 238" stroke="#FB641B" stroke-width="6" stroke-linecap="round"/>
      <path d="M188 264 Q240 228 292 264" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/>
      <rect x="218" y="340" width="44" height="68" rx="12" fill="#475569"/>
    </svg>`,

    'espresso.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="es-steel" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color="#94A3B8"/>
          <stop offset="50%" stop-color="#F1F5F9"/>
          <stop offset="100%" stop-color="#64748B"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="404" rx="126" ry="15" fill="#0F172A" fill-opacity="0.16"/>
      <rect x="126" y="96" width="228" height="292" rx="26" fill="url(#es-steel)" stroke="#64748B" stroke-width="4"/>
      <rect x="152" y="118" width="176" height="68" rx="12" fill="#1E293B"/>
      <circle cx="196" cy="152" r="18" fill="#F8FAFC"/>
      <circle cx="284" cy="152" r="18" fill="#FB641B"/>
      <rect x="158" y="200" width="164" height="148" rx="10" fill="#334155"/>
      <rect x="204" y="264" width="72" height="58" rx="10" fill="#FFFFFF"/>
      <rect x="204" y="200" width="72" height="28" rx="5" fill="#94A3B8"/>
      <rect x="126" y="356" width="228" height="32" rx="10" fill="#475569"/>
    </svg>`,

    'espresso-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <!-- 15-Bar Pressure Gauge & Dual Portafilter Close-up -->
      <circle cx="240" cy="186" r="82" fill="#FFFFFF" stroke="#475569" stroke-width="10"/>
      <circle cx="240" cy="186" r="64" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="2"/>
      <path d="M192 186 A48 48 0 0 1 288 186" stroke="#10B981" stroke-width="10" stroke-linecap="round"/>
      <path d="M240 186 L272 156" stroke="#FB641B" stroke-width="6" stroke-linecap="round"/>
      <circle cx="240" cy="186" r="8" fill="#0F172A"/>
      <rect x="148" y="314" width="96" height="44" rx="12" fill="#475569"/>
      <rect x="244" y="328" width="112" height="16" rx="8" fill="#0F172A"/>
    </svg>`,

    'chair.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="414" rx="112" ry="14" fill="#0F172A" fill-opacity="0.16"/>
      <rect x="168" y="84" width="144" height="184" rx="34" fill="#1E293B" stroke="#475569" stroke-width="7"/>
      <rect x="190" y="106" width="100" height="138" rx="20" fill="#334155"/>
      <path d="M190 198 Q240 180 290 198" stroke="#2874F0" stroke-width="8" stroke-linecap="round"/>
      <rect x="148" y="274" width="184" height="34" rx="14" fill="#0F172A"/>
      <rect x="230" y="308" width="20" height="66" fill="#64748B"/>
      <path d="M150 388 L240 368 L330 388" stroke="#475569" stroke-width="12" stroke-linecap="round"/>
      <circle cx="150" cy="400" r="12" fill="#0F172A"/>
      <circle cx="330" cy="400" r="12" fill="#0F172A"/>
      <circle cx="240" cy="400" r="12" fill="#0F172A"/>
    </svg>`,

    'chair-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <!-- 135-degree Synchro-Tilt & Lumbar Profile -->
      <path d="M150 112 L212 274 H322" stroke="#1E293B" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M150 112 L212 274 H322" stroke="#475569" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
      <rect x="234" y="290" width="22" height="74" fill="#64748B"/>
      <path d="M174 374 H316" stroke="#475569" stroke-width="12" stroke-linecap="round"/>
      <path d="M236 164 A70 70 0 0 1 292 220" stroke="#2874F0" stroke-width="6" stroke-dasharray="8 6" stroke-linecap="round"/>
    </svg>`,

    'jacket.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="jk-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1E40AF"/>
          <stop offset="100%" stop-color="#0F172A"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="404" rx="115" ry="14" fill="#0F172A" fill-opacity="0.16"/>
      <path d="M178 106 L240 126 L302 106 L376 164 L358 272 L318 262 V384 H162 V262 L122 272 L104 164 Z" fill="url(#jk-fill)"/>
      <path d="M240 126 V384" stroke="#93C5FD" stroke-width="5" stroke-dasharray="8 5"/>
      <rect x="178" y="278" width="40" height="52" rx="8" fill="#1E293B"/>
      <rect x="262" y="278" width="40" height="52" rx="8" fill="#1E293B"/>
      <rect x="162" y="370" width="156" height="16" rx="5" fill="#0F172A"/>
    </svg>`,

    'jacket-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <!-- Combed Cotton Twill Weave & Metallic Zip Detail -->
      <rect x="108" y="108" width="264" height="264" rx="28" fill="#1E3A8A" stroke="#64748B" stroke-width="4"/>
      <path d="M130 140 L210 140 M130 165 L210 165 M270 140 L350 140 M270 165 L350 165" stroke="#93C5FD" stroke-opacity="0.4" stroke-width="6" stroke-linecap="round"/>
      <rect x="230" y="108" width="20" height="264" fill="#CBD5E1"/>
      <rect x="224" y="196" width="32" height="52" rx="8" fill="#94A3B8" stroke="#0F172A" stroke-width="3"/>
    </svg>`,

    'serum.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <linearGradient id="sr-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#D97706"/>
          <stop offset="55%" stop-color="#B45309"/>
          <stop offset="100%" stop-color="#78350F"/>
        </linearGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#FEF3C7" fill-opacity="0.55"/>
      <ellipse cx="240" cy="402" rx="90" ry="13" fill="#78350F" fill-opacity="0.18"/>
      <rect x="222" y="82" width="36" height="54" rx="18" fill="#0F172A"/>
      <rect x="208" y="128" width="64" height="28" rx="6" fill="#E2E8F0"/>
      <rect x="176" y="162" width="128" height="220" rx="28" fill="url(#sr-glass)"/>
      <rect x="192" y="208" width="96" height="118" rx="10" fill="#FFFBEB"/>
      <rect x="206" y="236" width="68" height="12" rx="6" fill="#92400E"/>
      <rect x="216" y="260" width="48" height="9" rx="4.5" fill="#B45309"/>
      <circle cx="240" cy="296" r="12" fill="#F59E0B"/>
    </svg>`,

    'serum-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#FEF3C7" fill-opacity="0.55"/>
      <!-- Precision Glass Dropper & Golden Vitamin C Drop -->
      <path d="M222 86 C222 72 258 72 258 86 V136 H222 Z" fill="#0F172A"/>
      <rect x="228" y="136" width="24" height="110" rx="4" fill="#E2E8F0" fill-opacity="0.8" stroke="#94A3B8" stroke-width="3"/>
      <path d="M240 278 C240 278 276 322 276 346 C276 366 260 382 240 382 C220 382 204 366 204 346 C204 322 240 278 240 278 Z" fill="#F59E0B"/>
      <circle cx="228" cy="340" r="9" fill="#FEF3C7" fill-opacity="0.8"/>
    </svg>`,

    'camera.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <defs>
        <radialGradient id="cm-lens" cx="0.38" cy="0.35" r="0.65">
          <stop offset="0%" stop-color="#60A5FA"/>
          <stop offset="45%" stop-color="#1D4ED8"/>
          <stop offset="100%" stop-color="#090D16"/>
        </radialGradient>
      </defs>
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <ellipse cx="240" cy="368" rx="150" ry="16" fill="#0F172A" fill-opacity="0.16"/>
      <rect x="98" y="150" width="284" height="196" rx="24" fill="#1E293B"/>
      <rect x="98" y="150" width="284" height="52" rx="16" fill="#CBD5E1"/>
      <rect x="178" y="122" width="102" height="30" rx="10" fill="#CBD5E1"/>
      <circle cx="240" cy="254" r="70" fill="#0F172A" stroke="#94A3B8" stroke-width="10"/>
      <circle cx="240" cy="254" r="44" fill="url(#cm-lens)"/>
      <circle cx="224" cy="238" r="12" fill="#DBEAFE" fill-opacity="0.75"/>
      <circle cx="330" cy="176" r="10" fill="#FB641B"/>
    </svg>`,

    'camera-detail.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 480" fill="none">
      <circle cx="240" cy="240" r="185" fill="#EFF6FF"/>
      <!-- APS-C CMOS Sensor & Top Control Dials -->
      <rect x="116" y="142" width="248" height="196" rx="22" fill="#0F172A" stroke="#94A3B8" stroke-width="5"/>
      <rect x="164" y="176" width="152" height="118" rx="10" fill="#1E293B" stroke="#64748B" stroke-width="3"/>
      <rect x="184" y="192" width="112" height="86" rx="6" fill="#2874F0" fill-opacity="0.65" stroke="#60A5FA" stroke-width="2"/>
      <circle cx="156" cy="128" r="18" fill="#CBD5E1"/>
      <circle cx="324" cy="128" r="18" fill="#CBD5E1"/>
      <circle cx="240" cy="316" r="10" fill="#FB641B"/>
    </svg>`
  };

  for (const [filename, content] of Object.entries(svgs)) {
    const filePath = path.join(dir, filename);
    fs.writeFileSync(filePath, content, 'utf-8');
  }
}
