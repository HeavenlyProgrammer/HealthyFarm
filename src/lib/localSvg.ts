export function createSvgDataUri(svgString: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString.trim())}`;
}

export const LOCAL_SVG_IMAGES = {
  farmDawnBanner: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#3E686F"/>
          <stop offset="45%" stop-color="#69B7AA"/>
          <stop offset="100%" stop-color="#B9EDE0"/>
        </linearGradient>
        <linearGradient id="pasture1" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#9BE2CB"/>
          <stop offset="100%" stop-color="#67C9AC"/>
        </linearGradient>
        <linearGradient id="pasture2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#67C8AA"/>
          <stop offset="100%" stop-color="#45AC91"/>
        </linearGradient>
      </defs>
      <rect width="800" height="400" fill="url(#sky)"/>
      <!-- Sunburst rays -->
      <g opacity="0.14" fill="#FFF7D6">
        <polygon points="290,220 0,0 130,0"/>
        <polygon points="290,220 220,0 350,0"/>
        <polygon points="290,220 440,0 590,0"/>
        <polygon points="290,220 710,0 800,30 800,110"/>
      </g>
      <!-- Rising sun -->
      <circle cx="290" cy="215" r="46" fill="#FBE5A6" opacity="0.92"/>
      <!-- Distant mountains -->
      <path d="M0 225 Q120 190 250 220 T530 212 T800 198 L800 260 L0 260 Z" fill="#6AA8A2" opacity="0.55"/>
      <!-- Rolling fields -->
      <path d="M0 245 Q180 228 380 248 T800 232 L800 400 L0 400 Z" fill="#BCEFE0"/>
      <path d="M0 278 Q240 255 480 282 T800 265 L800 400 L0 400 Z" fill="url(#pasture1)"/>
      <path d="M0 328 Q260 300 540 326 T800 308 L800 400 L0 400 Z" fill="url(#pasture2)"/>
      <!-- Dirt road -->
      <path d="M0 345 L325 245 L345 246 L0 368 Z" fill="#E8E4C9" opacity="0.85"/>
      <!-- Windmill -->
      <g stroke="#294A4E" stroke-width="2" fill="none">
        <path d="M148 258 L156 205 L164 258 M150 238 H162"/>
        <circle cx="156" cy="202" r="14" stroke-width="1.5"/>
        <path d="M156 186 V218 M140 202 H172 M145 191 L167 213 M167 191 L145 213" stroke-width="1.3"/>
      </g>
      <!-- Silo & Red Barn -->
      <g>
        <rect x="502" y="188" width="22" height="58" rx="11" fill="#E6ECEB" stroke="#8CA8A5" stroke-width="1.5"/>
        <path d="M398 248 V224 L424 202 L456 202 L482 224 V248 Z" fill="#C44D41"/>
        <path d="M395 225 L424 200 L456 200 L485 225" fill="none" stroke="#FFFFFF" stroke-width="2.5"/>
        <rect x="415" y="232" width="16" height="16" fill="#7D2A22"/>
        <rect x="444" y="232" width="8" height="8" fill="#FFFDF5"/>
        <rect x="458" y="232" width="8" height="8" fill="#FFFDF5"/>
        <!-- Fence -->
        <path d="M312 252 H555 M312 260 H555" stroke="#456B69" stroke-width="1.5" opacity="0.65"/>
      </g>
      <!-- Left & Right dark trees -->
      <ellipse cx="22" cy="238" rx="14" ry="34" fill="#183F44"/>
      <ellipse cx="44" cy="248" rx="11" ry="26" fill="#215055"/>
      <ellipse cx="786" cy="272" rx="18" ry="38" fill="#183F44"/>
      <!-- Grazing cows -->
      <g transform="translate(170 330)">
        <rect x="0" y="0" width="28" height="16" rx="6" fill="#FFFFFF"/>
        <path d="M6 2 Q14 0 18 8 L10 12 Z" fill="#1A202C"/>
        <circle cx="29" cy="9" r="5" fill="#1A202C"/>
        <path d="M4 15 V22 M10 15 V22 M20 15 V22 M25 15 V22" stroke="#1A202C" stroke-width="2"/>
      </g>
      <g transform="translate(335 348) scale(1.25)">
        <rect x="0" y="0" width="32" height="18" rx="7" fill="#FFFFFF"/>
        <path d="M7 1 H19 L21 10 L11 11 Z" fill="#1A202C"/>
        <circle cx="33" cy="11" r="5.5" fill="#1A202C"/>
        <path d="M5 17 V25 M11 17 V25 M22 17 V25 M28 17 V25" stroke="#1A202C" stroke-width="2.2"/>
      </g>
      <g transform="translate(650 322)">
        <rect x="0" y="0" width="24" height="14" rx="5" fill="#FFFFFF"/>
        <path d="M5 2 H14 L15 9 H7 Z" fill="#1A202C"/>
        <circle cx="-3" cy="9" r="4.5" fill="#1A202C"/>
        <path d="M4 13 V19 M18 13 V19" stroke="#1A202C" stroke-width="2"/>
      </g>
    </svg>
  `),

  healthyFarmLogo: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="340" height="145" viewBox="0 0 340 145">
      <g stroke="#FFFFFF" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" paint-order="stroke fill">
        <!-- 'H' vertical bars & bridge -->
        <rect x="24" y="22" width="12" height="52" rx="2" fill="#1D5C3E"/>
        <rect x="58" y="22" width="12" height="52" rx="2" fill="#1D5C3E"/>
        <rect x="34" y="42" width="26" height="10" fill="#1D5C3E"/>
        <!-- 'ealthy' -->
        <text x="76" y="74" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="54" font-weight="800" letter-spacing="-1.5" fill="#1D5C3E">ealthy</text>
        <!-- Rice stalk above 'y' -->
        <path d="M262 34 C264 20 274 13 283 9 M269 38 C276 26 285 21 292 19" fill="none" stroke="#FFFFFF" stroke-width="5.5"/>
        <path d="M262 34 C264 20 274 13 283 9 M269 38 C276 26 285 21 292 19" fill="none" stroke="#1D5C3E" stroke-width="2.6"/>
        <ellipse cx="277" cy="13" rx="4.5" ry="2" transform="rotate(-35 277 13)" fill="#1D5C3E" stroke="none"/>
        <ellipse cx="286" cy="20" rx="4.5" ry="2" transform="rotate(-15 286 20)" fill="#1D5C3E" stroke="none"/>
        <ellipse cx="270" cy="22" rx="4.5" ry="2" transform="rotate(-55 270 22)" fill="#1D5C3E" stroke="none"/>

        <!-- Brown cow head neck forming the vertical stem of 'F' -->
        <path d="M52 50 C50 40 64 36 73 44 C78 48 80 56 76 64 C74 69 78 73 88 75 L88 116 L75 116 L75 86 C64 78 56 64 52 50 Z" fill="#522B14"/>
        <!-- 'F' horizontal bars -->
        <rect x="75" y="75" width="32" height="10" rx="1.5" fill="#522B14"/>
        <rect x="75" y="93" width="25" height="9" rx="1.5" fill="#522B14"/>
        <!-- Cow face profile -->
        <path d="M54 44 C44 44 38 50 36 56 C35 61 39 64 45 64 C50 64 56 60 59 55 Z" fill="#FFFFFF" stroke="#522B14" stroke-width="2.4"/>
        <path d="M54 42 C50 36 58 32 64 37" fill="none" stroke="#522B14" stroke-width="3.2"/>
        <circle cx="47" cy="53" r="2.2" fill="#522B14" stroke="none"/>

        <!-- 'arm' -->
        <text x="108" y="116" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="52" font-weight="800" letter-spacing="-1" fill="#522B14">arm</text>
        <!-- Tagline -->
        <text x="172" y="135" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif" font-size="13.5" font-weight="700" text-anchor="middle" fill="#4F2B16">Your Livestock's Best Friend</text>
      </g>
    </svg>
  `),

  farmerAvatar: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
      <circle cx="80" cy="80" r="80" fill="#DDF7EC"/>
      <!-- Body / Shirt -->
      <path d="M32 152 C34 118 54 106 80 106 C106 106 126 118 128 152 Z" fill="#0F2A3D"/>
      <path d="M62 108 L80 124 L98 108" fill="#4EE29A"/>
      <!-- Neck & Face -->
      <rect x="70" y="90" width="20" height="20" rx="8" fill="#E9B896"/>
      <circle cx="80" cy="70" r="25" fill="#F2C6A5"/>
      <!-- Eyes & Smile -->
      <circle cx="71" cy="69" r="3" fill="#1A202C"/>
      <circle cx="89" cy="69" r="3" fill="#1A202C"/>
      <path d="M72 80 Q80 86 88 80" fill="none" stroke="#8C4B32" stroke-width="2.5" stroke-linecap="round"/>
      <!-- Farmer cap / hat -->
      <path d="M52 58 C54 38 106 38 108 58 Z" fill="#2ECC71"/>
      <path d="M44 58 H116" stroke="#005231" stroke-width="6" stroke-linecap="round"/>
    </svg>
  `),

  vetAvatar: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
      <circle cx="80" cy="80" r="80" fill="#E6F4F9"/>
      <!-- Coat -->
      <path d="M32 152 C34 118 54 106 80 106 C106 106 126 118 128 152 Z" fill="#FFFFFF"/>
      <path d="M64 106 L80 132 L96 106" fill="#0F2A3D"/>
      <!-- Stethoscope -->
      <path d="M58 112 C56 132 68 142 80 142 C92 142 104 132 102 112" fill="none" stroke="#2ECC71" stroke-width="4" stroke-linecap="round"/>
      <circle cx="80" cy="144" r="5" fill="#0F2A3D"/>
      <!-- Head -->
      <rect x="70" y="88" width="20" height="20" rx="8" fill="#E9B896"/>
      <circle cx="80" cy="68" r="24" fill="#F2C6A5"/>
      <path d="M56 64 C56 42 104 42 104 64 C100 52 60 52 56 64 Z" fill="#0F2A3D"/>
      <circle cx="71" cy="68" r="2.8" fill="#1A202C"/>
      <circle cx="89" cy="68" r="2.8" fill="#1A202C"/>
      <path d="M73 79 Q80 84 87 79" fill="none" stroke="#8C4B32" stroke-width="2.5" stroke-linecap="round"/>
    </svg>
  `),

  illusScanCow: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <!-- Dark navy smartphone -->
      <rect x="24" y="8" width="72" height="104" rx="12" fill="#0F2A3D"/>
      <!-- Top speaker bar -->
      <circle cx="48" cy="15" r="1.8" fill="#4EE29A"/>
      <rect x="54" y="13.5" width="16" height="3" rx="1.5" fill="#4EE29A"/>
      <!-- Mint green screen -->
      <rect x="30" y="22" width="60" height="76" rx="5" fill="#7DECC3"/>
      <!-- Scan brackets -->
      <g fill="none" stroke="#008955" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M36 42 V32 H46"/>
        <path d="M74 32 H84 V42"/>
        <path d="M36 78 V88 H46"/>
        <path d="M74 88 H84 V78"/>
      </g>
      <!-- Cute black-and-white cow inside screen -->
      <!-- Ears -->
      <ellipse cx="39" cy="54" rx="6" ry="3.5" transform="rotate(-15 39 54)" fill="#FFFFFF" stroke="#0F2A3D" stroke-width="1.5"/>
      <ellipse cx="81" cy="54" rx="6" ry="3.5" transform="rotate(15 81 54)" fill="#FFFFFF" stroke="#0F2A3D" stroke-width="1.5"/>
      <!-- Horns -->
      <path d="M49 44 C47 38 50 36 52 42" fill="#2D3748"/>
      <path d="M71 44 C73 38 70 36 68 42" fill="#2D3748"/>
      <!-- Shoulders / Body -->
      <path d="M44 88 C44 74 76 74 76 88 Z" fill="#1A202C"/>
      <circle cx="60" cy="83" r="6" fill="#FFFFFF"/>
      <!-- Head -->
      <ellipse cx="60" cy="60" rx="16" ry="18" fill="#FFFFFF" stroke="#0F2A3D" stroke-width="1.5"/>
      <!-- Cow patches -->
      <path d="M47 49 C52 44 58 49 55 56 C52 60 46 57 47 49 Z" fill="#1A202C"/>
      <path d="M67 47 C72 47 75 53 71 58 C67 60 64 53 67 47 Z" fill="#1A202C"/>
      <!-- Eyes -->
      <circle cx="53" cy="58" r="2.2" fill="#0F2A3D"/>
      <circle cx="67" cy="58" r="2.2" fill="#0F2A3D"/>
      <!-- Pink muzzle -->
      <ellipse cx="60" cy="70" rx="12" ry="8" fill="#FBB6CE" stroke="#0F2A3D" stroke-width="1.2"/>
      <circle cx="55.5" cy="68.5" r="1.6" fill="#0F2A3D"/>
      <circle cx="64.5" cy="68.5" r="1.6" fill="#0F2A3D"/>
      <path d="M56 73 Q60 76 64 73" fill="none" stroke="#0F2A3D" stroke-width="1.5" stroke-linecap="round"/>
      <!-- Home button pill -->
      <rect x="52" y="103" width="16" height="4" rx="2" fill="#2ECC71"/>
    </svg>
  `),

  illusAddBarn: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <!-- Clouds -->
      <path d="M18 36 H38 C38 30 30 28 28 32 C25 29 19 31 18 36 Z" fill="#E6F9F0" stroke="#0F2A3D" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M78 28 H94 C94 23 88 21 86 24 C84 22 79 24 78 28 Z" fill="#A7F3D0" stroke="#0F2A3D" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Cupola -->
      <rect x="53" y="25" width="14" height="12" fill="#FFFFFF" stroke="#0F2A3D" stroke-width="2"/>
      <path d="M51 25 C53 18 67 18 69 25 Z" fill="#2ECC71" stroke="#0F2A3D" stroke-width="2"/>
      <line x1="60" y1="14" x2="60" y2="20" stroke="#0F2A3D" stroke-width="2" stroke-linecap="round"/>
      <!-- Barn body -->
      <path d="M30 88 V54 L45 40 L60 33 L75 40 L90 54 V88 Z" fill="#FFFFFF" stroke="#0F2A3D" stroke-width="2.2" stroke-linejoin="round"/>
      <!-- Vertical siding lines -->
      <line x1="38" y1="50" x2="38" y2="86" stroke="#CBD5E1" stroke-width="1.5"/>
      <line x1="82" y1="50" x2="82" y2="86" stroke="#CBD5E1" stroke-width="1.5"/>
      <!-- Roof overhang -->
      <path d="M25 58 L44 40 L60 33 L76 40 L95 58" fill="none" stroke="#005231" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Loft window -->
      <rect x="56" y="45" width="8" height="10" fill="#0F2A3D" rx="1"/>
      <!-- Side windows -->
      <rect x="34" y="68" width="9" height="9" fill="#2ECC71" stroke="#0F2A3D" stroke-width="1.5"/>
      <rect x="77" y="68" width="9" height="9" fill="#2ECC71" stroke="#0F2A3D" stroke-width="1.5"/>
      <!-- Double barn door -->
      <rect x="49" y="62" width="22" height="26" fill="#0F2A3D" rx="1"/>
      <line x1="60" y1="62" x2="60" y2="88" stroke="#FFFFFF" stroke-width="1.5"/>
      <!-- Green hill -->
      <path d="M10 98 Q60 76 110 98 Z" fill="#2ECC71"/>
      <!-- Grazing black cow silhouette -->
      <g transform="translate(72 79)">
        <rect x="4" y="2" width="18" height="10" rx="4" fill="#0F2A3D"/>
        <circle cx="2" cy="9" r="3.5" fill="#0F2A3D"/>
        <path d="M6 12 V17 M10 12 V17 M17 12 V17 M20 12 V17" stroke="#0F2A3D" stroke-width="1.8"/>
      </g>
    </svg>
  `),

  illusVaccineShield: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
      <rect width="120" height="120" rx="20" fill="#F7F5EE"/>
      <path d="M60 25 L85 35 V60 C85 80 65 95 60 98 C55 95 35 80 35 60 V35 Z" fill="#0F2A3D"/>
      <path d="M48 60 L56 68 L72 50" fill="none" stroke="#2ECC71" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `),

  cowLimousin: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220">
      <defs>
        <linearGradient id="limBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#E6F9F0"/>
          <stop offset="100%" stop-color="#C6EFE0"/>
        </linearGradient>
      </defs>
      <rect width="320" height="220" fill="url(#limBg)"/>
      <path d="M0 165 Q160 145 320 165 V220 H0 Z" fill="#7FD8B4"/>
      <!-- Limousin Golden-Red Cow -->
      <g transform="translate(65 55)">
        <!-- Legs -->
        <rect x="28" y="88" width="13" height="44" rx="5" fill="#A65A2E"/>
        <rect x="48" y="92" width="13" height="40" rx="5" fill="#8C4820"/>
        <rect x="115" y="90" width="13" height="42" rx="5" fill="#8C4820"/>
        <rect x="135" y="88" width="13" height="44" rx="5" fill="#A65A2E"/>
        <!-- Body -->
        <rect x="20" y="34" width="136" height="68" rx="30" fill="#C46D3B"/>
        <ellipse cx="90" cy="76" rx="52" ry="18" fill="#D48453" opacity="0.6"/>
        <!-- Tail -->
        <path d="M156 54 Q170 68 164 96" fill="none" stroke="#8C4820" stroke-width="4" stroke-linecap="round"/>
        <!-- Head -->
        <ellipse cx="22" cy="48" rx="22" ry="20" fill="#C46D3B"/>
        <ellipse cx="14" cy="58" rx="11" ry="8" fill="#E8A986"/>
        <circle cx="16" cy="42" r="3" fill="#1A202C"/>
        <!-- Horns -->
        <path d="M12 30 Q6 20 14 18" fill="none" stroke="#E8DCC8" stroke-width="4.5" stroke-linecap="round"/>
        <path d="M30 30 Q36 20 28 18" fill="none" stroke="#E8DCC8" stroke-width="4.5" stroke-linecap="round"/>
      </g>
    </svg>
  `),

  cowSimmental: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="0 0 320 220">
      <defs>
        <linearGradient id="simBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#EEF5F2"/>
          <stop offset="100%" stop-color="#D7EBE2"/>
        </linearGradient>
      </defs>
      <rect width="320" height="220" fill="url(#simBg)"/>
      <path d="M0 165 Q160 148 320 165 V220 H0 Z" fill="#8CD8B8"/>
      <!-- Simmental Red-and-White Cow -->
      <g transform="translate(65 55)">
        <rect x="28" y="88" width="13" height="44" rx="5" fill="#F7F7F7"/>
        <rect x="48" y="92" width="13" height="40" rx="5" fill="#E2E8F0"/>
        <rect x="115" y="90" width="13" height="42" rx="5" fill="#E2E8F0"/>
        <rect x="135" y="88" width="13" height="44" rx="5" fill="#F7F7F7"/>
        <!-- White body with red-brown patches -->
        <rect x="20" y="34" width="136" height="68" rx="30" fill="#FFFFFF"/>
        <path d="M55 34 C82 34 115 36 125 60 C112 75 72 78 58 64 Z" fill="#A63E26"/>
        <ellipse cx="140" cy="60" rx="14" ry="18" fill="#A63E26"/>
        <path d="M156 54 Q170 68 164 96" fill="none" stroke="#A63E26" stroke-width="4" stroke-linecap="round"/>
        <!-- White face with red ear patch -->
        <ellipse cx="22" cy="48" rx="22" ry="20" fill="#FFFFFF"/>
        <ellipse cx="34" cy="40" rx="8" ry="6" fill="#A63E26"/>
        <circle cx="15" cy="44" r="3" fill="#1A202C"/>
        <ellipse cx="12" cy="58" rx="10" ry="7" fill="#FBB6CE"/>
      </g>
    </svg>
  `),

  cowMuzzlePmk: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
      <rect width="300" height="200" fill="#FFE5E5"/>
      <circle cx="150" cy="110" r="70" fill="#D4A373"/>
      <ellipse cx="150" cy="130" rx="35" ry="25" fill="#FFC0CB"/>
      <circle cx="138" cy="125" r="5" fill="#BF0715"/>
      <circle cx="162" cy="125" r="5" fill="#BF0715"/>
      <text x="150" y="35" font-family="sans-serif" font-size="16" font-weight="bold" fill="#BF0715" text-anchor="middle">Lesi / Sariawan PMK Terdeteksi</text>
    </svg>
  `),

  cowHoofScan: createSvgDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 300 200">
      <rect width="300" height="200" fill="#E6F9F0"/>
      <path d="M120 60 L180 60 L190 150 L110 150 Z" fill="#8D6E63"/>
      <path d="M140 150 L140 120 L160 120 L160 150 Z" fill="#1A202C"/>
      <text x="150" y="35" font-family="sans-serif" font-size="16" font-weight="bold" fill="#005231" text-anchor="middle">Kuku &amp; Tumit Sapi Sehat</text>
    </svg>
  `),
};
