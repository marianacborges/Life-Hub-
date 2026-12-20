import { createFileRoute, Link } from '@tanstack/react-router';
import { useSuspenseQuery } from '@tanstack/react-query';
import { Trophy, Ticket } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { goalsQueryOptions, settingsQueryOptions, useAreas } from '@/lib/queries';
import { completedGoals, victoryDate } from '@/lib/victories';
import { formatDateBR } from '@/lib/dates';
import { areaColor } from '@/lib/areas';
import foil from '@/assets/ticket-foil.jpg';
import laptop from '@/assets/login-computer.png';
import { PageHeader } from "@/components/page-header";
import { useTicketWords } from "@/components/victory-ticket";
import { ChristmasTitleSticker } from "@/components/christmas/christmas";

export const Route = createFileRoute('/_app/vitorias')({
 head: () => ({ meta: [
  { title:'Vitórias — Life Hub' },
  { name:'description', content:'Suas metas conquistadas, datas, áreas e ingressos holográficos de vitória.' },
  { property:'og:title', content:'Vitórias — Life Hub' },
  { property:'og:description', content:'Celebre suas conquistas e baixe seus ingressos holográficos no Life Hub.' },
  { property:'og:type', content:'website' },
  { name:'twitter:card', content:'summary_large_image' },
 ] }),
 loader: ({context}) => Promise.all([context.queryClient.ensureQueryData(goalsQueryOptions()),context.queryClient.ensureQueryData(settingsQueryOptions())]),
 component: VictoriesPage,
});

function VictoriesPage() {
 const {data:goals} = useSuspenseQuery(goalsQueryOptions());
 const areas = useAreas();
 const victories = completedGoals(goals);
 const words = useTicketWords();
 return <div className="mx-auto max-w-5xl py-8">
  <PageHeader tab="/vitorias" title={<>Vitórias <ChristmasTitleSticker page="vitorias" /></>} subtitle={victories.length===0 ? 'Cada meta concluída vira um ingresso aqui.' : `${victories.length} ${victories.length===1?'conquista':'conquistas'} · toque num ingresso para baixar`} />
  {victories.length===0 ? <div className="py-16 text-center"><Trophy className="mx-auto size-12 text-gold" /><h2 className="mt-5 text-xl">Suas próximas vitórias</h2><Button asChild variant="outline" className="mt-6"><Link to="/metas">Minhas metas</Link></Button></div> : <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
   {victories.map(goal=><article key={goal.id} className="min-w-0">
    <div className="victory-gallery-ticket relative flex aspect-[9/13] flex-col items-center overflow-hidden px-6 py-8 text-center">
     <img src={foil} alt="" aria-hidden className="absolute inset-0 size-full object-cover" />
     <div className="relative flex h-full w-full flex-col items-center">
      <span className="text-xs">✦ {words.club} ✦</span>
      <h2 className="font-display mt-7 text-xl">{words.lines[0]}{words.lines[1] && <><br />{words.lines[1]}</>}</h2>
      <div className="my-5 w-full border-t border-dashed border-current" />
      <h3 className="font-display line-clamp-4 text-xl">{goal.title}</h3>
      <div className="mt-auto w-full pt-5"><span className={`mx-auto inline-flex items-center gap-2 text-sm`}><span className={`size-2 rounded-full ${areaColor(areas,goal.area)}`} />{areas.find(a=>a.id===goal.area)?.label ?? 'Minha conquista'}</span><p className="mt-2 text-sm">{formatDateBR(victoryDate(goal).slice(0,10))}</p></div>
      <div className="mt-5 flex items-center gap-3 border-t border-dashed border-current pt-4"><img src={laptop} alt="" className="size-10 object-contain" /><span className="font-display text-sm">100% CONCLUÍDA</span></div>
     </div>
    </div>
    <Button variant="outline" className="mt-3 h-auto min-h-10 w-full whitespace-normal" onClick={()=>window.dispatchEvent(new CustomEvent('girls-hub:victory',{detail:goal.id}))}><Ticket className="size-4 shrink-0" />Ver ingresso e baixar PNG</Button>
   </article>)}
  </div>}
 </div>;
}