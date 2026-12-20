import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Ticket } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { brandingQueryOptions, goalsQueryOptions, goalProgress, type GoalWithSteps, useAreas } from '@/lib/queries';
import { useCustomization } from '@/lib/customize';
import foil from '@/assets/ticket-foil.jpg';
import laptop from '@/assets/login-computer.png';
function loadImage(src: string): Promise<HTMLImageElement> { return new Promise((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = reject; image.src = src; }); }
export function VictoryButton({ goal }: { goal: GoalWithSteps }) {
 return goalProgress(goal) === 100 ? <Button variant="secondary" className="h-auto min-h-9 whitespace-normal" onClick={() => window.dispatchEvent(new CustomEvent('girls-hub:victory', { detail: goal.id }))}><Ticket className="size-4 shrink-0" />Gerar card de vitória</Button> : null;
}
/** Divide a frase em duas linhas de tamanho parecido. */
export function splitTwo(text: string): [string, string] {
 const words = text.trim().split(/\s+/).filter(Boolean);
 if (words.length < 2) return [text.trim(), ''];
 let best = 1, diff = Infinity;
 for (let i = 1; i < words.length; i++) { const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length); if (d < diff) { diff = d; best = i; } }
 return [words.slice(0, best).join(' '), words.slice(best).join(' ')];
}
/** Textos do ingresso: o nome do app no topo e a frase do topo (ou "Minha vitória") no destaque. */
export function useTicketWords() {
 const { data: brand } = useQuery(brandingQueryOptions());
 const custom = useCustomization();
 const app = (brand?.name || 'Life Hub').toUpperCase();
 const phrase = (custom.texts['header.tagline'] || 'Minha vitória').toUpperCase();
 return { club: `${app} CLUB TICKET`, lines: splitTwo(phrase), app: brand?.name || 'Life Hub' };
}
export function VictoryTicket() {
 const ticket = useTicketWords();
 const [line1, line2] = ticket.lines;
 const { data: goals = [] } = useQuery(goalsQueryOptions()); const areas = useAreas();
 const [id, setId] = useState<string | null>(null); const [ready, setReady] = useState(false);
 const canvasRef = useRef<HTMLCanvasElement>(null);
 const goal = goals.find(g => g.id === id); const area = areas.find(a => a.id === goal?.area);
 useEffect(() => { const listener = (e: Event) => { setReady(false); setId((e as CustomEvent<string>).detail); }; window.addEventListener('girls-hub:victory', listener); return () => window.removeEventListener('girls-hub:victory', listener); }, []);
 useEffect(() => {
  if (!goal || !id) return;
  let cancelled = false;
  async function draw() {
   if (!goal) return;
   try {
    const [texture, computer] = await Promise.all([loadImage(foil), loadImage(laptop)]);
    if (cancelled) return;
    const canvas = canvasRef.current; const ctx = canvas?.getContext('2d'); if (!canvas || !ctx) return;
    canvas.width = 1080; canvas.height = 1920;
    const css = getComputedStyle(document.documentElement); const color = (name: string) => css.getPropertyValue(name).trim();
    const ink = color('--ticket-ink'); const gold = color('--ticket-gold');
    ctx.clearRect(0,0,1080,1920); ctx.save();
    ctx.beginPath(); ctx.moveTo(40,30); for(let x=40;x<1040;x+=40){ ctx.lineTo(x+20,12);ctx.lineTo(x+40,30); } ctx.lineTo(1040,1890); for(let x=1040;x>40;x-=40){ctx.lineTo(x-20,1908);ctx.lineTo(x-40,1890);}ctx.closePath();ctx.clip();
    ctx.drawImage(texture,0,0,1080,1920);
    ctx.fillStyle = color('--ticket-wash'); ctx.fillRect(0,0,1080,1920);
    ctx.strokeStyle=ink;ctx.lineWidth=3;ctx.strokeRect(66,66,948,1788);
    ctx.fillStyle=ink;ctx.textAlign='center';
    function text(value:string,y:number,size:number,display=false,maxWidth=850) { if(!ctx)return; ctx.font=`${size}px system-ui, sans-serif`; while(ctx.measureText(value).width>maxWidth && size>18){size-=2;ctx.font=`${size}px system-ui, sans-serif`;}ctx.fillText(value,540,y); }
    text(`✦ ${ticket.club.split('').join(' ').replace(/ {3}/g, '  ')} ✦`,145,28);
    ctx.fillRect(100,194,880,3);
    const star=(x:number,y:number,scale:number,heart=false)=>{ctx.fillStyle=gold;const rows=heart?['0110110','1111111','1111111','0111110','0011100','0001000']:['0001000','0001000','1111111','0111110','0011100','0110110','1100011'];rows.forEach((row,j)=>[...row].forEach((bit,i)=>{if(bit==='1')ctx.fillRect(x+i*scale,y+j*scale,scale,scale);}));};
    star(156,252,9);star(824,252,9);ctx.fillStyle=ink;
    if (line2) { text(line1,438,68,true);text(line2,555,80,true); } else text(line1,500,80,true);
    text('UMA VITÓRIA TODA SUA',661,29);
    ctx.setLineDash([12,12]);ctx.beginPath();ctx.moveTo(100,724);ctx.lineTo(980,724);ctx.stroke();ctx.setLineDash([]);
    const words=goal.title.split(/\s+/);let size=64;let lines:string[]=[];
    do {lines=[];ctx.font=`${size}px system-ui, sans-serif`;let line='';for(const word of words){const next=line?`${line} ${word}`:word;if(ctx.measureText(next).width>800 && line){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);if(lines.length>4)size-=4;else break;} while(size>24);
    if (lines.length > 4) { lines = lines.slice(0,4); let last = lines[3] ?? ''; while (ctx.measureText(`${last}…`).width > 800 && last.length) last = last.slice(0,-1); lines[3] = `${last}…`; }
    lines.forEach((line,i)=>text(line,886+i*(size*1.6),size,true,800));
    const areaY=Math.max(1190, 906+lines.length*size*1.6);
    ctx.fillStyle=color(`--${area?.token ?? 'carreira'}`);ctx.fillRect(170,areaY-47,740,80);ctx.fillStyle=ink;text(area?.label ?? 'Minha conquista',areaY+6,32);
    const completed = goal.completed_at || goal.steps.map(s=>s.done_at).filter(Boolean).sort().at(-1) || goal.updated_at;
    text(new Date(completed).toLocaleDateString('pt-BR'),areaY+102,38);
    star(298,areaY+152,5,true);ctx.fillStyle=ink;text('100% CONCLUÍDA',areaY+187,34);
    ctx.setLineDash([16,12]);ctx.beginPath();ctx.moveTo(66,1590);ctx.lineTo(1014,1590);ctx.stroke();ctx.setLineDash([]);
    ctx.globalCompositeOperation='destination-out';ctx.beginPath();ctx.arc(40,1590,38,0,Math.PI*2);ctx.arc(1040,1590,38,0,Math.PI*2);ctx.fill();ctx.globalCompositeOperation='source-over';
    ctx.fillStyle=ink;let x=125;for(let i=0;i<55;i++){const width=((goal.id.charCodeAt(i%goal.id.length)%3)+1)*3;ctx.fillRect(x,1660,width,76);x+=width+4;}
    ctx.font='24px system-ui, sans-serif';ctx.textAlign='left';ctx.fillText(`LH-${goal.id.slice(0,8).toUpperCase()}`,125,1778);
    ctx.drawImage(computer,754,1630,140,140);ctx.textAlign='center';ctx.font='27px system-ui, sans-serif';ctx.fillText(ticket.app,818,1814);
    ctx.restore();setReady(true);
   } catch { toast.error('Não foi possível preparar o ingresso. Tente novamente.'); }
  }
  void draw(); return ()=>{cancelled=true;};
 }, [goal, area?.label, area?.token, id, ticket.club, line1, line2, ticket.app]);
 function download(){const canvas=canvasRef.current;if(!canvas||!ready)return;canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`girls-hub-vitoria-${goal?.id.slice(0,8)}.png`;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);},'image/png');}
 return <Dialog open={Boolean(id)} onOpenChange={open=>{if(!open)setId(null);}}><DialogContent className="max-h-[94svh] max-w-sm overflow-y-auto p-5"><DialogTitle className="text-center">Seu ingresso de vitória</DialogTitle><DialogDescription className="sr-only">Ingresso holográfico da sua conquista</DialogDescription><canvas ref={canvasRef} width={1080} height={1920} aria-label={goal ? `Ingresso de vitória: ${goal.title}` : 'Ingresso de vitória'} className="mx-auto aspect-[9/16] w-full max-w-[270px]" /><Button onClick={download} disabled={!ready}><Download className="size-4" />{ready?'Baixar Imagem (PNG)':'Preparando…'}</Button></DialogContent></Dialog>;
}
