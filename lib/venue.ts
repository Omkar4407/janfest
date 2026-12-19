import { VENUE_LAYOUT, type Unit } from "./venue-layout";

export type SeatState = "booked" | "reserved";

// Same rule as venue_seat_key() in the database: row + seat, no spaces, upper case. ("Sofa 18", "1") -> SOFA18-1
export const seatKey = (row: string, seat: string) => `${row.replace(/\s+/g, "").toUpperCase()}-${seat.replace(/\s+/g, "").toUpperCase()}`;

export const UNITS = VENUE_LAYOUT.units;
export const UNIT_BY_KEY: Record<string, Unit> = Object.fromEntries(UNITS.map((u) => [u[0], u]));
export const VALID_KEYS = new Set(UNITS.map((u) => u[0]));

// The three seats of each sofa, in order.
export const SOFAS: Record<string, Unit[]> = {};
for (const u of UNITS) if (u[1].startsWith("SOFA")) (SOFAS[u[1]] ??= []).push(u);

export const ZONE_COLOUR: Record<string, string> = { sofa: "#D53F2C", green: "#00AB5C", purple: "#9414BB", cyan: "#00FFFE", blue: "#384BC6", red: "#D7000F" };

export const seatName = (u: Unit) => (u[1].startsWith("SOFA") ? `Sofa ${u[1].slice(4)}, seat ${u[2]}` : `Row ${u[1]}, seat ${u[2]}`);
