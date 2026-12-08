const eventDateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "Europe/Paris",
});

export const formatEventDate = (date: Date) => eventDateFormat.format(date);
