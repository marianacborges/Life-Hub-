import { useId, useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import { calendarURL } from '@/lib/calendar';
import { todayISO } from '@/lib/dates';
export function CalendarButton({ title, details, date, daily = false }: { title: string; details: string; date?: string | null; daily?: boolean }) {
 const id = useId(); const [day, setDay] = useState(date || todayISO()); const [timed, setTimed] = useState(false); const [time, setTime] = useState('09:00');
 let href: string | undefined;
 try { if (day && (!timed || time)) href = calendarURL({ title, details, date: day, ...(timed ? { time } : {}), daily }); } catch { /* Invalid input keeps the action disabled. */ }
 return <Popover onOpenChange={open=>{if(open)setDay(date || todayISO());}}><PopoverTrigger asChild><Button variant="outline" className="h-auto min-h-9 whitespace-normal text-left"><CalendarPlus className="size-4 shrink-0" />Adicionar ao Google Agenda</Button></PopoverTrigger>
 <PopoverContent className="w-72 max-w-[calc(100vw-2rem)] space-y-4"><div className="space-y-2"><Label htmlFor={id}>Data</Label><Input id={id} type="date" value={day} required onChange={e=>setDay(e.target.value)} /></div>
 <div className="flex items-center gap-2"><Checkbox id={`${id}-all-day`} checked={!timed} onCheckedChange={checked=>setTimed(checked!==true)} /><Label htmlFor={`${id}-all-day`}>Dia inteiro</Label></div>
 {timed && <div className="space-y-2"><Label htmlFor={`${id}-time`}>Horário</Label><Input id={`${id}-time`} type="time" value={time} onChange={e=>setTime(e.target.value)} required /></div>}
 {daily && <p className="text-sm text-muted-foreground">Repete todos os dias</p>}
 <p className="text-xs text-muted-foreground">Os avisos seguem as preferências da sua agenda.</p>
 {href ? <Button asChild><a href={href} target="_blank" rel="noopener noreferrer"><CalendarPlus className="size-4" />Abrir Google Agenda</a></Button> : <Button disabled><CalendarPlus className="size-4" />Abrir Google Agenda</Button>}
 </PopoverContent></Popover>;
}
