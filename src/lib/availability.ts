export interface BusyInterval {
  startMinutes: number; // minutos desde 00:00
  endMinutes: number;
}

export interface AvailabilityInput {
  isOpen: boolean;
  openTime: string; // "HH:MM"
  closeTime: string; // "HH:MM"
  breakStart?: string | null;
  breakEnd?: string | null;
  durationMinutes: number;
  stepMinutes?: number;
  busyIntervals: BusyInterval[];
  minStartMinutes?: number; // usado quando a data e hoje (ex: agora + 15min)
}

export interface TimeSlot {
  time: string; // "HH:MM"
  startMinutes: number;
  endMinutes: number;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function formatMinutesToTime(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function intervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * Calcula horarios livres para agendamento respeitando expediente, almoco,
 * bloqueios e agendamentos existentes.
 */
export function computeAvailableSlots(input: AvailabilityInput): TimeSlot[] {
  if (!input.isOpen || input.durationMinutes <= 0) {
    return [];
  }

  const openMin = parseTimeToMinutes(input.openTime);
  const closeMin = parseTimeToMinutes(input.closeTime);
  const step = input.stepMinutes ?? 30;
  const minStart = input.minStartMinutes ?? 0;

  const blocked: BusyInterval[] = [...input.busyIntervals];
  if (input.breakStart && input.breakEnd) {
    blocked.push({
      startMinutes: parseTimeToMinutes(input.breakStart),
      endMinutes: parseTimeToMinutes(input.breakEnd),
    });
  }

  const slots: TimeSlot[] = [];

  for (
    let start = openMin;
    start + input.durationMinutes <= closeMin;
    start += step
  ) {
    if (start < minStart) continue;
    const end = start + input.durationMinutes;

    const hasConflict = blocked.some((b) =>
      intervalsOverlap(start, end, b.startMinutes, b.endMinutes)
    );

    if (!hasConflict) {
      slots.push({
        time: formatMinutesToTime(start),
        startMinutes: start,
        endMinutes: end,
      });
    }
  }

  return slots;
}
