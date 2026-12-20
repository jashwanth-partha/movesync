// Bespoke inline SVG preview scenes for all 12 MoveSync Arcade games.
// Zero emojis — crisp layered geometric scenes tuned to each game's palette.

function SkyrailScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <defs>
        <linearGradient id="skyrail-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#123446" />
          <stop offset="100%" stopColor="#0b1a29" />
        </linearGradient>
        <linearGradient id="skyrail-glow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#7df4d9" stopOpacity="0.15" />
          <stop offset="50%" stopColor="#7df4d9" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#f4c87a" stopOpacity="0.25" />
        </linearGradient>
      </defs>
      <rect width="280" height="156" fill="url(#skyrail-bg)" />
      {/* Sunlit cloud glow */}
      <ellipse cx="140" cy="42" rx="108" ry="28" fill="#7df4d9" opacity="0.12" />
      {/* Floating sky islands */}
      <polygon points="18,96 76,96 64,116 32,116" fill="#234857" />
      <polygon points="204,84 264,84 250,108 218,108" fill="#1f4152" />
      {/* Golden elevated shortcut rail */}
      <path d="M188,46 Q210,72 228,156" fill="none" stroke="#f4c87a" strokeWidth="4" strokeLinecap="round" opacity="0.9" />
      {/* Suspended cyan rail tracks */}
      <path d="M126,42 Q108,88 74,156" fill="none" stroke="#5edcc6" strokeWidth="4.5" strokeLinecap="round" opacity="0.85" />
      <path d="M140,42 Q140,94 140,156" fill="none" stroke="url(#skyrail-glow)" strokeWidth="6" strokeLinecap="round" />
      <path d="M154,42 Q174,88 206,156" fill="none" stroke="#5edcc6" strokeWidth="4.5" strokeLinecap="round" opacity="0.7" />
      {/* Energy trail behind glider */}
      <path d="M140,106 L140,154" stroke="#7df4d9" strokeWidth="9" opacity="0.25" />
      {/* Collected crystals */}
      <polygon points="140,56 147,68 140,80 133,68" fill="#7df4d9" />
      <polygon points="212,62 219,74 212,86 205,74" fill="#f4c87a" />
      {/* Sky-glider craft */}
      <g transform="translate(140 112)">
        <polygon points="0,-16 14,10 0,4 -14,10" fill="#eef9f8" />
        <polygon points="0,-12 7,4 -7,4" fill="#7df4d9" />
      </g>
    </svg>
  );
}

function LudoScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#182a25" />
      <g transform="translate(76 14)">
        <rect width="128" height="128" rx="10" fill="#fbf7ee" />
        {/* 4 House Yards */}
        <rect x="6" y="6" width="44" height="44" rx="6" fill="#3aa17e" />
        <rect x="78" y="6" width="44" height="44" rx="6" fill="#d99b26" />
        <rect x="78" y="78" width="44" height="44" rx="6" fill="#437fb8" />
        <rect x="6" y="78" width="44" height="44" rx="6" fill="#c95b78" />
        {/* Center triangles */}
        <polygon points="50,50 64,64 50,78" fill="#3aa17e" />
        <polygon points="50,50 78,50 64,64" fill="#d99b26" />
        <polygon points="78,50 78,78 64,64" fill="#437fb8" />
        <polygon points="50,78 78,78 64,64" fill="#c95b78" />
        <circle cx="64" cy="64" r="6" fill="#fffdf6" />
        {/* Tokens */}
        <circle cx="20" cy="20" r="6" fill="#fbf7ee" stroke="#184735" strokeWidth="2.5" />
        <circle cx="36" cy="36" r="6" fill="#fbf7ee" stroke="#184735" strokeWidth="2.5" />
        <circle cx="92" cy="20" r="6" fill="#fbf7ee" stroke="#7d560f" strokeWidth="2.5" />
        <circle cx="108" cy="108" r="6" fill="#fbf7ee" stroke="#1e446b" strokeWidth="2.5" />
        <circle cx="20" cy="108" r="6" fill="#fbf7ee" stroke="#752b40" strokeWidth="2.5" />
      </g>
      {/* Rolling die */}
      <g transform="translate(222 58) rotate(12)">
        <rect width="34" height="34" rx="7" fill="#fffdf7" stroke="#f2c879" strokeWidth="2" />
        <circle cx="10" cy="10" r="3" fill="#182a25" />
        <circle cx="24" cy="10" r="3" fill="#182a25" />
        <circle cx="17" cy="17" r="3" fill="#182a25" />
        <circle cx="10" cy="24" r="3" fill="#182a25" />
        <circle cx="24" cy="24" r="3" fill="#182a25" />
      </g>
    </svg>
  );
}

function GravityScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <defs>
        <linearGradient id="grav-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#122c38" />
          <stop offset="100%" stopColor="#0c1824" />
        </linearGradient>
        <radialGradient id="grav-portal" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#9be8d8" stopOpacity="0.95" />
          <stop offset="65%" stopColor="#3aa6b8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#3aa6b8" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="280" height="156" fill="url(#grav-sky)" />
      {/* Upper inverted platform */}
      <polygon points="108,26 196,26 184,42 120,42" fill="#2c5364" stroke="#9be8d8" strokeWidth="1.5" strokeOpacity="0.55" />
      {/* Lower floating platform */}
      <polygon points="44,116 144,116 132,134 56,134" fill="#254858" stroke="#9be8d8" strokeWidth="1.5" strokeOpacity="0.5" />
      {/* Destination portal */}
      <circle cx="222" cy="78" r="30" fill="url(#grav-portal)" />
      <ellipse cx="222" cy="78" rx="18" ry="26" fill="none" stroke="#9be8d8" strokeWidth="3.5" />
      <ellipse cx="222" cy="78" rx="9" ry="15" fill="none" stroke="#e4fff8" strokeWidth="1.5" opacity="0.8" />
      {/* Gravity arrows */}
      <path d="M98 98 L98 56 M90 65 L98 56 L106 65" fill="none" stroke="#f4c87a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M150 56 L150 98 M142 89 L150 98 L158 89" fill="none" stroke="#9be8d8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      {/* Floating shard */}
      <polygon points="164,62 172,74 164,86 156,74" fill="#d9f27a" />
      {/* Player core orb */}
      <circle cx="88" cy="102" r="11" fill="#f7f4eb" />
      <circle cx="84" cy="98" r="3.2" fill="#9be8d8" />
    </svg>
  );
}

function CrystalScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <defs>
        <linearGradient id="crys-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1d4437" />
          <stop offset="100%" stopColor="#111928" />
        </linearGradient>
      </defs>
      <rect width="280" height="156" fill="url(#crys-sky)" />
      {/* Horizon glow */}
      <ellipse cx="140" cy="48" rx="96" ry="30" fill="#f4c87a" opacity="0.18" />
      {/* 3-lane skyway perspective */}
      <polygon points="116,44 164,44 252,156 28,156" fill="#1b303f" stroke="#7bdcb5" strokeWidth="1.5" strokeOpacity="0.45" />
      <line x1="132" y1="44" x2="102" y2="156" stroke="#7bdcb5" strokeWidth="1.5" strokeDasharray="6 6" opacity="0.5" />
      <line x1="148" y1="44" x2="178" y2="156" stroke="#7bdcb5" strokeWidth="1.5" strokeDasharray="6 6" opacity="0.5" />
      {/* Glowing crystals */}
      <polygon points="140,62 149,78 140,94 131,78" fill="#7cf7d4" />
      <polygon points="184,96 192,110 184,124 176,110" fill="#f4c87a" />
      {/* Rotating barrier block */}
      <rect x="78" y="88" width="38" height="18" rx="4" fill="#eb7584" />
      {/* Runner beacon */}
      <circle cx="140" cy="126" r="12" fill="#d9f27a" />
      <circle cx="140" cy="126" r="20" fill="none" stroke="#d9f27a" strokeWidth="2" opacity="0.45" />
    </svg>
  );
}

function PortalScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#161c2e" />
      {/* Chamber floor tiles */}
      <polygon points="36,120 244,120 264,156 16,156" fill="#232d45" />
      <line x1="90" y1="120" x2="72" y2="156" stroke="#475b82" strokeWidth="1.2" opacity="0.5" />
      <line x1="140" y1="120" x2="140" y2="156" stroke="#475b82" strokeWidth="1.2" opacity="0.5" />
      <line x1="190" y1="120" x2="208" y2="156" stroke="#475b82" strokeWidth="1.2" opacity="0.5" />
      {/* Cobalt portal */}
      <ellipse cx="66" cy="76" rx="20" ry="38" fill="#102447" stroke="#5db2ff" strokeWidth="5" />
      <ellipse cx="66" cy="76" rx="11" ry="26" fill="#5db2ff" opacity="0.3" />
      {/* Amber portal */}
      <ellipse cx="214" cy="76" rx="20" ry="38" fill="#3a2310" stroke="#ffb35c" strokeWidth="5" />
      <ellipse cx="214" cy="76" rx="11" ry="26" fill="#ffb35c" opacity="0.3" />
      {/* Laser energy beam linking portals */}
      <line x1="86" y1="76" x2="194" y2="76" stroke="#8ec5ff" strokeWidth="3" strokeDasharray="7 5" opacity="0.85" />
      {/* Weighted puzzle cube */}
      <g transform="translate(120 84)">
        <rect width="40" height="40" rx="7" fill="#394969" stroke="#9be8d8" strokeWidth="2.5" />
        <rect x="10" y="10" width="20" height="20" rx="4" fill="#9be8d8" opacity="0.7" />
      </g>
      {/* Switch pad glow */}
      <ellipse cx="140" cy="130" rx="34" ry="8" fill="#d9f27a" opacity="0.4" />
    </svg>
  );
}

function ConnectScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#152b44" />
      <rect x="56" y="22" width="168" height="114" rx="14" fill="#28598a" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4, 5].map((c) => {
          let fill = "#122438";
          if (r === 3 && c >= 1 && c <= 4) fill = "#f2c879";
          else if ((r === 2 && c === 2) || (r === 2 && c === 4) || (r === 3 && c === 0) || (r === 1 && c === 2)) {
            fill = "#e87886";
          } else if (r === 2 && c === 3) {
            fill = "#f2c879";
          }
          return (
            <circle key={`${r}-${c}`} cx={76 + c * 25.5} cy={42 + r * 24.5} r="9.5" fill={fill} />
          );
        }),
      )}
      <line x1="98" y1="115.5" x2="181" y2="115.5" stroke="#fff7df" strokeWidth="2.5" strokeDasharray="4 4" opacity="0.7" />
    </svg>
  );
}

function SnakeRushScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#10271d" />
      <g opacity="0.16" stroke="#9ee5a1" strokeWidth="1">
        {[40, 80, 120, 160, 200, 240].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="156" />
        ))}
        {[26, 52, 78, 104, 130].map((y) => (
          <line key={y} x1="0" y1={y} x2="280" y2={y} />
        ))}
      </g>
      <path d="M52 108 L108 108 L108 56 L176 56 L176 86 L204 86" fill="none" stroke="#6fd689" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M52 108 L108 108 L108 56 L176 56 L176 86 L204 86" fill="none" stroke="#a6f2b3" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <circle cx="204" cy="86" r="10" fill="#a6f2b3" />
      <circle cx="207" cy="83" r="2.2" fill="#0d2219" />
      <circle cx="207" cy="89" r="2.2" fill="#0d2219" />
      {/* Golden berry */}
      <circle cx="236" cy="54" r="9" fill="#f2c879" />
      <circle cx="236" cy="54" r="14" fill="#f2c879" opacity="0.22" />
    </svg>
  );
}

function MoleScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#3b2619" />
      <path d="M0 100 Q140 82 280 100 L280 156 L0 156 Z" fill="#2d4f32" />
      {/* Left burrow */}
      <ellipse cx="76" cy="112" rx="34" ry="12" fill="#1b120d" />
      {/* Right burrow */}
      <ellipse cx="204" cy="112" rx="34" ry="12" fill="#1b120d" />
      {/* Center burrow + popping golden mole */}
      <ellipse cx="140" cy="116" rx="40" ry="14" fill="#1b120d" />
      <path d="M114 114 C114 68 166 68 166 114 Z" fill="#c79563" />
      <circle cx="131" cy="86" r="3.2" fill="#20150e" />
      <circle cx="149" cy="86" r="3.2" fill="#20150e" />
      <ellipse cx="140" cy="94" rx="6" ry="4" fill="#f0b5c4" />
      {/* Starburst crown */}
      <polygon points="140,34 144,46 156,46 146,54 150,66 140,58 130,66 134,54 124,46 136,46" fill="#f2c879" />
    </svg>
  );
}

function BrickScene() {
  const palette = ["#f0b5c4", "#f2c879", "#91d8bd", "#91b9e7"];
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#152330" />
      {palette.map((color, r) =>
        [0, 1, 2, 3, 4].map((c) => {
          if (r === 3 && (c === 1 || c === 3)) return null;
          return (
            <rect
              key={`${r}-${c}`}
              x={38 + c * 42}
              y={22 + r * 17}
              width="38"
              height="12"
              rx="4"
              fill={color}
            />
          );
        }),
      )}
      <circle cx="152" cy="96" r="7" fill="#fdf8ec" />
      <line x1="152" y1="96" x2="122" y2="126" stroke="#a6c6d4" strokeWidth="2" strokeDasharray="4 4" opacity="0.6" />
      <rect x="104" y="128" width="72" height="11" rx="5.5" fill="#d9f27a" />
    </svg>
  );
}

function MemoryScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#2d1d31" />
      <g transform="translate(52 28) rotate(-7)">
        <rect width="58" height="78" rx="10" fill="#f0b5c4" />
        <polygon points="29,22 35,36 50,36 38,45 43,58 29,49 15,58 20,45 8,36 23,36" fill="#3a2039" />
      </g>
      <g transform="translate(116 32)">
        <rect width="58" height="78" rx="10" fill="#46314c" stroke="#d3b2df" strokeWidth="2.5" />
        <circle cx="29" cy="39" r="14" fill="none" stroke="#d3b2df" strokeWidth="2.5" />
        <circle cx="29" cy="39" r="5" fill="#d3b2df" />
      </g>
      <g transform="translate(174 36) rotate(8)">
        <rect width="58" height="78" rx="10" fill="#91d8bd" />
        <polygon points="29,22 35,36 50,36 38,45 43,58 29,49 15,58 20,45 8,36 23,36" fill="#17382f" />
      </g>
    </svg>
  );
}

function Tile2048Scene() {
  const tiles = [
    { x: 76, y: 20, val: "2", bg: "#ebe3d2", fg: "#463d31" },
    { x: 144, y: 20, val: "64", bg: "#df845f", fg: "#ffffff" },
    { x: 76, y: 82, val: "512", bg: "#e8bd58", fg: "#2d220a" },
    { x: 144, y: 82, val: "2048", bg: "#d9f27a", fg: "#18240c" },
  ];
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#2a2315" />
      <rect x="66" y="12" width="148" height="132" rx="14" fill="#473c28" />
      {tiles.map((tile) => (
        <g key={tile.val}>
          <rect x={tile.x} y={tile.y} width="60" height="54" rx="10" fill={tile.bg} />
          <text
            x={tile.x + 30}
            y={tile.y + 34}
            textAnchor="middle"
            fontFamily="Fredoka, system-ui, sans-serif"
            fontWeight="700"
            fontSize={tile.val.length > 3 ? "17" : "21"}
            fill={tile.fg}
          >
            {tile.val}
          </text>
        </g>
      ))}
    </svg>
  );
}

function SimonScene() {
  return (
    <svg viewBox="0 0 280 156" className="arcade-svg" aria-hidden="true">
      <rect width="280" height="156" fill="#1b1c36" />
      <g transform="translate(140 78)">
        <path d="M-8,-8 L-8,-54 A54,54 0 0,0 -54,-8 Z" fill="#4fc79c" />
        <path d="M8,-8 L54,-8 A54,54 0 0,0 8,-54 Z" fill="#eb7584" />
        <path d="M-8,8 L-54,8 A54,54 0 0,0 -8,54 Z" fill="#f2c879" />
        <path d="M8,8 L8,54 A54,54 0 0,0 54,8 Z" fill="#78b4eb" />
        <circle r="19" fill="#1b1c36" />
        <circle r="10" fill="#c9bbf0" />
      </g>
    </svg>
  );
}

const SCENES = {
  skyrail: SkyrailScene,
  ludo: LudoScene,
  gravity: GravityScene,
  crystal: CrystalScene,
  portal: PortalScene,
  connect: ConnectScene,
  snake: SnakeRushScene,
  mole: MoleScene,
  brick: BrickScene,
  memory: MemoryScene,
  tile2048: Tile2048Scene,
  simon: SimonScene,
};

export default function ArcadeArtwork({ theme }) {
  const Scene = SCENES[theme] ?? SkyrailScene;
  return <Scene />;
}
