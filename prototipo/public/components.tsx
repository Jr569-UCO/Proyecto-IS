import type { ReactNode, ButtonHTMLAttributes } from "react";
import { instrumentImages } from "../src/instrument-images.ts";
import { statusName } from "./ui.ts";

const symbols: Record<string, ReactNode> = {
  atom: (
    <>
      <ellipse cx="12" cy="12" rx="10" ry="4" />
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)" />
      <ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  grid: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="2" />
      <rect x="14" y="3" width="7" height="7" rx="2" />
      <rect x="3" y="14" width="7" height="7" rx="2" />
      <rect x="14" y="14" width="7" height="7" rx="2" />
    </>
  ),
  microscope: (
    <>
      <path d="m9 3 5 5-4 4-5-5zM12 10l3 3M5 13a7 7 0 0 0 14 0 5 5 0 0 0-3-5M6 21h14M3 14h8M10 19v2" />
    </>
  ),
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M16 3v4M8 3v4M3 11h18M8 15h2M14 15h2" />
    </>
  ),
  alert: (
    <>
      <path d="m10 4-8 14a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3L14 4a2.3 2.3 0 0 0-4 0Z" />
      <path d="M12 9v4M12 17h.01" />
    </>
  ),
  chart: (
    <>
      <path d="M4 3v17h17M8 15v-4M13 15V6M18 15v-7" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 6" />
    </>
  ),
  book: (
    <>
      <path d="M12 6c-3-3-7-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-3-1-7-1-10 2ZM12 6v15" />
    </>
  ),
  arrow: (
    <>
      <path d="M4 12h16m-6-6 6 6-6 6" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  search: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="m15 15 6 6" />
    </>
  ),
  bell: (
    <>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  check: (
    <>
      <path d="m5 12 4 4L19 6" />
    </>
  ),
  close: (
    <>
      <path d="m6 6 12 12M6 18 18 6" />
    </>
  ),
  logout: (
    <>
      <path d="M9 4H4v16h5M10 12h11m-4-4 4 4-4 4" />
    </>
  ),
  pin: (
    <>
      <path d="M19 10c0 6-7 11-7 11S5 16 5 10a7 7 0 0 1 14 0Z" />
      <circle cx="12" cy="10" r="2" />
    </>
  ),
  shield: (
    <>
      <path d="m12 2 9 4v6c0 6-9 10-9 10S3 18 3 12V6l9-4Z" />
      <path d="m8 12 3 3 5-6" />
    </>
  ),
  filter: (
    <>
      <path d="M3 5h18M6 12h12M10 19h4" />
    </>
  ),
  download: (
    <>
      <path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5" />
    </>
  ),
  chevron: (
    <>
      <path d="m9 5 7 7-7 7" />
    </>
  ),
  menu: (
    <>
      <path d="M4 6h16M4 12h16M4 18h16" />
    </>
  ),
  flask: (
    <>
      <path d="M9 3h6M10 3v7L4 20a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1l-6-10V3M7 16h10" />
    </>
  ),
  spectrum: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="m5 15 3-1 2-6 3 9 2-6 4-1M7 7h.01" />
    </>
  ),
  scale: (
    <>
      <path d="M12 3v18M5 21h14M4 7h16M5 7l-3 7h6L5 7ZM19 7l-3 7h6l-3-7Z" />
    </>
  ),
  centrifuge: (
    <>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <circle cx="12" cy="12" r="5" />
      <path d="m12 7 2 4 3 1-4 2-1 3-2-4-3-1 4-2 1-3Z" />
    </>
  ),
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="m3 6 9 7 9-7" />
    </>
  ),
  code: (
    <>
      <path d="m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18" />
    </>
  ),
  leaf: (
    <>
      <path d="M20 3C6 1 1 13 7 18s18-3 13-15ZM6 19 17 8" />
    </>
  ),
};

export function Icon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <svg
      className={"icon " + className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {symbols[name] ?? symbols.atom}
    </svg>
  );
}
export function Brand({ login = false }: { login?: boolean }) {
  return (
    <a
      className={"brand" + (login ? " login-brand" : "")}
      href={login ? "#" : "#overview"}
      aria-label="SG-CICT · Universidad de Córdoba"
    >
      <span className="brand-symbol">
        <img src="/assets/uco-logo.png" alt="" width="593" height="150" />
      </span>
      <span className="brand-word">
        SG<strong>CICT</strong>
        <small>Universidad de Córdoba</small>
      </span>
    </a>
  );
}
export function InstrumentImage({
  code,
  name,
  icon = "atom",
  decorative = false,
}: {
  code: string;
  name: string;
  icon?: string;
  decorative?: boolean;
}) {
  const src = instrumentImages[code];
  return src ? (
    <img
      className="instrument-image"
      src={src}
      alt={decorative ? "" : name}
      decoding="async"
    />
  ) : (
    <Icon name={icon} />
  );
}
export function Badge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={"badge badge-" + status}>
      <span />
      {label ?? statusName[status] ?? status}
    </span>
  );
}
export function Button({
  children,
  glyph,
  kind = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  glyph?: string;
  kind?: string;
}) {
  return (
    <button
      type="button"
      className={"button " + kind + " " + className}
      {...props}
    >
      {glyph && <Icon name={glyph} />}
      {children}
    </button>
  );
}
export function Empty({
  title,
  detail,
  children,
}: {
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name="search" />
      </span>
      <h3>{title}</h3>
      <p>{detail}</p>
      {children}
    </div>
  );
}
export function Heading({
  eyebrow,
  title,
  detail,
  children,
}: {
  eyebrow: string;
  title: string;
  detail: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{detail}</p>
      </div>
      {children && <div className="heading-actions">{children}</div>}
    </div>
  );
}
export function SectionHeading({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
      </div>
      {children}
    </div>
  );
}
export function LoginBackdrop() {
  return (
    <svg
      className="login-backdrop"
      viewBox="0 0 1200 250"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      <path d="M0 242h1200M0 225h1200M35 225V100h300V75h130V45h60V30h150v15h60v30h130v25h300v125M10 100h350M840 100h350M60 100V85h240v15M900 100V85h240v15M465 75h270M525 45h150M540 30V15h120v15M350 225V110h500v115" />
      {Array.from({ length: 18 }, (_, i) => {
        const x = 56 + i * 62;
        return (
          <path
            key={x}
            d={`M${x} 216v-53a18 18 0 0 1 36 0v53zM${x + 5} 126v-10a13 13 0 0 1 26 0v10zM${x + 18} 145v71`}
          />
        );
      })}
      <path d="M555 225v-67a45 45 0 0 1 90 0v67M567 225v-67a33 33 0 0 1 66 0v67M500 85h200M580 85V63h40v22" />
    </svg>
  );
}
export function LabIllustration() {
  return (
    <svg
      className="lab-illustration"
      viewBox="0 0 440 260"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="264" cy="127" r="100" fill="#e9e3f3" />
      <circle cx="264" cy="127" r="77" stroke="#cfc3e1" strokeDasharray="4 8" />
      <path d="M38 221h362" stroke="#c6bad7" strokeWidth="2" />
      <path
        d="M202 202h114a12 12 0 0 1 12 12v7H190v-7a12 12 0 0 1 12-12Z"
        fill="#4e3858"
      />
      <path
        d="M267 204v-30c33-9 49-36 38-64l-16 7c7 21-4 34-28 40l-27 4v43"
        fill="#fff"
        stroke="#684d70"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="m246 49 43 23-39 72-43-23z"
        fill="#fff"
        stroke="#684d70"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path d="m249 36 42 23-7 14-42-23z" fill="#684d70" />
      <path d="m215 126 27 15-8 15-27-15z" fill="#f2a11d" />
      <circle
        cx="280"
        cy="123"
        r="14"
        fill="#f2a11d"
        stroke="#684d70"
        strokeWidth="4"
      />
      <path
        d="M202 170h63"
        stroke="#684d70"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d="M98 156v30l-20 27a5 5 0 0 0 4 8h55a5 5 0 0 0 4-8l-20-27v-30"
        fill="#fff"
        stroke="#684d70"
        strokeWidth="3"
      />
      <path d="M91 202h37l10 15H81z" fill="#e8b848" />
      <path
        d="M94 155h32"
        stroke="#684d70"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M337 162v47a12 12 0 0 0 24 0v-47"
        fill="#fff"
        stroke="#684d70"
        strokeWidth="3"
      />
      <path d="M340 187h18v22a9 9 0 0 1-18 0z" fill="#b9d8cd" />
      <path
        d="M333 161h32"
        stroke="#684d70"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="m112 67 5 9 10 2-7 7 1 10-9-5-9 5 2-10-8-7 11-2 4-9Z"
        fill="#f2a11d"
      />
      <circle cx="369" cy="96" r="7" fill="#b8d5c9" />
      <circle cx="173" cy="44" r="4" fill="#a18ab7" />
    </svg>
  );
}
