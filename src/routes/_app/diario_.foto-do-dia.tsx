import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Camera, ChevronLeft, ChevronRight, ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { todayISO } from "@/lib/dates";
import { connectedUserId } from "@/lib/cloud-sync";
import {
  dayPhotosQueryOptions,
  flushPhotoQueue,
  monthWeeks,
  removeDayPhoto,
  saveDayCaption,
  saveDayPhoto,
  usePhotoUrl,
  type DayPhoto,
} from "@/lib/day-photos";
import iconCamera from "@/assets/tab-icons/camera.png";
import { PageHeader } from "@/components/page-header";
import washi from "@/assets/planner-stickers/washi-estrelas.png";
import borboleta from "@/assets/planner-stickers/borboleta.png";

export const Route = createFileRoute("/_app/diario_/foto-do-dia")({
  head: () => ({
    meta: [
      { title: "Foto do dia — Life Hub" },
      { name: "description", content: "Um calendário com uma foto para cada dia do mês." },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(dayPhotosQueryOptions()),
  component: FotoDoDia,
});

const WEEKDAYS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const monthName = (y: number, m: number) =>
  new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
const longDay = (day: string) =>
  new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(`${day}T12:00:00Z`));

function FotoDoDia() {
  const { data: photos } = useSuspenseQuery(dayPhotosQueryOptions());
  const today = todayISO();
  const [ym, setYm] = useState(() => ({ y: +today.slice(0, 4), m: +today.slice(5, 7) }));
  const [open, setOpen] = useState<string | null>(null);
  const byDay = new Map(photos.map((p) => [p.id, p]));
  const prefix = `${ym.y}-${String(ym.m).padStart(2, "0")}`;
  const count = photos.filter((p) => p.v && p.id.startsWith(prefix)).length;
  const isCurrent = prefix === today.slice(0, 7);

  useEffect(() => {
    void flushPhotoQueue();
    const retry = () => void flushPhotoQueue();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, []);

  const move = (delta: number) =>
    setYm(({ y, m }) => {
      const t = y * 12 + (m - 1) + delta;
      return { y: Math.floor(t / 12), m: (t % 12) + 1 };
    });

  return (
    <div className="mx-auto w-full max-w-4xl pt-8 pb-10">
      <Link
        to="/diario"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" /> Diário
      </Link>
      <PageHeader
        tab="/diario"
        icon={iconCamera}
        title="Foto do dia"
        className="mt-2"
        subtitle={`${count} ${count === 1 ? "foto" : "fotos"} em ${monthName(ym.y, ym.m)}`}
        action={
          <Button className="rounded-2xl" onClick={() => setOpen(today)}>
            <Camera className="size-4" aria-hidden />
            <span className="hidden sm:inline">Foto de hoje</span>
            <span className="sm:hidden">Hoje</span>
          </Button>
        }
      />

      <section aria-label={`Fotos de ${monthName(ym.y, ym.m)} de ${ym.y}`} className="photo-cal">
        <img src={washi} alt="" className="photo-cal-tape" />
        <img src={borboleta} alt="" className="photo-cal-sticker" />
        <header className="photo-cal-head">
          <span className="photo-cal-num">{ym.m}</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              className="photo-cal-nav"
              aria-label="Mês anterior"
              onClick={() => move(-1)}
            >
              <ChevronLeft className="size-5" />
            </button>
            <span className="photo-cal-month">
              {monthName(ym.y, ym.m)} <small>{ym.y}</small>
            </span>
            <button
              type="button"
              className="photo-cal-nav"
              aria-label="Próximo mês"
              disabled={isCurrent}
              onClick={() => move(1)}
            >
              <ChevronRight className="size-5" />
            </button>
          </div>
        </header>

        <div className="photo-cal-wds" aria-hidden>
          {WEEKDAYS.map((w) => (
            <span key={w}>{w}</span>
          ))}
        </div>
        <div className="photo-cal-grid">
          {monthWeeks(ym.y, ym.m)
            .flat()
            .map((day, i) =>
              day ? (
                <DayCell
                  key={day}
                  day={day}
                  photo={byDay.get(day)}
                  isToday={day === today}
                  future={day > today}
                  onOpen={() => setOpen(day)}
                />
              ) : (
                <span key={`v${i}`} className="photo-cal-cell is-empty" />
              ),
            )}
        </div>
      </section>

      <p className="mt-4 text-center text-sm text-muted-foreground">
        Toque em um dia para tirar ou escolher a foto.
        {!connectedUserId() &&
          " Sem conta conectada, as fotos ficam só neste aparelho (entre em Configurações para levá-las aos outros)."}
      </p>

      <DayDialog
        day={open}
        photo={open ? byDay.get(open) : undefined}
        onClose={() => setOpen(null)}
      />
    </div>
  );
}

function DayCell(props: {
  day: string;
  photo: DayPhoto | undefined;
  isToday: boolean;
  future: boolean;
  onOpen: () => void;
}) {
  const { day, photo, isToday, future, onOpen } = props;
  const url = usePhotoUrl(day, photo?.v ?? null);
  const n = +day.slice(8, 10);
  return (
    <button
      type="button"
      disabled={future}
      onClick={onOpen}
      aria-label={`${longDay(day)}${photo?.v ? ", com foto" : ""}${photo?.caption ? `, ${photo.caption}` : ""}`}
      className={`photo-cal-cell ${isToday ? "is-today" : ""} ${url ? "has-photo" : ""}`}
    >
      {url && <img src={url} alt="" className="photo-cal-img" />}
      {photo?.v && !url && <span className="photo-cal-loading" aria-hidden />}
      {!url && photo?.caption && <span className="photo-cal-caption">{photo.caption}</span>}
      <span className="photo-cal-day">{n}</span>
    </button>
  );
}

function DayDialog({
  day,
  photo,
  onClose,
}: {
  day: string | null;
  photo: DayPhoto | undefined;
  onClose: () => void;
}) {
  const url = usePhotoUrl(day ?? "", day ? (photo?.v ?? null) : null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);

  useEffect(() => setCaption(photo?.caption ?? ""), [day, photo?.caption]);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !day) return;
    setBusy(true);
    try {
      await saveDayPhoto(day, file);
      toast.success("Foto do dia salva.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar a foto.");
    } finally {
      setBusy(false);
    }
  }

  async function saveCaption() {
    if (!day || caption.trim() === (photo?.caption ?? "")) return;
    await saveDayCaption(day, caption);
  }

  return (
    <Dialog
      open={!!day}
      onOpenChange={(o) => {
        if (!o) {
          void saveCaption();
          onClose();
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="first-letter:uppercase">{day ? longDay(day) : ""}</DialogTitle>
          <DialogDescription>
            {photo?.v ? "Troque ou remova a foto deste dia." : "Tire ou escolha a foto deste dia."}
          </DialogDescription>
        </DialogHeader>

        <div className="photo-cal-preview">
          {url ? (
            <img src={url} alt={photo?.caption || "Foto do dia"} />
          ) : (
            <img src={iconCamera} alt="" className="size-20 object-contain opacity-80" />
          )}
        </div>

        <input
          ref={camera}
          type="file"
          accept="image/*"
          capture="environment"
          hidden
          onChange={(e) => void pick(e)}
        />
        <input ref={gallery} type="file" accept="image/*" hidden onChange={(e) => void pick(e)} />
        <div className="grid grid-cols-2 gap-2">
          <Button disabled={busy} onClick={() => camera.current?.click()} className="rounded-2xl">
            <Camera className="size-4" /> Tirar foto
          </Button>
          <Button
            disabled={busy}
            variant="outline"
            onClick={() => gallery.current?.click()}
            className="rounded-2xl"
          >
            <ImagePlus className="size-4" /> Escolher
          </Button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void saveCaption();
          }}
        >
          <label className="text-sm font-medium" htmlFor="foto-legenda">
            Legenda (opcional)
          </label>
          <Input
            id="foto-legenda"
            value={caption}
            maxLength={60}
            onChange={(e) => setCaption(e.target.value)}
            onBlur={() => void saveCaption()}
            placeholder="Ex.: mudança!!!"
            className="mt-1"
          />
        </form>

        {photo?.v && (
          <Button
            variant="ghost"
            disabled={busy}
            className="justify-self-start text-destructive hover:text-destructive"
            onClick={() => {
              if (day && window.confirm("Remover a foto deste dia?")) void removeDayPhoto(day);
            }}
          >
            <Trash2 className="size-4" /> Remover foto
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
