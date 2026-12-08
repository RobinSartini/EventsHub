type CsvAttendee = {
  createdAt: Date;
  scannedAt: Date | null;
  user: { name: string; email: string };
};

const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: string) {
  const safe = FORMULA_START.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function attendeesCsv(attendees: CsvAttendee[]) {
  const rows = [
    ["nom", "email", "inscrit_le", "scanne_le"],
    ...attendees.map(({ user, createdAt, scannedAt }) => [
      user.name,
      user.email,
      createdAt.toISOString(),
      scannedAt?.toISOString() ?? "",
    ]),
  ];
  return `﻿${rows.map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`;
}
