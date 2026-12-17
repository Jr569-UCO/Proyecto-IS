import { useEffect, useRef, useState } from "react";
import type { BookingView, Instrument } from "../src/model.ts";
import type { FormEvent, ReactNode } from "react";
import { AccountingPanel } from "./accounting.tsx";
import {
  Badge,
  Button,
  Empty,
  Heading,
  Icon,
  InstrumentImage,
  SectionHeading,
} from "./components.tsx";
import {
  canBook,
  canIncident,
  canMaintain,
  canReport,
  isStaff,
  useApp,
} from "./context.ts";
import {
  calendarDay,
  date,
  dateKey,
  hours,
  roleName,
  statusName,
  time,
} from "./ui.ts";

const VALID_MONTH = /^20\d{2}-(0[1-9]|1[0-2])$/;

export function ActionButton({
  action,
  id,
  children,
  glyph = "plus",
  kind = "primary",
  className = "",
}: {
  action: string;
  id?: number;
  children: ReactNode;
  glyph?: string;
  kind?: string;
  className?: string;
}) {
  const { dispatch } = useApp();
  return (
    <Button
      data-action={action}
      data-id={id}
      onClick={() => dispatch(action, id)}
      glyph={glyph}
      kind={kind}
      className={className}
    >
      {children}
    </Button>
  );
}
function BookingTable({ bookings }: { bookings: BookingView[] }) {
  const { snapshot: s, dispatch } = useApp();
  if (!bookings.length)
    return (
      <Empty
        title="No hay reservas en esta vista"
        detail="Prueba otros filtros o encuentra un instrumento para tu próximo experimento."
      >
        {canBook(s) && (
          <ActionButton action="book">Crear una reserva</ActionButton>
        )}
      </Empty>
    );
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label="Tabla de reservas"
    >
      <table>
        <thead>
          <tr>
            <th>Instrumento</th>
            <th>Fecha y horario</th>
            <th>Técnico asignado</th>
            <th>Estado</th>
            <th>
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {bookings.map((b) => {
            const instrument = s.instruments.find(
              (i) => i.id === b.instrumentId,
            );
            const cancel =
              b.status === "confirmada" &&
              b.startsAt > s.now &&
              (b.own || s.user.role === "admin");
            const use =
              canMaintain(s) &&
              b.kind === "experimento" &&
              (s.user.role === "admin" ||
                b.assignedToMe ||
                b.technicianName === null);
            const start =
              use &&
              b.status === "confirmada" &&
              b.startsAt <= s.now &&
              b.endsAt > s.now;
            return (
              <tr key={b.id}>
                <td>
                  <div className="table-instrument">
                    <span
                      className={"mini-art " + (instrument?.accent ?? "mint")}
                    >
                      <InstrumentImage
                        code={b.code}
                        name={b.instrumentName}
                        icon={instrument?.icon}
                        decorative
                      />
                    </span>
                    <span>
                      <strong>{b.instrumentName}</strong>
                      <small>
                        {b.code} · {b.room}
                        {b.kind === "mantenimiento" && " · Mantenimiento"}
                      </small>
                      {b.own && s.ownPurposes[b.id] && (
                        <small className="booking-purpose">
                          {s.ownPurposes[b.id]}
                        </small>
                      )}
                    </span>
                  </div>
                </td>
                <td>
                  <strong>{date(b.startsAt, { weekday: "short" })}</strong>
                  <small>
                    {time(b.startsAt)} — {time(b.endsAt)}
                  </small>
                  {b.actualStart !== null && (b.own || isStaff(s)) && (
                    <small className="real-usage">
                      {b.actualEnd !== null
                        ? "Uso real: " +
                          hours((b.actualEnd - b.actualStart) / 3_600_000) +
                          " (" +
                          time(b.actualStart) +
                          " — " +
                          (dateKey(b.actualStart) === dateKey(b.actualEnd)
                            ? time(b.actualEnd)
                            : date(b.actualEnd) + ", " + time(b.actualEnd)) +
                          ")"
                        : "En uso desde " + time(b.actualStart)}
                    </small>
                  )}
                </td>
                <td>{b.technicianName ?? "No requiere técnico"}</td>
                <td>
                  <Badge status={b.status} />
                  {b.displaceableByUco &&
                    b.startsAt - s.now > 7 * 86_400_000 && (
                      <small className="uco-priority-hint">
                        Desplazable por prioridad UCO (&gt;7 días)
                      </small>
                    )}
                  {!!b.billableCancellation && (
                    <small className="danger-text">
                      Cancelación facturable
                    </small>
                  )}
                </td>
                <td className="row-actions">
                  {cancel && (
                    <button
                      className="text-button danger-text"
                      data-action="cancel"
                      data-id={b.id}
                      onClick={() => dispatch("cancel", b.id)}
                    >
                      Cancelar
                    </button>
                  )}
                  {start && (
                    <button
                      className="text-button"
                      data-action="start"
                      data-id={b.id}
                      onClick={() => dispatch("start", b.id)}
                    >
                      Iniciar uso
                    </button>
                  )}
                  {use && b.status === "en_uso" && (
                    <button
                      className="text-button"
                      data-action="finish"
                      data-id={b.id}
                      onClick={() => dispatch("finish", b.id)}
                    >
                      Finalizar uso
                    </button>
                  )}
                  {!cancel && !start && !(use && b.status === "en_uso") && (
                    <span className="muted">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function Overview() {
  const { snapshot: s } = useApp();
  const operational = s.instruments.filter(
    (i) => i.state === "disponible",
  ).length;
  const active = s.bookings.filter((b) =>
    ["confirmada", "en_uso"].includes(b.status),
  );
  const relevant =
    isStaff(s) || s.user.role === "consulta"
      ? active
      : active.filter((b) => b.own);
  const upcoming = relevant
    .filter((b) => b.endsAt > s.now)
    .sort((a, b) => a.startsAt - b.startsAt)
    .slice(0, 4);
  const open = s.incidents.filter((i) => i.resolvedAt === null).length;
  const today = active.filter((b) => dateKey(b.startsAt) === dateKey(s.now));
  const stats = [
    {
      label: "Equipos operativos",
      value: operational,
      unit: "/ " + s.instruments.length,
      detail: "Preparados para investigar",
      glyph: "microscope",
      accent: "mint",
    },
    {
      label: "Reservas de hoy",
      value: today.length,
      unit: "sesiones",
      detail:
        hours(
          today.reduce((n, b) => n + (b.endsAt - b.startsAt) / 3_600_000, 0),
        ) + " programadas",
      glyph: "calendar",
      accent: "lavender",
    },
    {
      label:
        isStaff(s) || s.user.role === "consulta"
          ? "Reservas activas"
          : "Mis próximas reservas",
      value: relevant.filter((b) => b.endsAt > s.now).length,
      unit: "reservas",
      detail: "Consultar planificación",
      glyph: "clock",
      accent: "peach",
      href: "#bookings",
    },
    {
      label: "Incidencias abiertas",
      value: open,
      unit: "en seguimiento",
      detail: open ? "Ver seguimiento técnico" : "Todo está en orden",
      glyph: "shield",
      accent: open ? "rose" : "mint",
      href: "#incidents",
    },
  ];
  const week = Array.from({ length: 5 }, (_, i) => {
    const day = calendarDay(s.now, i);
    const bookings = active.filter((b) => dateKey(b.startsAt) === dateKey(day));
    const percent =
      (bookings.reduce((n, b) => n + (b.endsAt - b.startsAt) / 3_600_000, 0) /
        (12 * s.instruments.length)) *
      100;
    return (
      <div className="chart-day" key={day}>
        <span className="chart-value">{bookings.length}</span>
        <div className="chart-bar-track">
          <div
            className={
              "chart-bar level-" +
              Math.max(0, Math.min(10, Math.ceil(percent / 10))) +
              (i === 0 ? " current" : "")
            }
          />
        </div>
        <strong>
          {date(day, { weekday: "short", day: undefined, month: undefined })}
        </strong>
        <small>{date(day, { month: undefined })}</small>
      </div>
    );
  });
  return (
    <>
      <Heading
        eyebrow="SG-CICT"
        title="Vista general"
        detail="Reservas, instrumentos e incidencias del centro."
      >
        {canMaintain(s) && (
          <ActionButton action="maintenance" glyph="shield">
            Programar mantenimiento
          </ActionButton>
        )}
        {canBook(s) && <ActionButton action="book">Nueva reserva</ActionButton>}
      </Heading>
      <section className="stats-grid" aria-label="Resumen del centro">
        {stats.map((stat) => (
          <article className="stat-card" key={stat.label}>
            <div className="stat-top">
              <span className="stat-label">{stat.label}</span>
              <span className={"stat-icon " + stat.accent}>
                <Icon name={stat.glyph} />
              </span>
            </div>
            <div className="stat-value">
              {stat.value}
              <small>{stat.unit}</small>
            </div>
            {stat.href ? (
              <a className="stat-detail stat-link" href={stat.href}>
                {stat.detail}
                <Icon name="chevron" />
              </a>
            ) : (
              <span className="stat-detail">{stat.detail}</span>
            )}
          </article>
        ))}
      </section>
      <div className="dashboard-columns">
        <section className="panel upcoming-panel">
          <SectionHeading
            title="Próximas reservas"
            detail="Tu actividad, organizada."
          >
            <a className="text-link" href="#bookings">
              Ver todas
            </a>
          </SectionHeading>
          <BookingTable bookings={upcoming} />
        </section>
        <section className="panel week-panel">
          <SectionHeading
            title="Pulso del centro"
            detail="Reservas de los próximos cinco días"
          />
          <div className="chart">{week}</div>
          <p className="chart-legend">
            Altura aproximada según capacidad reservada
          </p>
        </section>
      </div>
      <div className="dashboard-columns secondary-columns">
        <section className="panel featured-panel">
          <SectionHeading
            title="Listos para tu investigación"
            detail="Equipos disponibles en el centro."
          >
            <a className="text-link" href="#catalog">
              Ver catálogo
            </a>
          </SectionHeading>
          <div className="featured-list">
            {s.instruments
              .filter((i) => i.state === "disponible")
              .slice(0, 3)
              .map((i) => (
                <a href="#catalog" className="featured-item" key={i.id}>
                  <span className={"mini-art " + i.accent}>
                    <InstrumentImage
                      code={i.code}
                      name={i.name}
                      icon={i.icon}
                      decorative
                    />
                  </span>
                  <span>
                    <strong>{i.name}</strong>
                    <small>
                      {i.category} · {i.room}
                    </small>
                  </span>
                  <Icon name="chevron" />
                </a>
              ))}
          </div>
        </section>
        <section className="panel activity-panel">
          <SectionHeading
            title="Actividad reciente"
            detail={
              isStaff(s)
                ? "Los últimos movimientos del centro."
                : "Los últimos movimientos de tu cuenta."
            }
          />
          <div className="activity-list">
            {s.activity.length ? (
              s.activity.slice(0, 4).map((a) => (
                <div className="activity-item" key={a.id}>
                  <span className="activity-dot" />
                  <div>
                    <p>{a.description}</p>
                    <small>
                      {date(a.createdAt)} · {time(a.createdAt)}
                    </small>
                  </div>
                </div>
              ))
            ) : (
              <p className="muted">
                Tu actividad aparecerá aquí cuando empieces a utilizar el
                centro.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
function InstrumentCard({ instrument: i }: { instrument: Instrument }) {
  const { snapshot: s } = useApp();
  const maintenance = s.bookings.some(
    (b) =>
      b.instrumentId === i.id &&
      b.kind === "mantenimiento" &&
      b.status === "confirmada" &&
      b.startsAt <= s.now &&
      b.endsAt > s.now,
  );
  const next = s.bookings
    .filter(
      (b) =>
        b.instrumentId === i.id &&
        b.status === "confirmada" &&
        b.startsAt > s.now,
    )
    .sort((a, b) => a.startsAt - b.startsAt)[0];
  const state =
    i.state === "averiado"
      ? "averiado"
      : maintenance
        ? "mantenimiento"
        : "disponible";
  return (
    <article className="instrument-card">
      <div className="instrument-art">
        <span className="instrument-category">{i.category}</span>
        <InstrumentImage code={i.code} name={i.name} icon={i.icon} />
        <span className="instrument-code-art">{i.code}</span>
      </div>
      <div className="instrument-info">
        <div className="instrument-status">
          <Badge status={state} />
          <span>
            <Icon name="pin" />
            {i.room}
          </span>
        </div>
        <h2>{i.name}</h2>
        <p>{i.description}</p>
        <div className="instrument-meta">
          <Icon name={i.needsTechnician ? "users" : "shield"} />
          <span>
            {i.needsTechnician ? "Con supervisión técnica" : "Uso autónomo"}
          </span>
        </div>
        <div className="next-slot">
          <Icon name="calendar" />
          <span>
            {state === "averiado"
              ? "Pendiente de reparación"
              : next
                ? "Próxima reserva: " +
                  date(next.startsAt) +
                  ", " +
                  time(next.startsAt)
                : "Sin próximas reservas"}
          </span>
        </div>
        <div className="instrument-card-bottom">
          <span>
            Lunes a viernes<strong>08:00 — 20:00</strong>
          </span>
          {canMaintain(s) && (
            <ActionButton
              action="maintenance"
              id={i.id}
              kind="secondary"
              className="small"
              glyph="shield"
            >
              Programar mantenimiento
            </ActionButton>
          )}
          {canBook(s) && state !== "averiado" ? (
            <ActionButton
              action="book"
              id={i.id}
              kind="secondary"
              className="small"
              glyph="calendar"
            >
              Reservar
            </ActionButton>
          ) : !canMaintain(s) ? (
            <a
              className="text-link"
              href={"#" + (state === "averiado" ? "incidents" : "bookings")}
            >
              {state === "averiado" ? "Ver incidencia" : "Ver reservas"}
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
export function Catalog() {
  const { snapshot: s, filters: f, setFilter } = useApp();
  const items = s.instruments.filter(
    (i) =>
      (f.category === "Todas" || f.category === i.category) &&
      (i.name + " " + i.code + " " + i.category)
        .toLowerCase()
        .includes(f.search.toLowerCase()),
  );
  const categories = [
    "Todas",
    ...new Set(s.instruments.map((i) => i.category)),
  ];
  return (
    <>
      <Heading
        eyebrow="Equipamiento científico"
        title="Encuentra tu próximo descubrimiento."
        detail="Explora el catálogo y elige el instrumento para tu investigación."
      />
      <div className="catalog-toolbar">
        <label className="search-box" htmlFor="catalog-search">
          <Icon name="search" />
          <input
            id="catalog-search"
            type="search"
            value={f.search}
            onChange={(e) => setFilter("search", e.target.value)}
            placeholder="Buscar por nombre, código o técnica…"
            aria-label="Buscar instrumentos"
          />
        </label>
        <span className="results-count" aria-live="polite">
          {items.length} instrumentos
        </span>
      </div>
      <div className="filter-chips" aria-label="Filtrar por técnica">
        {categories.map((c) => (
          <button
            key={c}
            className={"filter-chip" + (f.category === c ? " selected" : "")}
            onClick={() => setFilter("category", c)}
            data-action="category"
            data-category={c}
            aria-pressed={f.category === c}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="instrument-grid">
        {items.map((i) => (
          <InstrumentCard key={i.id} instrument={i} />
        ))}
      </div>
      {!items.length && (
        <Empty
          title="No encontramos ese instrumento"
          detail="Prueba otro término o selecciona otra técnica."
        />
      )}
    </>
  );
}
export function Bookings() {
  const { snapshot: s, filters: f, setFilter } = useApp();
  const rows = s.bookings
    .filter(
      (b) =>
        (f.scope !== "mine" || b.own) &&
        (f.status === "all" || b.status === f.status),
    )
    .sort((a, b) => a.startsAt - b.startsAt);
  return (
    <>
      <Heading
        eyebrow="Planificación del centro"
        title="Catálogo de reservas"
        detail="Todo lo que necesitas para organizar tu próxima sesión."
      >
        {canMaintain(s) && (
          <ActionButton action="maintenance" kind="secondary" glyph="shield">
            Programar mantenimiento
          </ActionButton>
        )}
        {canBook(s) && <ActionButton action="book">Nueva reserva</ActionButton>}
      </Heading>
      <div className="info-strip">
        <Icon name="shield" />
        <span>
          Consulta la ocupación de los instrumentos sin identificar a las
          personas que han reservado. Puedes ver el técnico asignado a cada reserva.
        </span>
        <strong>
          {
            s.bookings.filter(
              (b) => b.status === "confirmada" && b.endsAt > s.now,
            ).length
          }{" "}
          próximas reservas
        </strong>
      </div>
      <section className="panel">
        <div className="table-toolbar">
          <div className="segmented">
            {[
              ["all", "Todas las reservas"],
              ["mine", "Mis reservas"],
            ].map(([value, label]) => (
              <button
                key={value}
                className={f.scope === value ? "selected" : ""}
                data-action="scope"
                data-scope={value}
                aria-pressed={f.scope === value}
                onClick={() => setFilter("scope", value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="inline-label" htmlFor="booking-status">
            Estado
            <select
              id="booking-status"
              value={f.status}
              onChange={(e) => setFilter("status", e.target.value)}
            >
              <option value="all">Todos los estados</option>
              {[
                "confirmada",
                "en_uso",
                "finalizada",
                "cancelada",
                "desplazada",
              ].map((status) => (
                <option key={status} value={status}>
                  {statusName[status]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <BookingTable bookings={rows} />
      </section>
      <p className="footnote">
        <Icon name="clock" />
        Cancelación gratuita con al menos 24 horas de antelación. Las
        cancelaciones posteriores se facturan y suspenden la cuenta del titular durante 24 horas. La franja queda disponible para otros usuarios.
      </p>
    </>
  );
}
export function Incidents() {
  const { snapshot: s } = useApp();
  const open = s.incidents.filter((i) => i.resolvedAt === null),
    closed = s.incidents.filter((i) => i.resolvedAt !== null);
  const cards = (items: typeof open) => (
    <div className="incident-grid">
      {items.map((i) => (
        <article className="incident-card" key={i.id}>
          <div className="incident-top">
            <span className="incident-number">
              INC-{String(i.id).padStart(3, "0")}
            </span>
            <Badge
              status={i.resolvedAt ? "finalizada" : "averiado"}
              label={i.resolvedAt ? "Resuelta" : "En seguimiento"}
            />
          </div>
          <h3>{i.instrumentName}</h3>
          <p>{i.description}</p>
          <div className="incident-footer">
            <span>
              <Icon name="calendar" />
              {date(i.createdAt)}
            </span>
            <small>{i.code}</small>
          </div>
          {i.resolvedAt ? (
            <div className="resolution">
              <strong>Resolución técnica</strong>
              <p>{i.resolution}</p>
            </div>
          ) : canMaintain(s) ? (
            <ActionButton
              action="resolve"
              id={i.id}
              kind="secondary"
              className="full"
              glyph="check"
            >
              Registrar reparación
            </ActionButton>
          ) : (
            <div className="incident-note">
              <Icon name="shield" />
              El equipo queda bloqueado hasta su reparación.
            </div>
          )}
        </article>
      ))}
    </div>
  );
  return (
    <>
      <Heading
        eyebrow="Cuidado del equipamiento"
        title="Cada equipo, en buenas manos."
        detail="Comunica una avería y sigue su resolución con el equipo técnico."
      >
        {canIncident(s) && (
          <ActionButton action="incident" glyph="alert">
            Comunicar incidencia
          </ActionButton>
        )}
      </Heading>
      <div className="incident-summary">
        <span className="summary-icon rose">
          <Icon name="alert" />
        </span>
        <div>
          <strong>{open.length} incidencias en seguimiento</strong>
          <p>
            Las averías bloquean nuevas reservas y generan avisos a las personas
            afectadas.
          </p>
        </div>
        <span className="summary-resolved">
          <Icon name="check" />
          {closed.length} resueltas
        </span>
      </div>
      {open.length ? (
        cards(open)
      ) : (
        <Empty
          title="Todo está en orden"
          detail="No hay incidencias abiertas en los equipos del centro."
        />
      )}
      {closed.length > 0 && (
        <>
          <SectionHeading title="Historial de reparaciones" />
          {cards(closed)}
        </>
      )}
    </>
  );
}
export function Reports() {
  const {
    snapshot: s,
    filters: f,
    setFilter,
    reportRows: rows,
    reportError,
  } = useApp();
  const [monthInput, setMonthInput] = useState(f.month);
  useEffect(() => setMonthInput(f.month), [f.month]);
  if (!canReport(s))
    return (
      <Empty
        title="Acceso reservado"
        detail="Los informes están disponibles para administración y contabilidad."
      />
    );
  const total = rows?.reduce((n, r) => n + r.usageHours, 0) ?? 0,
    cancelled = rows?.reduce((n, r) => n + r.cancellationHours, 0) ?? 0;
  return (
    <>
      <Heading
        eyebrow="Consumo y trazabilidad"
        title="La investigación, en cifras."
        detail="Horas reales por cliente e instrumento para apoyar la facturación."
      >
        <a
          className="button secondary"
          href={"/api/reports.csv?month=" + encodeURIComponent(f.month)}
        >
          <Icon name="download" />
          Exportar CSV
        </a>
      </Heading>
      <div className="report-period">
        <label htmlFor="report-month">Periodo del informe</label>
        <input
          id="report-month"
          type="month"
          min="2000-01"
          max="2099-12"
          pattern="20[0-9]{2}-(0[1-9]|1[0-2])"
          placeholder="AAAA-MM"
          value={monthInput}
          onChange={(e) => {
            const next = e.target.value;
            setMonthInput(next);
            if (VALID_MONTH.test(next)) setFilter("month", next);
          }}
          onBlur={() => {
            if (!VALID_MONTH.test(monthInput)) setMonthInput(f.month);
          }}
        />
        <span>Hora del centro: Europe/Madrid</span>
      </div>
      <div className="report-stats">
        {[
          [
            "Uso real registrado",
            hours(total),
            "Sesiones finalizadas en el periodo",
          ],
          [
            "Cancelaciones tardías",
            hours(cancelled),
            "Duración prevista de reservas canceladas",
          ],
          [
            "Clientes con consumo",
            String(new Set(rows?.map((r) => r.userId)).size),
            "Agrupados por persona y equipo",
          ],
        ].map(([label, value, detail]) => (
          <article className="report-stat" key={label}>
            <span>{label}</span>
            <strong>{rows === null ? "—" : value}</strong>
            <small>{detail}</small>
          </article>
        ))}
      </div>
      <section className="panel">
        <SectionHeading
          title="Detalle del consumo"
          detail="Horas de uso y cancelación separadas por equipo."
        />
        {reportError ? (
          <div className="empty-state" role="alert">
            <h3>No se pudo cargar el informe</h3>
            <p>{reportError}</p>
            <ActionButton action="reload-report" kind="secondary" glyph="chart">
              Reintentar
            </ActionButton>
          </div>
        ) : rows === null ? (
          <div className="empty-state" role="status">
            Cargando informe…
          </div>
        ) : rows.length ? (
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Informe de consumo"
          >
            <table>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Instrumento</th>
                  <th>Uso real</th>
                  <th>Cancelación tardía</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, index) => (
                  <tr key={r.userId + "-" + index}>
                    <td>
                      <strong>{r.userName}</strong>
                      <small>{r.company}</small>
                    </td>
                    <td>{r.instrumentName}</td>
                    <td>{hours(r.usageHours)}</td>
                    <td>{hours(r.cancellationHours)}</td>
                    <td>
                      <strong>{hours(r.totalHours)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Este mes aún no tiene consumo"
            detail="Selecciona otro periodo o finaliza una sesión de uso real."
          />
        )}
      </section>
      <AccountingPanel month={f.month} />
    </>
  );
}
export function Users() {
  const { snapshot: s, dispatch } = useApp();
  if (s.user.role !== "admin")
    return (
      <Empty
        title="Acceso reservado"
        detail="La gestión de cuentas pertenece a administración."
      />
    );
  return (
    <>
      <Heading
        eyebrow="Personas que hacen ciencia"
        title="Tu equipo, conectado."
        detail="Gestiona cuentas externas y la vigencia de los contratos."
      >
        <ActionButton action="user" glyph="users">
          Alta de cuenta externa
        </ActionButton>
      </Heading>
      <section className="panel">
        <SectionHeading
          title="Usuarios del centro"
          detail={
            s.users.length +
            " cuentas de demostración y cuentas creadas desde el prototipo."
          }
        />
        <div
          className="table-scroll"
          tabIndex={0}
          role="region"
          aria-label="Usuarios del centro"
        >
          <table>
            <thead>
              <tr>
                <th>Persona</th>
                <th>Perfil</th>
                <th>Entidad</th>
                <th>Acceso</th>
                <th>Contrato</th>
                <th>
                  <span className="sr-only">Acciones</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {s.users.map((u) => {
                const researcher = ["uco", "externo"].includes(u.role),
                  suspended = u.suspendedUntil > s.now,
                  contractValid =
                    !researcher ||
                    (u.contractStart <= s.now && u.contractEnd >= s.now),
                  valid = !!u.active && !suspended && contractValid,
                  accessLabel = !u.active
                    ? "Desactivado"
                    : suspended
                      ? "Suspendido 24 h"
                      : contractValid
                        ? "Activo"
                        : u.contractStart > s.now
                          ? "Contrato pendiente"
                          : "Contrato vencido";
                return (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.name}</strong>
                      <small>{u.email}</small>
                    </td>
                    <td>{roleName[u.role]}</td>
                    <td>{u.company}</td>
                    <td>
                      <Badge
                        status={valid ? "disponible" : "averiado"}
                        label={accessLabel}
                      />
                      {!!u.active && suspended && (
                        <small className="danger-text">
                          Hasta {date(u.suspendedUntil)}, {time(u.suspendedUntil)}
                        </small>
                      )}
                    </td>
                    <td>
                      {researcher ? (
                        date(u.contractEnd, { year: "numeric" })
                      ) : (
                        <span className="muted">Perfil interno</span>
                      )}
                    </td>
                    <td>
                      {researcher && (
                        <button
                          className="text-button"
                          data-action="contract"
                          data-id={u.id}
                          onClick={() => dispatch("contract", u.id)}
                        >
                          Editar contrato
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
export function Inbox() {
  const { api, snapshot: s, refresh, notify } = useApp();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const toggleAlerts = async (enabled: boolean) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await api("notifications/preferences", { statusAlertsEnabled: enabled });
      await refresh();
      notify(
        enabled
          ? "Avisos de estado de instrumentos activados."
          : "Avisos de estado de instrumentos desactivados.",
      );
    } catch (err) {
      notify(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la preferencia de avisos.",
        true,
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <Heading
        eyebrow="Tu bandeja"
        title="Al día con lo que importa."
        detail="Confirmaciones, cambios y novedades relacionadas con tus reservas."
      >
        {s.notifications.some((n) => n.readAt === null) && (
          <ActionButton action="read" kind="secondary" glyph="check">
            Marcar todo como leído
          </ActionButton>
        )}
      </Heading>
      <section className="panel preference-panel" aria-label="Preferencias de avisos">
        <div>
          <strong>Avisos por cambio de estado de instrumentos</strong>
          <p className="muted">
            Controla si deseas recibir notificaciones cuando un equipo reservado
            sufra una avería o vuelva a estar disponible.
          </p>
        </div>
        <label className="checkbox-label" htmlFor="status-alerts-toggle">
          <input
            id="status-alerts-toggle"
            type="checkbox"
            checked={Boolean(s.user.statusAlertsEnabled)}
            disabled={busy}
            onChange={(e) => void toggleAlerts(e.currentTarget.checked)}
          />
          {busy
            ? "Guardando…"
            : s.user.statusAlertsEnabled
              ? "Activados"
              : "Desactivados"}
        </label>
      </section>
      <section className="panel notification-list">
        {s.notifications.length ? (
          s.notifications.map((n) => (
            <article
              className={
                "notification-item" + (n.readAt === null ? " unread" : "")
              }
              key={n.id}
            >
              <span className="notification-icon">
                <Icon name="bell" />
              </span>
              <div>
                <h2>{n.title}</h2>
                <p>{n.message}</p>
                <small>
                  {date(n.createdAt)} · {time(n.createdAt)}
                </small>
              </div>
              {n.readAt === null && <span className="unread-label">Nuevo</span>}
            </article>
          ))
        ) : (
          <Empty
            title="Todo al día"
            detail="Tus avisos aparecerán aquí cuando se produzcan cambios."
          />
        )}
      </section>
      <p className="footnote">
        <Icon name="mail" />
        Esta bandeja representa el envío de correos en la demostración. No se
        envían mensajes externos.
      </p>
    </>
  );
}
export function Contact() {
  const { api, refresh } = useApp();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [sent, setSent] = useState("");
  const busyRef = useRef(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    busyRef.current = true;
    setBusy(true);
    setError("");
    setSent("");
    try {
      await api<{ id: number }>("contact", {
        subject: String(data.get("subject") ?? ""),
        message: String(data.get("message") ?? ""),
      });
      form.reset();
      setSent(
        "Mensaje enviado a administración del CICT. Recibirás respuesta en un plazo máximo de 24 horas laborables.",
      );
      void refresh().catch(() => {});
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar tu consulta al CICT.",
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <>
      <Heading
        eyebrow="Contacto"
        title="Hablemos de tu siguiente paso."
        detail="Consulta los datos del centro o envía un mensaje directo a administración."
      />
      <section className="contact-layout">
        <div className="contact-visual">
          <Icon name="atom" />
          <h2>
            El conocimiento
            <br />
            se construye
            <br />
            <span>en equipo.</span>
          </h2>
          <p>
            Centro de Instrumentación
            <br />
            Científico-Técnico
          </p>
        </div>
        <div className="panel contact-details">
          <span className="pill-label">Datos de demostración</span>
          <h2>Contacto del CICT</h2>
          <p>
            Estos datos ilustran la pantalla. Sustitúyelos por el contacto
            oficial antes de utilizar el proyecto fuera de la práctica.
          </p>
          {[
            ["mail", "Correo de ejemplo", "contacto@cict.example.invalid"],
            [
              "pin",
              "Ubicación de ejemplo",
              "Centro de Instrumentación · Universidad de Córdoba",
            ],
            [
              "clock",
              "Franja de experimentos",
              "Lunes a viernes · 08:00 — 20:00 · Europe/Madrid",
            ],
            [
              "shield",
              "Plazo de respuesta",
              "Máximo 24 horas laborables",
            ],
          ].map(([glyph, label, value]) => (
            <div key={label}>
              <Icon name={glyph} />
              <span>
                <small>{label}</small>
                <strong>{value}</strong>
              </span>
            </div>
          ))}
        </div>
      </section>
      <section className="panel contact-form-panel" aria-label="Enviar mensaje al CICT">
        <SectionHeading
          title="Enviar mensaje al CICT"
          detail="Tu consulta se remitirá a administración. El envío por correo se simula en la bandeja de notificaciones."
        />
        <form id="contact-form" className="contact-form" onSubmit={submit} aria-busy={busy}>
          <label htmlFor="contact-subject">Asunto</label>
          <input
            id="contact-subject"
            name="subject"
            minLength={3}
            maxLength={120}
            placeholder="Ej.: Consulta sobre calibración o contrato"
            required
          />
          <label htmlFor="contact-message">Mensaje</label>
          <textarea
            id="contact-message"
            name="message"
            minLength={10}
            maxLength={1500}
            rows={4}
            placeholder="Describe tu consulta para el equipo del CICT…"
            required
          />
          <p className="form-error" id="contact-error" role="alert">
            {error}
          </p>
          {sent && (
            <p className="availability success" id="contact-success" role="status">
              {sent}
            </p>
          )}
          <div className="contact-form-actions">
            <Button type="submit" glyph="mail" disabled={busy}>
              {busy ? "Enviando…" : "Enviar mensaje"}
            </Button>
          </div>
        </form>
      </section>
    </>
  );
}
