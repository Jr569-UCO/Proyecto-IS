import { useEffect, useRef, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import type { BookingInput } from "../src/model.ts";
import type { Api } from "./context.ts";
import { useApp } from "./context.ts";
import { Button, Icon } from "./components.tsx";
import { date, dateKey, hours, isWorkingDate, nextWorkingDay, time } from "./ui.ts";

export interface DialogSelection {
  operation: string;
  id?: number;
}
const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "No se pudo completar la operación.";
const hourOptions = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, i) => {
    const value = String(first + i).padStart(2, "0") + ":00";
    return (
      <option key={value} value={value}>
        {value}
      </option>
    );
  });
function bookingInput(form: HTMLFormElement): BookingInput {
  const data = new FormData(form);
  return {
    instrumentId: Number(data.get("instrumentId")),
    startsAt: data.get("date") + "T" + data.get("start"),
    endsAt: data.get("date") + "T" + data.get("end"),
    purpose: String(data.get("purpose") ?? ""),
    kind: data.get("kind") as BookingInput["kind"],
  };
}
function Hint({
  children,
  glyph = "shield",
}: {
  children: ReactNode;
  glyph?: string;
}) {
  return (
    <div className="form-hint">
      <Icon name={glyph} />
      {children}
    </div>
  );
}
function ContractDates({ start, end }: { start: string; end: string }) {
  return (
    <div className="form-columns">
      <div>
        <label htmlFor="contract-start">Inicio del contrato</label>
        <input
          id="contract-start"
          name="contractStart"
          type="date"
          defaultValue={start}
          required
        />
      </div>
      <div>
        <label htmlFor="contract-end">Fin del contrato</label>
        <input
          id="contract-end"
          name="contractEnd"
          type="date"
          defaultValue={end}
          required
        />
      </div>
    </div>
  );
}
function BookingFields({
  id,
  maintenance,
}: {
  id?: number;
  maintenance: boolean;
}) {
  const { snapshot: s } = useApp();
  const [start, setStart] = useState("10:00"),
    [end, setEnd] = useState("11:00"),
    [dateError, setDateError] = useState("");
  const firstEnd = Number(start.slice(0, 2)) + 1;
  return (
    <>
      <input
        type="hidden"
        name="kind"
        value={maintenance ? "mantenimiento" : "experimento"}
      />
      <label htmlFor="instrumentId">Instrumento</label>
      <select
        id="instrumentId"
        name="instrumentId"
        defaultValue={
          id ??
          s.instruments.find((i) => i.state === "disponible")?.id ??
          s.instruments[0]?.id
        }
        required
      >
        {s.instruments.map((i) => (
          <option
            key={i.id}
            value={i.id}
            disabled={i.state === "averiado" && !maintenance}
          >
            {i.name} · {i.code}
            {i.state === "averiado" && " · Averiado"}
          </option>
        ))}
      </select>
      <label htmlFor="booking-date">
        {maintenance ? "Día del mantenimiento" : "Día del experimento"}
      </label>
      <input
        id="booking-date"
        name="date"
        type="date"
        min={dateKey(s.now)}
        defaultValue={dateKey(nextWorkingDay(s.now))}
        onChange={(event) => {
          const value = event.currentTarget.value;
          const message = value && !isWorkingDate(value)
            ? "Solo se puede reservar de lunes a viernes. Elige un día entre semana."
            : "";
          event.currentTarget.setCustomValidity(message);
          setDateError(message);
        }}
        aria-describedby="booking-date-error booking-hours"
        required
      />
      <p className="form-error" id="booking-date-error" aria-live="polite">
        {dateError}
      </p>
      <div className="form-columns">
        <div>
          <label htmlFor="start-time">Hora de inicio</label>
          <div className="time-select">
            <Icon name="clock" />
            <select
              id="start-time"
              name="start"
              value={start}
              onChange={(e) => {
                const next = e.target.value;
                setStart(next);
                setEnd((previous) =>
                  previous > next
                    ? previous
                    : String(Number(next.slice(0, 2)) + 1).padStart(2, "0") +
                      ":00",
                );
              }}
              aria-describedby="booking-hours"
              required
            >
              {hourOptions(8, 19)}
            </select>
            <Icon name="chevron" className="time-select-chevron" />
          </div>
        </div>
        <div>
          <label htmlFor="end-time">Hora de fin</label>
          <div className="time-select">
            <Icon name="clock" />
            <select
              id="end-time"
              name="end"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              aria-describedby="booking-hours"
              required
            >
              {hourOptions(firstEnd, 20)}
            </select>
            <Icon name="chevron" className="time-select-chevron" />
          </div>
        </div>
      </div>
      <label htmlFor="purpose">
        {maintenance ? "Trabajo previsto" : "Motivo de la reserva"}
      </label>
      <textarea
        id="purpose"
        name="purpose"
        minLength={5}
        maxLength={300}
        rows={3}
        placeholder="Cuéntanos brevemente qué necesitas realizar…"
        required
      />
      <div className="form-hint" id="booking-hours">
        <Icon name="clock" />
        De lunes a viernes, horas enteras de 08:00 a 20:00 · Formato de 24 horas · Europe/Madrid.{" "}
        {maintenance
          ? "El mantenimiento ocupa también al técnico."
          : "El técnico se asigna automáticamente cuando es necesario."}
      </div>
    </>
  );
}
export function OperationDialog({
  selection,
  api,
  onClose,
  onSaved,
}: {
  selection: DialogSelection;
  api: Api;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const { snapshot: s } = useApp();
  const { operation, id } = selection;
  const modal = useRef<HTMLDialogElement>(null),
    form = useRef<HTMLFormElement>(null),
    busyRef = useRef(false),
    availabilityGeneration = useRef(0);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<{
    success: boolean;
    message: string;
  } | null>(null);
  const booking = s.bookings.find((b) => b.id === id),
    incident = s.incidents.find((i) => i.id === id),
    user = s.users.find((u) => u.id === id);
  const isBooking = operation === "book" || operation === "maintenance";
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null,
      element = modal.current;
    element?.showModal();
    return () => {
      availabilityGeneration.current++;
      element?.close();
      if (opener?.isConnected) opener.focus();
      else document.querySelector<HTMLElement>("#main")?.focus();
    };
  }, []);
  const clearAvailability = () => {
    availabilityGeneration.current++;
    setAvailability(null);
    setChecking(false);
  };
  const checkAvailability = async () => {
    if (!form.current || checking) return;
    for (const name of ["instrumentId", "date", "start", "end"]) {
      const field = form.current.elements.namedItem(name);
      if (
        (field instanceof HTMLInputElement ||
          field instanceof HTMLSelectElement) &&
        !field.reportValidity()
      ) {
        return;
      }
    }
    const generation = ++availabilityGeneration.current;
    setChecking(true);
    setAvailability(null);
    try {
      const result = await api<{ message: string }>(
        "availability",
        bookingInput(form.current),
      );
      if (generation === availabilityGeneration.current)
        setAvailability({ success: true, message: result.message });
    } catch (error) {
      if (generation === availabilityGeneration.current)
        setAvailability({ success: false, message: errorText(error) });
    } finally {
      if (generation === availabilityGeneration.current) setChecking(false);
    }
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError("");
    const element = event.currentTarget,
      data = Object.fromEntries(new FormData(element));
    try {
      let message = "Los cambios se han guardado.";
      if (isBooking) {
        const result = await api<{ id: number }>(
          "bookings",
          bookingInput(element),
        );
        message =
          "Reserva #" +
          result.id +
          " confirmada. Encontrarás el aviso en tu bandeja.";
      } else if (operation === "incident") {
        await api("incidents", {
          instrumentId: Number(data.instrumentId),
          description: data.description,
        });
        message =
          "Incidencia registrada. El instrumento queda bloqueado para nuevas reservas.";
      } else if (operation === "resolve") {
        await api("incidents/" + id + "/resolve", data);
        message = "La resolución se ha registrado correctamente.";
      } else if (operation === "user") {
        await api("users", data);
        message = "La cuenta externa ya está creada.";
      } else if (operation === "contract") {
        await api("users/" + id + "/contract", {
          ...data,
          active: data.active === "on",
        });
        message =
          "Contrato actualizado. Se han cerrado las sesiones de esa cuenta.";
      } else if (operation === "cancel") {
        const result = await api<{ billable: boolean; suspendedUntil: number | null }>(
          "bookings/" + id + "/cancel",
          {},
        );
        message = result.billable
          ? "Reserva cancelada y registrada como facturable. Su titular queda suspendido durante 24 horas."
          : "Reserva cancelada sin cargo por antelación.";
      } else if (operation === "start" || operation === "finish") {
        await api("bookings/" + id + "/" + operation, {});
        message =
          operation === "start"
            ? "Inicio de uso registrado."
            : "Sesión finalizada. El uso real aparecerá en el informe mensual.";
      } else throw new Error("Operación no disponible.");
      await onSaved(message);
    } catch (error) {
      setError(errorText(error));
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };
  const labels: Record<string, [string, string, string]> = {
    book: [
      "Un espacio para tu experimento",
      "Selecciona instrumento y horario; nosotros comprobamos los recursos.",
      "Confirmar reserva",
    ],
    maintenance: [
      "Programar un mantenimiento",
      "Las citas existentes se conservan. Elige una franja libre.",
      "Programar mantenimiento",
    ],
    incident: [
      "Comunicar una incidencia",
      "El instrumento quedará bloqueado y se avisará a las reservas afectadas.",
      "Registrar incidencia",
    ],
    resolve: [
      "Registrar una reparación",
      incident?.instrumentName ?? "",
      "Guardar resolución",
    ],
    user: [
      "Dar acceso a una cuenta externa",
      "La cuenta podrá acceder durante la vigencia de su contrato.",
      "Crear cuenta externa",
    ],
    contract: [
      "Actualizar contrato",
      (user?.name ?? "") + " · " + (user?.company ?? ""),
      "Guardar contrato",
    ],
    cancel: [
      "Cancelar esta reserva",
      booking?.instrumentName ?? "",
      "Confirmar cancelación",
    ],
    start: [
      "Registrar inicio del uso",
      booking?.instrumentName ?? "",
      "Registrar inicio",
    ],
    finish: [
      "Finalizar la sesión",
      booking?.instrumentName ?? "",
      "Finalizar uso",
    ],
  };
  const [title, subtitle, submitLabel] = labels[operation];
  const billable =
    operation === "cancel" &&
    booking?.kind === "experimento" &&
    booking.startsAt - s.now < 86_400_000;
  return (
    <dialog
      id="modal"
      ref={modal}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget || busy) return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        )
          onClose();
      }}
    >
      <div className="dialog-heading">
        <div>
          <span className="eyebrow">SG-CICT · Tu espacio</span>
          <h2 id="dialog-title">{title}</h2>
          <p>{subtitle}</p>
        </div>
        <button
          className="icon-button"
          type="button"
          data-action="close-dialog"
          onClick={onClose}
          disabled={busy}
          aria-label="Cerrar diálogo"
        >
          <Icon name="close" />
        </button>
      </div>
      <form
        id="operation-form"
        ref={form}
        data-operation={isBooking ? "booking" : operation}
        onSubmit={submit}
        onInput={clearAvailability}
        onChange={clearAvailability}
        aria-busy={busy}
      >
        {isBooking && (
          <>
            <BookingFields id={id} maintenance={operation === "maintenance"} />
            <Button
              kind="secondary"
              className="full"
              glyph="search"
              data-action="availability"
              onClick={() => void checkAvailability()}
              disabled={checking || busy}
            >
              {checking ? "Comprobando recursos…" : "Comprobar disponibilidad"}
            </Button>
            <div
              id="availability-result"
              className={
                availability
                  ? "availability " +
                    (availability.success ? "success" : "failure")
                  : ""
              }
              role="status"
            >
              {availability?.message}
            </div>
          </>
        )}
        {operation === "incident" && (
          <>
            <label htmlFor="incident-instrument">Instrumento afectado</label>
            <select id="incident-instrument" name="instrumentId" required>
              {s.instruments.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
            <label htmlFor="description">¿Qué ha ocurrido?</label>
            <textarea
              id="description"
              name="description"
              minLength={10}
              maxLength={1500}
              rows={5}
              placeholder="Describe el fallo y lo que observaste…"
              required
            />
            <Hint>
              Los avisos de esta demostración se guardan en la bandeja de
              notificaciones.
            </Hint>
          </>
        )}
        {operation === "resolve" && (
          <>
            <div className="dialog-context">{incident?.description}</div>
            <label htmlFor="resolution">Trabajo realizado</label>
            <textarea
              id="resolution"
              name="resolution"
              minLength={10}
              maxLength={1500}
              rows={5}
              placeholder="Indica cómo se ha solucionado la avería…"
              required
            />
            <Hint glyph="check">
              El equipo vuelve a estar disponible cuando se han resuelto todas
              sus incidencias abiertas.
            </Hint>
          </>
        )}
        {operation === "user" && (
          <>
            <label htmlFor="user-name">Nombre y apellidos</label>
            <input
              id="user-name"
              name="name"
              minLength={3}
              maxLength={100}
              required
              autoComplete="off"
            />
            <label htmlFor="user-email">Correo electrónico</label>
            <input
              id="user-email"
              name="email"
              type="email"
              placeholder="persona@emailex.es"
              maxLength={150}
              required
              autoComplete="off"
            />
            <label htmlFor="company">Empresa o entidad</label>
            <input
              id="company"
              name="company"
              minLength={2}
              maxLength={100}
              required
            />
            <label htmlFor="user-password">Contraseña inicial</label>
            <input
              id="user-password"
              name="password"
              type="password"
              minLength={10}
              maxLength={128}
              required
              autoComplete="new-password"
            />
            <ContractDates
              start={dateKey(s.now)}
              end={dateKey(s.now + 365 * 86_400_000)}
            />
            <Hint>
              La contraseña necesita al menos 10 caracteres. Las credenciales se
              facilitan manualmente en este prototipo.
            </Hint>
          </>
        )}
        {operation === "contract" && user && (
          <>
            <ContractDates
              start={dateKey(user.contractStart)}
              end={dateKey(user.contractEnd)}
            />
            <label className="checkbox-label" htmlFor="account-active">
              <input
                id="account-active"
                name="active"
                type="checkbox"
                defaultChecked={!!user.active}
              />
              Cuenta habilitada
            </label>
            <Hint>
              Se cerrarán las sesiones abiertas de esta cuenta para aplicar el
              cambio.
            </Hint>
          </>
        )}
        {["cancel", "start", "finish"].includes(operation) && booking && (
          <>
            <div className="dialog-context">
              <strong>{date(booking.startsAt, { year: "numeric" })}</strong>
              <p>
                {time(booking.startsAt)} — {time(booking.endsAt)} ·{" "}
                {booking.code}
              </p>
            </div>
            <p className="dialog-explanation">
              {operation === "cancel"
                ? billable
                  ? "Faltan menos de 24 horas. La cancelación quedará registrada como facturable por " +
                    hours((booking.endsAt - booking.startsAt) / 3_600_000) +
                    ". La cuenta del titular quedará suspendida durante 24 horas desde la cancelación. La franja se liberará para otros usuarios."
                  : "La franja se liberará. Esta cancelación no se registrará como facturable."
                : "Se guardará la fecha y hora actuales del servidor como " +
                  (operation === "start" ? "inicio" : "fin") +
                  " del uso real."}
            </p>
          </>
        )}
        <p className="form-error" id="dialog-error" role="alert">
          {error}
        </p>
        <div className="dialog-actions">
          <Button
            kind="secondary"
            data-action="close-dialog"
            onClick={onClose}
            disabled={busy}
          >
            Volver
          </Button>
          <Button
            type="submit"
            disabled={busy}
            kind={operation === "cancel" ? "danger" : "primary"}
          >
            {busy ? "Guardando…" : submitLabel}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
