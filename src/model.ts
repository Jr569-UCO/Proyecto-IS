/** Contratos compartidos. Los import type desaparecen al servir el navegador. */
export type Role = 'admin' | 'uco' | 'externo' | 'tecnico' | 'contable' | 'consulta';
export type BookingStatus = 'confirmada' | 'cancelada' | 'desplazada' | 'en_uso' | 'finalizada';
export interface User {
  id: number; name: string; email: string; role: Role;
  company: string; contractStart: number; contractEnd: number; active: number;
  suspendedUntil: number; statusAlertsEnabled: number;
}
export interface Instrument {
  id: number; name: string; code: string; category: string; room: string;
  description: string; state: 'disponible' | 'averiado'; needsTechnician: number;
  accent: string; icon: string;
}
export interface Booking {
  id: number; userId: number; instrumentId: number; technicianId: number | null;
  startsAt: number; endsAt: number; status: BookingStatus; kind: 'experimento' | 'mantenimiento';
  purpose: string; actualStart: number | null; actualEnd: number | null;
  cancelledAt: number | null; billableCancellation: number; createdAt: number;
}
export interface BookingView extends Omit<Booking, 'userId' | 'technicianId' | 'purpose'> {
  instrumentName: string; room: string; code: string; own: boolean; assignedToMe: boolean;
  technicianName: string | null; displaceableByUco: boolean;
}
export interface Incident {
  id: number; instrumentId: number; userId: number; description: string;
  createdAt: number; resolvedAt: number | null; resolution: string | null;
  instrumentName: string; code: string;
}
export interface Notification {
  id: number; userId: number; title: string; message: string; createdAt: number; readAt: number | null;
}
export interface ReportRow {
  userId: number; userName: string; company: string; instrumentId: number; instrumentName: string;
  usageHours: number; cancellationHours: number; totalHours: number;
}
export interface InstrumentRate {
  instrumentId: number; instrumentName: string; code: string; hourlyRateCents: number;
}
export interface ChargeRow extends ReportRow {
  hourlyRateCents: number; usageAmountCents: number; cancellationAmountCents: number; totalCents: number;
}
export interface AccountingDocument {
  id: number; number: string; kind: 'factura' | 'informe'; month: string; issuedAt: number;
  customer: { id: number; name: string; email: string; company: string } | null;
  lines: ChargeRow[]; totalCents: number;
}
export type DocumentSummary = Omit<AccountingDocument, 'lines'>;
export interface AccountingOverview {
  rates: InstrumentRate[]; lines: ChargeRow[]; documents: DocumentSummary[]; canIssue: boolean;
}
export interface Snapshot {
  user: User; instruments: Instrument[]; bookings: BookingView[];
  ownPurposes: Partial<Record<number, string>>;
  incidents: Incident[]; notifications: Notification[]; users: User[];
  activity: { id: number; description: string; createdAt: number }[];
  now: number; timezone: string;
}
export interface BookingInput {
  instrumentId: number; startsAt: string; endsAt: string; purpose: string;
  kind?: 'experimento' | 'mantenimiento';
}
export class DomainError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status = 400, code?: string) { super(message); this.status = status; this.code = code; }
}
