import { isWorkingDate } from "../src/time.ts";
export { isWorkingDate };

/** Formatos compartidos por los componentes React. */
export const date = (
  timestamp: number,
  options: Intl.DateTimeFormatOptions = {},
) =>
  new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    day: "numeric",
    month: "short",
    ...options,
  }).format(timestamp);
export const time = (timestamp: number) =>
  date(timestamp, {
    day: undefined,
    month: undefined,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
export const dateKey = (timestamp: number) =>
  new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(timestamp);
/** Día de Madrid desplazado por calendario, representado al mediodía UTC. */
export const calendarDay = (timestamp: number, offset = 0) => {
  const day = new Date(dateKey(timestamp) + "T12:00:00Z");
  day.setUTCDate(day.getUTCDate() + offset);
  return day.getTime();
};
/** Siguiente día de lunes a viernes, incluso al cambiar la hora o el año. */
export const nextWorkingDay = (timestamp: number) => {
  let day = calendarDay(timestamp, 1);
  while (!isWorkingDate(dateKey(day))) day = calendarDay(day, 1);
  return day;
};
export const hours = (value: number) =>
  new Intl.NumberFormat("es-ES", { maximumFractionDigits: 2 }).format(value) +
  " h";
export const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
export const roleName: Record<string, string> = {
  admin: "Administración",
  uco: "Investigador UCO",
  externo: "Investigador externo",
  tecnico: "Personal técnico",
  contable: "Contabilidad",
  consulta: "Personal de consulta",
};
export const statusName: Record<string, string> = {
  confirmada: "Confirmada",
  cancelada: "Cancelada",
  desplazada: "Desplazada",
  en_uso: "En uso",
  finalizada: "Finalizada",
  disponible: "Disponible",
  averiado: "Averiado",
  mantenimiento: "Mantenimiento",
};
