import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { createRoot } from "react-dom/client";
import type { Snapshot, ReportRow } from "../src/model.ts";
import { AppContext, canReport, currentPage, pageTitles } from "./context.ts";
import type { Api, Filters, Page } from "./context.ts";
import { Brand, Button, Icon, LoginBackdrop } from "./components.tsx";
import { OperationDialog } from "./dialogs.tsx";
import type { DialogSelection } from "./dialogs.tsx";
import {
  Bookings,
  Catalog,
  Contact,
  Guide,
  Inbox,
  Incidents,
  Overview,
  Reports,
  Users,
} from "./pages.tsx";
import { date, dateKey, initials, roleName } from "./ui.ts";

class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
const errorText = (error: unknown) =>
  error instanceof Error
    ? error.message
    : "No se ha podido completar la operación.";
function Login({
  onLogin,
  accessMessage,
}: {
  onLogin: (email: string, password: string) => Promise<void>;
  accessMessage: string;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [showPassword, setShowPassword] = useState(false),
    busyRef = useRef(false);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current) return;
    const data = new FormData(event.currentTarget);
    busyRef.current = true;
    setBusy(true);
    setError("");
    try {
      await onLogin(String(data.get("email")), String(data.get("password")));
    } catch (error) {
      setError(errorText(error));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  return (
    <main className="login-layout" id="main" tabIndex={-1}>
      <LoginBackdrop />
      <section className="login-panel" aria-labelledby="login-title">
        <Brand login />
        <h1 id="login-title" className="sr-only">Acceso al SG-CICT</h1>
        {accessMessage && <p id="access-notice" className="form-error" role="alert">{accessMessage}</p>}
        <form id="login-form" onSubmit={submit} aria-busy={busy}>
          <label htmlFor="email">Correo electrónico</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            placeholder="tu.nombre@uco.es"
            maxLength={150}
            required
          />
          <label htmlFor="password">Contraseña</label>
          <div className="password-field">
            <input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Tu contraseña"
              maxLength={128}
              required
            />
            <button
              className="password-toggle"
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={
                showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
              }
              aria-pressed={showPassword}
            >
              {showPassword ? "Ocultar" : "Mostrar"}
            </button>
          </div>
          <p className="form-error" id="login-error" role="alert">
            {error}
          </p>
          <Button type="submit" className="full" disabled={busy}>
            {busy ? "Accediendo…" : "Acceder"}
          </Button>
        </form>
      </section>
    </main>
  );
}
function App() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null),
    [accessMessage, setAccessMessage] = useState(""),
    [now, setNow] = useState(0),
    [booting, setBooting] = useState(true),
    [page, setPage] = useState<Page>(currentPage);
  const [filters, setFilters] = useState<Filters>({
    search: "",
    category: "Todas",
    status: "all",
    scope: "all",
    month: dateKey(Date.now()).slice(0, 7),
  });
  const [reportRows, setReportRows] = useState<ReportRow[] | null>(null),
    [reportError, setReportError] = useState(""),
    [reportVersion, setReportVersion] = useState(0);
  const [dialog, setDialog] = useState<DialogSelection | null>(null),
    [mobileOpen, setMobileOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => matchMedia("(max-width: 760px)").matches,
  );
  const [notice, setNotice] = useState<{
    message: string;
    error: boolean;
    sequence: number;
  } | null>(null);
  const csrf = useRef(""),
    generation = useRef(0),
    noticeSequence = useRef(0),
    mounted = useRef(true),
    requests = useRef(new Set<AbortController>()),
    clock = useRef<{ server: number; local: number } | null>(null),
    refreshWork = useRef<{
      promise: Promise<void>;
      repeat: boolean;
    } | null>(null);
  const notify = useCallback(
    (message: string, error = false) =>
      setNotice({ message, error, sequence: ++noticeSequence.current }),
    [],
  );
  const api: Api = useCallback(
    async <T,>(path: string, body?: unknown): Promise<T> => {
      const version = generation.current,
        controller = new AbortController(),
        timer = window.setTimeout(() => controller.abort(), 15_000);
      requests.current.add(controller);
      try {
        const response = await fetch("/api/" + path, {
          method: body === undefined ? "GET" : "POST",
          credentials: "same-origin",
          headers:
            body === undefined
              ? {}
              : {
                  "Content-Type": "application/json",
                  "X-CSRF-Token": csrf.current,
                },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) {
          if (
            (response.status === 401 || data.code === "ACCOUNT_SUSPENDED") &&
            path !== "login" &&
            mounted.current &&
            version === generation.current
          ) {
            generation.current++;
            csrf.current = "";
            setSnapshot(null);
            setDialog(null);
            if (data.code === "ACCOUNT_SUSPENDED") setAccessMessage(data.error);
          }
          throw new HttpError(
            data.error ?? "La operación no está disponible.",
            response.status,
          );
        }
        return data as T;
      } catch (error) {
        if (error instanceof TypeError)
          throw new Error(
            "No se puede conectar con el servidor. Comprueba que sigue abierto en la terminal.",
          );
        if (error instanceof DOMException && error.name === "AbortError")
          throw new Error(
            "El servidor ha tardado demasiado. Vuelve a intentarlo.",
          );
        throw error;
      } finally {
        window.clearTimeout(timer);
        requests.current.delete(controller);
      }
    },
    [],
  );
  const refresh = useCallback((afterChange = true): Promise<void> => {
    if (refreshWork.current) {
      // An action may have completed after the current read began. Read again
      // before resolving its refresh, without overlapping state requests.
      if (afterChange) refreshWork.current.repeat = true;
      return refreshWork.current.promise;
    }
    const work = { promise: Promise.resolve(), repeat: false };
    work.promise = (async () => {
      do {
        work.repeat = false;
        const version = generation.current;
        try {
          const state = await api<Snapshot>("state");
          if (mounted.current && version === generation.current) {
            clock.current = { server: state.now, local: performance.now() };
            setNow(state.now);
            setSnapshot(state);
          }
        } catch (error) {
          if (version === generation.current) throw error;
        }
      } while (mounted.current && work.repeat);
    })().finally(() => {
      if (refreshWork.current === work) refreshWork.current = null;
    });
    refreshWork.current = work;
    return work.promise;
  }, [api]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      generation.current++;
      for (const controller of requests.current) controller.abort();
    };
  }, []);
  useEffect(() => {
    const link = document.querySelector<HTMLAnchorElement>(".skip-link");
    let frame = 0;
    const skip = (event: MouseEvent) => {
      event.preventDefault();
      setMobileOpen(false);
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        document.getElementById("main")?.focus();
      });
    };
    link?.addEventListener("click", skip);
    return () => {
      link?.removeEventListener("click", skip);
      cancelAnimationFrame(frame);
    };
  }, []);
  useEffect(() => {
    if (!snapshot) return;
    const tick = () => {
      if (document.visibilityState !== "hidden" && clock.current)
        setNow(clock.current.server + performance.now() - clock.current.local);
    };
    let lastAttempt = performance.now();
    const synchronize = () => {
      if (document.visibilityState === "hidden") return;
      tick();
      if (performance.now() - lastAttempt < 1000) return;
      lastAttempt = performance.now();
      // Transient background failures should not interrupt an open form.
      void refresh(false).catch(() => {});
    };
    const clockTimer = window.setInterval(tick, 1000),
      stateTimer = window.setInterval(synchronize, 30_000);
    window.addEventListener("focus", synchronize);
    document.addEventListener("visibilitychange", synchronize);
    return () => {
      window.clearInterval(clockTimer);
      window.clearInterval(stateTimer);
      window.removeEventListener("focus", synchronize);
      document.removeEventListener("visibilitychange", synchronize);
    };
  }, [!!snapshot, refresh]);
  useEffect(() => {
    const media = matchMedia("(max-width: 760px)");
    const change = () => {
      setIsMobile(media.matches);
      if (!media.matches) setMobileOpen(false);
    };
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    if (!isMobile || !mobileOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    const menu = document.getElementById("sidebar");
    menu?.querySelector<HTMLButtonElement>(".sidebar-close")?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
      if (event.key !== "Tab" || !menu) return;
      const controls = [...menu.querySelectorAll<HTMLElement>("a,button")];
      const first = controls[0],
        last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("keydown", keydown);
      if (opener?.isConnected) opener.focus();
    };
  }, [isMobile, mobileOpen]);
  useEffect(() => {
    let mounted = true;
    const version = generation.current;
    void (async () => {
      try {
        const session = await api<{ csrf: string }>("session");
        if (!mounted || version !== generation.current) return;
        csrf.current = session.csrf;
        await refresh();
      } catch (error) {
        if (mounted && !(error instanceof HttpError && error.status === 401))
          notify(errorText(error), true);
      } finally {
        if (mounted) setBooting(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [api, notify, refresh]);
  useEffect(() => {
    const change = () => {
      setPage(currentPage());
      setMobileOpen(false);
      setDialog(null);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = "SG-CICT · " + (snapshot ? pageTitles[page] : "Acceso");
  }, [page, !!snapshot]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 6500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (!snapshot || page !== "reports" || !canReport(snapshot)) return;
    let current = true;
    setReportRows(null);
    setReportError("");
    void api<ReportRow[]>("reports?month=" + encodeURIComponent(filters.month))
      .then((rows) => {
        if (current) setReportRows(rows);
      })
      .catch((error) => {
        if (current) setReportError(errorText(error));
      });
    return () => {
      current = false;
    };
  }, [snapshot, page, filters.month, reportVersion, api]);
  const login = async (email: string, password: string) => {
    const version = ++generation.current;
    const session = await api<{ csrf: string }>("login", { email, password });
    if (version !== generation.current) return;
    csrf.current = session.csrf;
    setAccessMessage("");
    location.hash = "#overview";
    setPage("overview");
    await refresh();
    if (version === generation.current)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("#main")?.focus(),
      );
  };
  const dispatch = async (action: string, id?: number) => {
    try {
      if (action === "logout") {
        const version = ++generation.current;
        await api("logout", {});
        if (version !== generation.current) return;
        generation.current++;
        csrf.current = "";
        setSnapshot(null);
        setDialog(null);
        setMobileOpen(false);
        setFilters((previous) => ({ ...previous, scope: "all" }));
        location.hash = "";
        notify("Has cerrado tu sesión.");
      } else if (action === "read") {
        await api("notifications/read", {});
        await refresh();
        notify("Tus notificaciones están al día.");
      } else if (action === "reload-report")
        setReportVersion((value) => value + 1);
      else setDialog({ operation: action, id });
    } catch (error) {
      notify(errorText(error), true);
    }
  };
  const saved = async (message: string) => {
    const version = generation.current;
    setDialog(null);
    try {
      await refresh();
      if (version === generation.current) notify(message);
    } catch (error) {
      notify(
        "La operación se ha guardado, pero no se pudo actualizar la pantalla. " +
          errorText(error),
        true,
      );
    }
  };
  const toast = (
    <div
      id="toast"
      className={notice ? "visible" + (notice.error ? " toast-error" : "") : ""}
      role="status"
      aria-live="polite"
    >
      {notice?.message}
    </div>
  );
  if (booting)
    return (
      <>
        <main className="initial-loading" id="main" tabIndex={-1}>
          <span className="loading-orbit" aria-hidden="true" />
          <p>Cargando…</p>
        </main>
        {toast}
      </>
    );
  if (!snapshot)
    return (
      <>
        <Login onLogin={login} accessMessage={accessMessage} />
        {toast}
      </>
    );
  const s = { ...snapshot, now },
    unread = s.notifications.filter((n) => n.readAt === null).length;
  const nav: [Page, string, string][] = [
    ["overview", "grid", "Vista general"],
    ["catalog", "microscope", "Instrumentos"],
    ["bookings", "calendar", "Catálogo de reservas"],
    ["incidents", "alert", "Incidencias"],
  ];
  if (canReport(s)) nav.push(["reports", "chart", "Informes de consumo"]);
  if (s.user.role === "admin")
    nav.push(["users", "users", "Usuarios y contratos"]);
  const pages = {
    overview: <Overview />,
    catalog: <Catalog />,
    bookings: <Bookings />,
    incidents: <Incidents />,
    reports: <Reports />,
    users: <Users />,
    inbox: <Inbox />,
    guide: <Guide />,
    contact: <Contact />,
  };
  return (
    <AppContext.Provider
      value={{
        api,
        snapshot: s,
        filters,
        setFilter: (key, value) =>
          setFilters((previous) => ({ ...previous, [key]: value })),
        dispatch: (action, id) => void dispatch(action, id),
        reportRows,
        reportError,
      }}
    >
      <div className={"workspace" + (mobileOpen ? " sidebar-open" : "")}>
        {mobileOpen && (
          <button
            className="sidebar-backdrop"
            tabIndex={-1}
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar menú"
          />
        )}
        <aside className="sidebar" id="sidebar" inert={isMobile && !mobileOpen}>
          <Brand />
          <button
            className="icon-button sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Cerrar navegación"
          >
            <Icon name="close" />
          </button>
          <div className="sidebar-profile" aria-label="Tu cuenta">
            <span className="avatar">{initials(s.user.name)}</span>
            <div className="profile-details">
              <strong>{s.user.name}</strong>{" "}
              <span className="profile-role">{roleName[s.user.role]}</span>
            </div>
          </div>
          <div className="workspace-label">Espacio de trabajo</div>
          <nav aria-label="Navegación principal">
            {nav.map(([id, glyph, label]) => (
              <a
                key={id}
                href={"#" + id}
                onClick={() => setMobileOpen(false)}
                className={"nav-link" + (page === id ? " active" : "")}
                aria-current={page === id ? "page" : undefined}
              >
                <Icon name={glyph} />
                <span>{label}</span>
                {id === "incidents" &&
                  s.incidents.some((i) => i.resolvedAt === null) && (
                    <span className="nav-count">
                      {s.incidents.filter((i) => i.resolvedAt === null).length}
                    </span>
                  )}
              </a>
            ))}
          </nav>
          <div className="sidebar-bottom">
            <a
              className={"nav-link" + (page === "guide" ? " active" : "")}
              href="#guide"
              onClick={() => setMobileOpen(false)}
            >
              <Icon name="book" />
              Documentación
            </a>
            <a
              className={"nav-link" + (page === "contact" ? " active" : "")}
              href="#contact"
              onClick={() => setMobileOpen(false)}
            >
              <Icon name="pin" />
              Contacto del centro
            </a>
            <div className="help-card">
              <span className="help-icon">
                <Icon name="code" />
              </span>
              <h3>Hecho para aprender</h3>
              <p>Explora el código y entiende cómo funciona cada parte.</p>
              <a href="#guide" onClick={() => setMobileOpen(false)}>
                Guía del prototipo
                <Icon name="chevron" />
              </a>
            </div>
            <div className="sidebar-institution">
              <span className="institution-mark">UCO</span>
              <span>
                Universidad
                <br />
                de Córdoba
              </span>
              <span className="local-dot" title="Servidor local activo" />
            </div>
          </div>
        </aside>
        <div className="workspace-main" inert={isMobile && mobileOpen}>
          <header className="topbar">
            <button
              className="icon-button mobile-menu"
              data-action="menu"
              onClick={() => setMobileOpen((open) => !open)}
              aria-label="Abrir o cerrar menú"
              aria-controls="sidebar"
              aria-expanded={mobileOpen}
            >
              <Icon name={mobileOpen ? "close" : "menu"} />
            </button>
            <div className="breadcrumb">
              Mi espacio<span>/</span>
              <strong>{pageTitles[page]}</strong>
            </div>
            <div className="topbar-actions">
              <span className="today-label">
                <Icon name="calendar" />
                {date(s.now, { weekday: "short", year: "numeric" })}
              </span>
              <a
                className="icon-button notifications-button"
                href="#inbox"
                aria-label={"Notificaciones: " + unread + " sin leer"}
              >
                <Icon name="bell" />
                {unread > 0 && <span className="notification-dot" />}
              </a>
              <button
                className="icon-button logout-button"
                data-action="logout"
                onClick={() => void dispatch("logout")}
                aria-label="Cerrar sesión"
              >
                <Icon name="logout" />
              </button>
            </div>
          </header>
          <main id="main" tabIndex={-1}>
            <div id="page">{pages[page]}</div>
            <footer className="page-footer">
              <span>SG-CICT · Universidad de Córdoba</span>
              <span>Prototipo educativo · Europe/Madrid</span>
            </footer>
          </main>
        </div>
      </div>
      {dialog && (
        <OperationDialog
          key={dialog.operation + "-" + dialog.id}
          selection={dialog}
          api={api}
          onClose={() => setDialog(null)}
          onSaved={saved}
        />
      )}
      {toast}
    </AppContext.Provider>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
