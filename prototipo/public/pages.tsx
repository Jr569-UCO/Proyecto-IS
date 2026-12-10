import type { BookingView, Instrument } from "../src/model.ts";
import type { ReactNode } from "react";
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
              (s.user.role === "admin" || b.assignedToMe);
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
                        {b.code}
                        {b.kind === "mantenimiento" && " · Mantenimiento"}
                      </small>
                    </span>
                  </div>
                </td>
                <td>
                  <strong>{date(b.startsAt, { weekday: "short" })}</strong>
                  <small>
                    {time(b.startsAt)} — {time(b.endsAt)}
                  </small>
                </td>
                <td>{b.technicianName ?? "No requiere técnico"}</td>
                <td>
                  <Badge status={b.status} />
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
      label: isStaff(s) ? "Reservas activas" : "Mis próximas reservas",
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
        cancelaciones posteriores quedan registradas para facturación.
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
          value={f.month}
          onChange={(e) => e.target.value && setFilter("month", e.target.value)}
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
          detail="Horas de uso y cancelación separadas, sin aplicar tarifas."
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
      <p className="footnote">
        <Icon name="book" />
        Las tarifas y los cobros quedan fuera del prototipo: vuestra
        especificación no fija importes.
      </p>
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
                  valid =
                    !!u.active &&
                    (!researcher ||
                      (u.contractStart <= s.now && u.contractEnd >= s.now));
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
                        label={valid ? "Activo" : "Bloqueado"}
                      />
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
  const { snapshot: s } = useApp();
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
export function Guide() {
  const manuals = [
    [
      "GUIA-CODIGO.md",
      "Ruta de lectura",
      "Por dónde empezar y cómo seguir una operación.",
    ],
    [
      "ARQUITECTURA.md",
      "Arquitectura",
      "Módulos, datos y flujo completo de una petición.",
    ],
    [
      "MANUAL-USUARIO.md",
      "Manual de usuario",
      "Recorridos guiados para cada perfil.",
    ],
    [
      "REQUISITOS.md",
      "Requisitos y alcance",
      "Correspondencia con vuestra P2 y límites de la demo.",
    ],
    ["API.md", "Peticiones HTTP", "Rutas, permisos y ejemplos de entrada."],
    [
      "PRUEBAS.md",
      "Verificación",
      "Casos automatizados y comprobaciones manuales.",
    ],
    [
      "DECISIONES.md",
      "Decisiones del prototipo",
      "Decisiones adoptadas y reglas pendientes de confirmar.",
    ],
    ["PLAN-TRABAJO.md", "Trabajo en equipo", "Propuesta de reparto y sprints."],
  ];
  return (
    <>
      <Heading
        eyebrow="Documentación"
        title="Entiende lo que estás viendo."
        detail="Una aplicación completa, con sus reglas a la vista y cada pieza documentada."
      />
      <section className="architecture-banner">
        <span className="eyebrow">De un clic a una reserva</span>
        <div className="architecture-flow">
          {[
            ["calendar", "React"],
            ["code", "TypeScript"],
            ["shield", "Reglas del sistema"],
            ["grid", "SQLite"],
          ].map(([glyph, label]) => (
            <span key={label}>
              <Icon name={glyph} />
              {label}
            </span>
          ))}
        </div>
        <p>
          El navegador solicita una operación; el servidor valida permisos y
          reglas antes de guardar cambios y generar avisos.
        </p>
      </section>
      <div className="guide-grid">
        {manuals.map(([file, title, detail]) => (
          <a
            className="guide-card"
            key={file}
            href={"/docs/" + file}
            target="_blank"
            rel="noopener"
          >
            <span>
              <Icon name="book" />
            </span>
            <h2>{title}</h2>
            <p>{detail}</p>
            <small>
              Abrir documento
              <Icon name="chevron" />
            </small>
          </a>
        ))}
      </div>
      <section className="panel guide-limits">
        <SectionHeading
          title="Qué representa esta demostración"
          detail="El alcance también forma parte del diseño."
        />
        <p>
          Los datos son ficticios. Las cuentas UCO se validan localmente: no
          existe conexión con Moodle. Los avisos se guardan en la bandeja, sin
          enviar correo. La aplicación funciona en tu ordenador; el despliegue
          institucional y la validación normativa quedan fuera del prototipo.
        </p>
        <p>
          La interfaz está construida con React y TypeScript. El servidor
          conserva las reglas del sistema y la persistencia SQLite.
        </p>
      </section>
    </>
  );
}
export function Contact() {
  return (
    <>
      <Heading
        eyebrow="Contacto"
        title="Hablemos de tu siguiente paso."
        detail="La información de contacto para todos los perfiles autorizados."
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
              "08:00 — 20:00 · Europe/Madrid",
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
          <a className="text-link" href="#guide">
            Consultar la documentación
          </a>
        </div>
      </section>
    </>
  );
}
