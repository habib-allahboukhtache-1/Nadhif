import { cn } from "@/lib/utils";

type SceneVariant = "lot" | "wadi" | "roadside" | "park" | "market" | "coast";

/**
 * Original flat vector "photo" illustration used for demo sites and the report
 * wizard. Original artwork by the Nadhif contributors (MIT), so no stock-image
 * licensing is involved. `cleaned` swaps the waste pile for a hopeful clean scene.
 */
export function SiteScene({
  variant,
  cleaned = false,
  className,
  label,
}: {
  variant: SceneVariant;
  cleaned?: boolean;
  className?: string;
  label: string;
}) {
  return (
    <svg
      viewBox="0 0 800 500"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label={label}
      className={cn("h-full w-full", className)}
    >
      <rect width="800" height="500" fill="var(--bg-canvas-elevated)" />

      {variant === "coast" ? <CoastBackdrop /> : null}
      {variant === "wadi" ? <WadiBackdrop /> : null}
      {variant === "roadside" ? <RoadsideBackdrop /> : null}
      {variant === "park" ? <ParkBackdrop /> : null}
      {variant === "market" ? <MarketBackdrop /> : null}
      {variant === "lot" ? <LotBackdrop /> : null}

      <g>
        <ellipse cx="400" cy="432" rx="250" ry="20" fill="#000" opacity="0.18" />
      </g>

      {cleaned ? <CleanGround /> : <WastePile />}
    </svg>
  );
}

function CoastBackdrop() {
  return (
    <g>
      <rect width="800" height="210" fill="var(--bg-canvas)" />
      <circle cx="640" cy="86" r="44" fill="var(--warning)" opacity="0.28" />
      <path
        d="M0 210 C180 196 260 224 400 212 S660 196 800 214 V300 H0 Z"
        fill="var(--info)"
        opacity="0.2"
      />
      <path
        d="M0 240 C160 228 300 252 430 240 S680 226 800 244"
        stroke="var(--info)"
        strokeWidth="3"
        opacity="0.35"
        fill="none"
      />
      <path
        d="M0 210 C220 190 360 234 560 208 S740 196 800 208 V500 H0 Z"
        fill="var(--bg-canvas)"
      />
      <path
        d="M0 210 C220 190 360 234 560 208 S740 196 800 208 V240 C600 226 420 254 260 232 S100 222 0 246 Z"
        fill="var(--accent)"
        opacity="0.08"
      />
      <g stroke="var(--fg-primary)" strokeWidth="5" opacity="0.35" strokeLinecap="round">
        <path d="M80 300 V400 M80 320 H180 M180 320 V400" />
        <path d="M300 310 V400 M300 330 H400 M400 330 V400" />
        <path d="M520 300 V400 M520 320 H680 M680 320 V400" />
        <path d="M80 320 M180 320 M300 330 M400 330 M520 320 M680 320" />
      </g>
      <g stroke="var(--fg-primary)" strokeWidth="4" opacity="0.4" strokeLinecap="round">
        <path d="M0 352 H800" />
        <path d="M0 392 H800" />
      </g>
    </g>
  );
}

function WadiBackdrop() {
  return (
    <g>
      <rect width="800" height="500" fill="var(--bg-canvas-elevated)" />
      <path d="M0 120 Q200 80 380 140 T800 110 V500 H0 Z" fill="var(--accent)" opacity="0.05" />
      <path
        d="M260 500 C300 380 240 300 330 210 S520 130 500 0 H800 V500 Z"
        fill="var(--info)"
        opacity="0.14"
      />
      <path
        d="M290 500 C330 380 272 312 356 226 S532 146 516 0"
        stroke="var(--info)"
        strokeWidth="4"
        opacity="0.3"
        fill="none"
      />
      <g stroke="var(--accent)" strokeWidth="3" opacity="0.22" fill="none">
        <path d="M0 220 C160 200 260 260 420 230" />
        <path d="M0 300 C140 280 220 330 330 300" />
        <path d="M120 80 C220 100 260 60 360 90" />
      </g>
      <g fill="var(--accent)" opacity="0.1">
        <ellipse cx="130" cy="400" rx="90" ry="30" />
        <ellipse cx="200" cy="180" rx="70" ry="24" />
        <ellipse cx="620" cy="420" rx="120" ry="36" />
      </g>
      <g stroke="var(--fg-primary)" strokeWidth="2" opacity="0.14" fill="none">
        <path d="M0 460 C200 440 420 470 800 444" />
        <path d="M60 60 C200 40 320 76 460 52" />
      </g>
    </g>
  );
}

function RoadsideBackdrop() {
  return (
    <g>
      <rect width="800" height="500" fill="var(--bg-canvas-elevated)" />
      <g fill="var(--accent)" opacity="0.06">
        <ellipse cx="120" cy="140" rx="110" ry="60" />
        <ellipse cx="700" cy="110" rx="90" ry="50" />
      </g>
      <rect y="300" width="800" height="150" fill="var(--fg-primary)" opacity="0.16" />
      <rect y="300" width="800" height="8" fill="var(--warning)" opacity="0.32" />
      <g stroke="var(--bg-canvas)" strokeWidth="5" strokeDasharray="36 30" opacity="0.7">
        <path d="M0 376 H800" />
      </g>
      <g fill="var(--fg-primary)" opacity="0.12">
        <rect x="40" y="120" width="140" height="120" rx="6" />
        <rect x="620" y="160" width="120" height="90" rx="6" />
      </g>
      <g stroke="var(--fg-primary)" strokeWidth="3" opacity="0.3">
        <path d="M40 120 H180 M180 120 V240 M40 240 H180" />
        <path d="M620 160 H740 M740 160 V250 M620 250 H740" />
      </g>
    </g>
  );
}

function ParkBackdrop() {
  return (
    <g>
      <rect width="800" height="500" fill="var(--bg-canvas-elevated)" />
      <g fill="var(--accent)" opacity="0.09">
        <ellipse cx="400" cy="430" rx="380" ry="90" />
        <ellipse cx="650" cy="300" rx="180" ry="90" />
      </g>
      <path
        d="M330 500 C360 380 300 330 380 250 S560 180 540 80"
        fill="var(--bg-canvas)"
        stroke="var(--border-subtle)"
        strokeWidth="4"
        opacity="0.9"
      />
      {[120, 260, 620, 720].map((x, index) => (
        <g key={x} opacity={index % 2 === 0 ? 0.55 : 0.4}>
          <rect x={x - 6} y="200" width="12" height="90" rx="6" fill="#6B5B3E" />
          <ellipse cx={x} cy="170" rx="60" ry="52" fill="var(--accent)" opacity="0.35" />
          <ellipse cx={x + 22} cy="196" rx="36" ry="30" fill="var(--accent)" opacity="0.3" />
        </g>
      ))}
      <rect x="470" y="330" width="110" height="20" rx="6" fill="var(--warning)" opacity="0.45" />
      <rect x="480" y="350" width="10" height="30" fill="var(--fg-primary)" opacity="0.25" />
      <rect x="560" y="350" width="10" height="30" fill="var(--fg-primary)" opacity="0.25" />
    </g>
  );
}

function MarketBackdrop() {
  return (
    <g>
      <rect width="800" height="500" fill="var(--bg-canvas-elevated)" />
      <g opacity="0.5">
        <path d="M60 120 H300 V210 H60 Z" fill="var(--severe)" opacity="0.2" />
        <path d="M60 120 H300" stroke="var(--severe)" strokeWidth="6" opacity="0.35" />
        <path
          d="M100 120 V210 M160 120 V210 M220 120 V210 M280 120 V210"
          stroke="var(--severe)"
          strokeWidth="8"
          opacity="0.18"
        />
      </g>
      <g opacity="0.45">
        <path d="M500 100 H740 V180 H500 Z" fill="var(--info)" opacity="0.18" />
        <path d="M500 100 H740" stroke="var(--info)" strokeWidth="6" opacity="0.3" />
        <path
          d="M540 100 V180 M600 100 V180 M660 100 V180 M720 100 V180"
          stroke="var(--info)"
          strokeWidth="8"
          opacity="0.16"
        />
      </g>
      <rect y="260" width="800" height="240" fill="var(--fg-primary)" opacity="0.08" />
      <g fill="var(--fg-primary)" opacity="0.16">
        <rect x="80" y="280" width="120" height="60" rx="6" />
        <rect x="560" y="300" width="140" height="52" rx="6" />
      </g>
      <g stroke="var(--bg-canvas)" strokeWidth="2" opacity="0.5">
        <path d="M0 330 H800 M0 400 H800" />
      </g>
    </g>
  );
}

function LotBackdrop() {
  return (
    <g>
      <rect width="800" height="500" fill="var(--bg-canvas-elevated)" />
      <rect x="40" y="90" width="720" height="140" rx="8" fill="var(--fg-primary)" opacity="0.07" />
      <g stroke="var(--fg-primary)" strokeWidth="3" opacity="0.2">
        <path d="M40 90 H760 M40 230 H760 M40 90 V230 M760 90 V230" />
        <path d="M120 90 V230 M200 90 V230 M280 90 V230 M360 90 V230 M440 90 V230 M520 90 V230 M600 90 V230 M680 90 V230" />
      </g>
      <path d="M0 270 H800 V500 H0 Z" fill="var(--fg-primary)" opacity="0.06" />
      <g stroke="var(--fg-primary)" strokeWidth="2" opacity="0.16" fill="none">
        <path d="M0 320 C200 305 340 340 520 320 S720 312 800 324" />
        <path d="M0 430 C180 418 400 446 800 426" />
      </g>
      <g fill="var(--accent)" opacity="0.07">
        <ellipse cx="700" cy="420" rx="100" ry="40" />
        <ellipse cx="110" cy="400" rx="90" ry="34" />
      </g>
    </g>
  );
}

function WastePile() {
  return (
    <g>
      {/* construction rubble */}
      <polygon points="210,420 250,340 300,352 320,420" fill="#8C9691" />
      <polygon points="270,420 310,360 350,378 358,420" fill="#A3ACA6" />
      <polygon points="240,400 268,350 292,358 300,400" fill="#77817B" opacity="0.7" />
      {/* plastic bags */}
      <path
        d="M350 420 Q336 372 380 352 Q420 330 440 372 Q470 396 452 420 Z"
        fill="#D8E4DE"
        opacity="0.9"
      />
      <path
        d="M370 420 Q364 386 398 374 Q426 366 434 396 Q444 410 430 420 Z"
        fill="#BCCBC3"
        opacity="0.85"
      />
      <path
        d="M150 424 Q144 392 176 380 Q204 372 214 398 Q226 414 208 424 Z"
        fill="#E3EAE6"
        opacity="0.9"
      />
      {/* crates */}
      <g transform="rotate(-8 470 402)">
        <rect x="430" y="374" width="96" height="52" rx="4" fill="#A9743F" />
        <g stroke="#7C5028" strokeWidth="3">
          <path d="M430 388 H526 M430 404 H526 M446 374 V426 M462 374 V426 M478 374 V426 M494 374 V426 M510 374 V426" />
        </g>
      </g>
      <g transform="rotate(6 560 416)">
        <rect x="524" y="392" width="80" height="44" rx="4" fill="#B8894F" />
        <g stroke="#8A5F30" strokeWidth="3">
          <path d="M524 404 H604 M540 392 V436 M560 392 V436 M580 392 V436" />
        </g>
      </g>
      {/* tire */}
      <circle cx="648" cy="404" r="34" fill="none" stroke="#2E3A35" strokeWidth="16" />
      <circle cx="648" cy="404" r="34" fill="none" stroke="#47544E" strokeWidth="6" />
      {/* bottles */}
      <g fill="#5FA8C7" opacity="0.85">
        <rect x="300" y="404" width="12" height="26" rx="5" transform="rotate(-24 306 417)" />
        <rect x="330" y="412" width="10" height="22" rx="4" transform="rotate(12 335 423)" />
        <rect x="480" y="420" width="12" height="24" rx="5" transform="rotate(70 486 432)" />
        <rect x="610" y="428" width="10" height="20" rx="4" transform="rotate(-40 615 438)" />
      </g>
      <g fill="#D9C26B" opacity="0.8">
        <rect x="196" y="410" width="14" height="20" rx="5" transform="rotate(18 203 420)" />
        <rect x="420" y="408" width="12" height="18" rx="4" transform="rotate(-30 426 417)" />
      </g>
      {/* plastic sheet */}
      <path
        d="M560 426 Q584 396 626 402 Q660 408 656 430 Q620 440 580 436 Z"
        fill="#D8E4DE"
        opacity="0.35"
      />
      {/* flies / specks */}
      <g fill="var(--fg-primary)" opacity="0.3">
        <circle cx="380" cy="336" r="2" />
        <circle cx="398" cy="326" r="1.6" />
        <circle cx="360" cy="322" r="1.6" />
      </g>
    </g>
  );
}

function CleanGround() {
  return (
    <g>
      <ellipse cx="400" cy="436" rx="180" ry="14" fill="var(--accent)" opacity="0.12" />
      {/* sprout */}
      <g>
        <path d="M400 432 V382" stroke="#4F7A3A" strokeWidth="6" strokeLinecap="round" />
        <path d="M400 400 Q362 396 354 366 Q390 362 400 392 Z" fill="var(--accent)" opacity="0.8" />
        <path
          d="M400 392 Q436 384 444 356 Q410 354 400 382 Z"
          fill="var(--accent)"
          opacity="0.65"
        />
      </g>
      {/* small flowers */}
      <g>
        <path d="M320 432 V412" stroke="#4F7A3A" strokeWidth="3" strokeLinecap="round" />
        <circle cx="320" cy="408" r="7" fill="var(--warning)" opacity="0.8" />
        <path d="M486 434 V416" stroke="#4F7A3A" strokeWidth="3" strokeLinecap="round" />
        <circle cx="486" cy="412" r="6" fill="var(--info)" opacity="0.7" />
      </g>
      {/* verification sparkle */}
      <g transform="translate(560 340)" opacity="0.75">
        <path d="M0 -18 Q4 -4 18 0 Q4 4 0 18 Q-4 4 -18 0 Q-4 -4 0 -18Z" fill="var(--accent)" />
      </g>
      <g transform="translate(244 356) scale(0.6)" opacity="0.5">
        <path d="M0 -18 Q4 -4 18 0 Q4 4 0 18 Q-4 4 -18 0 Q-4 -4 0 -18Z" fill="var(--info)" />
      </g>
    </g>
  );
}
