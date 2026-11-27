export interface CalendarEvent { title: string; details: string; date: string; time?: string; daily?: boolean }
function compact(date: Date) { return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z'); }
export function calendarURL(event: CalendarEvent): string {
 const [year, month, day] = event.date.split('-').map(Number);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(event.date) || !year || !month || !day) throw new Error('Escolha uma data válida.');
 const start = new Date(year, month - 1, day);
  if (start.getFullYear() !== year || start.getMonth() !== month - 1 || start.getDate() !== day) throw new Error('Escolha uma data válida.');
 let dates: string;
 if (event.time) {
   if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) throw new Error('Escolha um horário válido.');
  const [hour, minute] = event.time.split(':').map(Number);
  start.setHours(hour ?? 0, minute ?? 0, 0, 0);
  dates = `${compact(start)}/${compact(new Date(start.getTime() + 30 * 60000))}`;
 } else {
  const end = new Date(year, month - 1, day + 1);
  const plain = (d: Date) => `${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}`;
  dates = `${plain(start)}/${plain(end)}`;
 }
 const params = new URLSearchParams({ action: 'TEMPLATE', text: event.title, details: event.details, dates });
 if (event.daily) params.set('recur', 'RRULE:FREQ=DAILY');
 return `https://calendar.google.com/calendar/render?${params}`;
}
