import { ChinesSettings } from "@/components/chines";
import { PauseSettings } from "@/components/pause-days";
import { createFileRoute, Link, useRouterState } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BellRing,
  CalendarRange,
  ChevronRight,
  PanelRightOpen,
  RotateCcw,
  Check,
  Cloud,
  Download,
  Dumbbell,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COOL_COLORS, type StoredArea } from "@/lib/areas";
import { brandingQueryOptions, settingsQueryOptions } from "@/lib/queries";
import { areaUsage, removeArea, saveArea, saveJourneyPeriod } from "@/lib/mutations";
import { appearanceQueryOptions, saveAppearance, THEME_LABELS, THEMES } from "@/lib/preferences";
import { queryClient } from "@/lib/query-client";
import { Switch } from "@/components/ui/switch";
import { exportBackup, importBackup, newId, readData, writeData } from "@/lib/store";
import { formatDateBR } from "@/lib/dates";
import { AREA_ICONS } from "@/lib/area-icons";
import { ALERT_OPTIONS, plannerSettingsQueryOptions, savePlannerSettings } from "@/lib/planner";
import { notificationsSupported } from "@/components/planner-alerts";
import { EditModeToggle } from "@/components/edit-mode";
import { PageHeader } from "@/components/page-header";
import {
  MINI_BLOCKS,
  MINI_URL,
  MINI_WIDTH,
  miniSettingsQueryOptions,
  moveMiniBlock,
  openMiniPainel,
  saveMiniSettings,
  type MiniSettings,
} from "@/lib/mini";
import { saveCustomization, useCustomization } from "@/lib/customize";
import { PixelTree } from "@/components/christmas/pixel-art";
import {
  saveWorkoutSettings,
  workoutSettingsQueryOptions,
  type WorkoutSettings,
} from "@/lib/workouts";
import { changePassword, signIn, signOut, signUp, syncNow, useSyncState } from "@/lib/cloud-sync";
import { disablePush, enablePush, pushEnabledHere, pushSupported, sendTestPush } from "@/lib/push";
import { canVibrate, restFinishedAlert, unlockAudio } from "@/lib/workout-alerts";

export const Route = createFileRoute("/_app/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — Life Hub" },
      {
        name: "description",
        content:
          "Escolha o início e o fim da sua jornada e personalize suas áreas com cores frias.",
      },
      { property: "og:title", content: "Configurações — Life Hub" },
      {
        property: "og:description",
        content: "Personalize sua jornada, áreas, aparência e conta no Life Hub.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(settingsQueryOptions()),
  component: SettingsPage,
});

const SECTIONS = [
  { id: "jornada", label: "Minha jornada", hint: "Início e fim do período" },
  { id: "areas", label: "Áreas", hint: "Nomes, cores e ícones" },
  { id: "aparencia", label: "Aparência", hint: "Tema, fontes, fundo, sons e personalização" },
  { id: "mini", label: "Mini Painel", hint: "O que aparece no widget do notebook" },
  { id: "perfil", label: "Perfil", hint: "Seu nome, nome do app e frase do topo" },
  { id: "planner", label: "Planner e avisos", hint: "Avisos e notificações no celular" },
  { id: "treinos", label: "Treinos", hint: "Descanso entre séries e avisos" },
  { id: "pausa", label: "Dias de pausa", hint: "Doente ou compromisso: a ofensiva fica guardada" },
  { id: "chines", label: "Estudo de mandarim", hint: "Ligar o app de estudo de mandarim" },
  {
    id: "sincronizacao",
    label: "Conta e sincronização",
    hint: "Entrar e levar seus dados aos outros aparelhos",
  },
  { id: "backup", label: "Backup", hint: "Baixar ou restaurar uma cópia" },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

function SettingsPage() {
  // A seção aberta vem do endereço (#treinos, #sincronizacao…), assim os links de outras telas continuam funcionando.
  const hash = useRouterState({ select: (r) => r.location.hash }).replace(/^#/, "");
  const current = SECTIONS.find((x) => x.id === hash);
  const shown: SectionId = current?.id ?? "jornada";

  return (
    <div className="mx-auto w-full max-w-5xl pt-8">
      <div className={current ? "hidden md:block" : ""}>
        <PageHeader
          tab="/configuracoes"
          title="Configurações"
          subtitle="Escolha uma seção para ajustar."
        />
      </div>
      <div className="md:mt-8 md:grid md:grid-cols-[15rem_minmax(0,1fr)] md:items-start md:gap-8">
        <nav
          aria-label="Seções das configurações"
          className={`mt-6 md:sticky md:top-20 md:mt-0 ${current ? "hidden md:block" : ""}`}
        >
          <ul className="grid gap-2 md:gap-1">
            {SECTIONS.map((x) => {
              const active = x.id === shown;
              return (
                <li key={x.id}>
                  <Link
                    to="/configuracoes"
                    hash={x.id}
                    aria-current={active ? "page" : undefined}
                    className={`panel flex items-center gap-3 rounded-2xl px-4 py-3.5 md:rounded-xl md:border-transparent md:bg-transparent md:px-3 md:py-2.5 md:shadow-none ${active ? "md:!bg-accent md:font-semibold" : "md:hover:bg-accent/50"}`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block">{x.label}</span>
                      <span className="block text-sm text-muted-foreground md:hidden">
                        {x.hint}
                      </span>
                    </span>
                    <ChevronRight className="size-4 text-muted-foreground md:hidden" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className={current ? "" : "hidden md:block"}>
          <Link
            to="/configuracoes"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground md:hidden"
          >
            <ArrowLeft className="size-4" /> Configurações
          </Link>
          <h2 className="font-display mt-2 text-2xl font-semibold md:hidden">{current?.label}</h2>
          <div className="[&>section:first-child]:mt-4 md:[&>section:first-child]:mt-0">
            {shown === "jornada" && <JourneySettings />}
            {shown === "areas" && <AreasSettings />}
            {shown === "aparencia" && (
              <>
                <AppearanceSettings />
                <section className="mt-5 rounded-lg border border-border bg-card/70 p-5 sm:p-6">
                  <h2 className="font-display text-xl">Personalizar telas</h2>
                  <p className="mt-2 text-sm text-muted-foreground">
                    Mude nomes e ícones das abas do menu, textos do painel, fontes, tamanho das
                    letras, arredondamento e fundo. Com o modo ligado, você pode navegar pelas telas
                    para editar; para sair, toque em Concluir ou no X do painel de edição.
                  </p>
                  <div className="mt-4">
                    <EditModeToggle />
                  </div>
                </section>
                <SpecialEditions />
              </>
            )}
            {shown === "mini" && <MiniPainelSettings />}
            {shown === "chines" && <ChinesSettings />}
            {shown === "pausa" && <PauseSettings />}
            {shown === "perfil" && <ProfileSettings />}
            {shown === "planner" && <PlannerSettingsSection />}
            {shown === "treinos" && <WorkoutSettingsSection />}
            {shown === "sincronizacao" && <SyncSettings />}
            {shown === "backup" && <BackupSettings />}
          </div>
        </div>
      </div>
    </div>
  );
}

function JourneySettings() {
  const { data } = useSuspenseQuery(settingsQueryOptions());
  const [start, setStart] = useState(data.period.start_date);
  const [end, setEnd] = useState(data.period.end_date);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function savePeriod(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await saveJourneyPeriod({ start_date: start, end_date: end });
      toast.success("Período atualizado. Seu progresso está guardado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível salvar o período.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-5 rounded-lg border border-border bg-card/70 p-5 sm:p-6">
      <h2 className="font-display flex items-center gap-2 text-xl font-medium">
        <CalendarRange className="size-5 text-link" /> Minha jornada
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        {formatDateBR(data.period.start_date)} — {formatDateBR(data.period.end_date)}
      </p>
      <form onSubmit={savePeriod} className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="journey-start">Dia de início</Label>
          <Input
            id="journey-start"
            type="date"
            required
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="journey-end">Dia de fim</Label>
          <Input
            id="journey-end"
            type="date"
            required
            min={start}
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {error}
          </p>
        )}
        <div className="sm:col-span-2">
          <Button disabled={busy} type="submit">
            <Save className="size-4" />
            {busy ? "Salvando…" : "Salvar período"}
          </Button>
        </div>
      </form>
    </section>
  );
}

/** Áreas como uma lista curta; cada uma só abre para editar quando você toca em Editar. */
function AreasSettings() {
  const { data } = useSuspenseQuery(settingsQueryOptions());
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className="mt-5 rounded-lg border border-border bg-card/70 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-medium">Minhas áreas</h2>
        <Button variant="outline" onClick={() => setOpen("new")} disabled={open === "new"}>
          <Plus className="size-4" /> Nova área
        </Button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Trocar o nome ou a cor de uma área mantém as metas e hábitos ligados a ela.
      </p>
      <ul className="mt-4 divide-y divide-border">
        {data.areas.map((area) => {
          const color = COOL_COLORS.find((c) => c.token === area.token)?.className ?? "";
          const icon = AREA_ICONS.find((i) => i.id === area.image);
          return (
            <li key={area.id} className="py-3">
              <div className="flex items-center gap-3">
                <span className={`size-3.5 shrink-0 rounded-full ${color}`} aria-hidden />
                {icon && <img src={icon.src} alt="" className="size-8 object-contain" />}
                <span className="min-w-0 flex-1 truncate">{area.label}</span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={open === area.id}
                  onClick={() => setOpen(open === area.id ? null : area.id)}
                >
                  {open === area.id ? "Fechar" : "Editar"}
                </Button>
              </div>
              {open === area.id && (
                <div className="mt-4">
                  <AreaEditor
                    key={`${area.id}:${area.label}:${area.token}:${area.image ?? ""}`}
                    area={area}
                    all={data.areas}
                    onDone={() => setOpen(null)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {open === "new" && (
        <div className="mt-4">
          <AreaEditor
            area={{ id: "", label: "", token: "ciano" }}
            isNew
            onDone={() => setOpen(null)}
          />
        </div>
      )}
    </section>
  );
}

function AreaEditor({
  area,
  all = [],
  isNew = false,
  onDone,
}: {
  area: StoredArea;
  all?: StoredArea[];
  isNew?: boolean;
  onDone?: () => void;
}) {
  const [label, setLabel] = useState(area.label);
  const [token, setToken] = useState(area.token);
  const [image, setImage] = useState<string | null>(area.image ?? null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<{ goals: number; habits: number } | null>(null);
  const others = all.filter((a) => a.id !== area.id);
  const [moveTo, setMoveTo] = useState(others[0]?.id ?? "");
  async function remove() {
    try {
      await removeArea(
        area.id,
        (others.some((o) => o.id === moveTo) ? moveTo : others[0]?.id) ?? null,
      );
      toast.success(`Área "${area.label}" removida.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível remover.");
    }
  }
  function askRemove() {
    const used = areaUsage(readData(), area.id);
    if (used.goals + used.habits === 0) {
      if (window.confirm(`Remover a área "${area.label}"? Você pode criar de novo quando quiser.`))
        void remove();
    } else setRemoving(used);
  }
  return (
    <form
      aria-label={isNew ? "Nova área" : `Editar ${area.label}`}
      className="min-w-0 space-y-4 border-b border-border pb-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await saveArea({ id: area.id || newId(), label, token, image });
          toast.success(isNew ? "Área adicionada." : "Área atualizada.");
          onDone?.();
        } catch (err) {
          toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="space-y-2">
        <Label htmlFor={`area-${area.id || "new"}`}>Nome da área</Label>
        <Input
          id={`area-${area.id || "new"}`}
          required
          maxLength={60}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Ex.: Espiritualidade"
        />
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Cor</legend>
        <div className="flex flex-wrap gap-2">
          {COOL_COLORS.map((color) => (
            <Button
              key={color.token}
              type="button"
              variant="ghost"
              size="icon"
              aria-label={color.label}
              title={color.label}
              aria-pressed={token === color.token}
              onClick={() => setToken(color.token)}
              className="size-9 rounded-full p-1"
            >
              <span
                className={`flex size-7 items-center justify-center rounded-full ${color.className} ${token === color.token ? "ring-2 ring-ring ring-offset-2 ring-offset-background" : ""}`}
              >
                {token === color.token && <Check className="size-4 text-background" />}
              </span>
            </Button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Ícone</legend>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="button"
            variant="ghost"
            aria-label="Sem ícone (só a cor)"
            title="Sem ícone (só a cor)"
            aria-pressed={image === null}
            onClick={() => setImage(null)}
            className={`size-11 rounded-xl p-1 ${image === null ? "ring-2 ring-ring" : ""}`}
          >
            <span
              className={`size-3 rounded-full ${COOL_COLORS.find((c) => c.token === token)?.className ?? ""}`}
            />
          </Button>
          {AREA_ICONS.map((ic) => (
            <Button
              key={ic.id}
              type="button"
              variant="ghost"
              aria-label={ic.label}
              title={ic.label}
              aria-pressed={image === ic.id}
              onClick={() => setImage(ic.id)}
              className={`size-11 rounded-xl p-1 ${image === ic.id ? "ring-2 ring-ring bg-accent" : ""}`}
            >
              <img src={ic.src} alt="" className="size-8 object-contain" />
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" type="submit" disabled={busy || !label.trim()}>
          <Save className="size-4" />
          {busy ? "Salvando…" : isNew ? "Adicionar área" : "Salvar área"}
        </Button>
        {isNew && (
          <Button variant="ghost" type="button" onClick={onDone}>
            Cancelar
          </Button>
        )}
        {!isNew && others.length > 0 && !removing && (
          <Button type="button" variant="ghost" onClick={askRemove}>
            <Trash2 className="size-4" /> Remover área
          </Button>
        )}
      </div>
      {removing && (
        <div
          role="alertdialog"
          aria-label={`Remover ${area.label}`}
          className="space-y-3 rounded-xl border border-destructive/40 p-4"
        >
          <p className="text-sm">
            "{area.label}" tem {removing.goals} {removing.goals === 1 ? "meta" : "metas"} e{" "}
            {removing.habits} {removing.habits === 1 ? "hábito" : "hábitos"}. Nada é apagado:
            escolha para qual área eles vão.
          </p>
          <select
            value={moveTo}
            onChange={(e) => setMoveTo(e.target.value)}
            aria-label="Mover para a área"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
          >
            {others.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="destructive" onClick={() => void remove()}>
              <Trash2 className="size-4" /> Mover e remover
            </Button>
            <Button type="button" variant="ghost" onClick={() => setRemoving(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </form>
  );
}
function AppearanceSettings() {
  const { data } = useQuery(appearanceQueryOptions());
  if (!data) return null;
  const names = THEME_LABELS;
  return (
    <section className="mt-5 rounded-lg border border-border bg-card/70 p-5 sm:p-6">
      <h2 className="font-display text-xl">Aparência & sons</h2>
      <fieldset className="mt-5">
        <legend className="mb-3 text-sm">Tema</legend>
        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((theme) => (
            <Button
              key={theme}
              variant={data.theme === theme ? "secondary" : "outline"}
              aria-pressed={data.theme === theme}
              onClick={() => void saveAppearance({ theme })}
              className="h-auto min-h-12 justify-start whitespace-normal text-left"
            >
              <span data-theme={theme} className="theme-swatch size-5 shrink-0 rounded-full" />
              {names[theme]}
            </Button>
          ))}
        </div>
      </fieldset>
      <div className="mt-5 space-y-2">
        <Label htmlFor="background-style">Fundo</Label>
        <select
          id="background-style"
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          value={data.background}
          onChange={(e) =>
            void saveAppearance({ background: e.target.value as typeof data.background })
          }
        >
          <option value="estrelado">Céu estrelado</option>
          <option value="damasco">Damasco retrô</option>
          <option value="liso">Liso</option>
        </select>
      </div>
      <div className="mt-5 flex items-center justify-between gap-3">
        <Label htmlFor="retro-sounds">Sons retrô</Label>
        <Switch
          id="retro-sounds"
          checked={data.sound}
          onCheckedChange={(sound) => void saveAppearance({ sound })}
        />
      </div>
    </section>
  );
}
function ProfileSettings() {
  const { data } = useQuery(brandingQueryOptions());
  const [name, setName] = useState(readData().app_name || "Life Hub");
  const [display, setDisplay] = useState(readData().display_name);
  const [tagline, setTagline] = useState(readData().customize?.texts?.["header.tagline"] ?? "");
  const ref = useRef<HTMLInputElement>(null);
  return (
    <section className="mt-5 rounded-lg border border-border bg-card/70 p-5 sm:p-6">
      <h2 className="font-display text-xl">Perfil</h2>
      <form
        className="mt-5 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          writeData((d) => {
            d.app_name = name.trim() || "Life Hub";
            d.display_name = display.trim();
          });
          void saveCustomization((x) => {
            const t = tagline.trim();
            if (t) x.texts["header.tagline"] = t;
            else delete x.texts["header.tagline"];
          });
          void queryClient.invalidateQueries({ queryKey: ["branding"] });
          void queryClient.invalidateQueries({ queryKey: ["profile"] });
          toast.success("Perfil atualizado.");
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="app-name">Nome do aplicativo</Label>
          <Input
            id="app-name"
            maxLength={40}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="display-name">Seu nome</Label>
          <Input id="display-name" value={display} onChange={(e) => setDisplay(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="header-tagline">Frase do topo</Label>
          <Input
            id="header-tagline"
            maxLength={80}
            placeholder="Opcional. Aparece no alto de todas as telas."
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-3">
          {data?.logo && (
            <img src={data.logo} alt="Sua imagem" className="size-14 rounded-lg object-cover" />
          )}
          <Button type="button" variant="outline" onClick={() => ref.current?.click()}>
            Trocar imagem
          </Button>
          <input
            ref={ref}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const image = new Image();
              const url = URL.createObjectURL(file);
              image.onload = () => {
                const canvas = document.createElement("canvas");
                canvas.width = 160;
                canvas.height = 160;
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                  URL.revokeObjectURL(url);
                  return;
                }
                const scale = Math.min(160 / image.width, 160 / image.height);
                ctx.drawImage(
                  image,
                  (160 - image.width * scale) / 2,
                  (160 - image.height * scale) / 2,
                  image.width * scale,
                  image.height * scale,
                );
                writeData((d) => {
                  d.app_logo = canvas.toDataURL("image/png");
                });
                void queryClient.invalidateQueries({ queryKey: ["branding"] });
                URL.revokeObjectURL(url);
              };
              image.onerror = () => URL.revokeObjectURL(url);
              image.src = url;
            }}
          />
        </div>
        <Button type="submit">
          <Save className="size-4" />
          Salvar perfil
        </Button>
      </form>
    </section>
  );
}

function downloadBackup() {
  const blob = new Blob([exportBackup()], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `life-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function BackupSettings() {
  const ref = useRef<HTMLInputElement>(null);
  async function restore(file: File | undefined) {
    if (!file) return;
    if (
      !window.confirm("Restaurar este backup substitui todos os dados deste navegador. Continuar?")
    )
      return;
    try {
      importBackup(await file.text());
      queryClient.clear();
      toast.success("Backup restaurado.");
      window.location.reload();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível restaurar o backup.");
    }
  }
  return (
    <section className="mt-5 rounded-lg border border-border bg-card/70 p-5 sm:p-6">
      <h2 className="font-display text-xl">Backup</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Seus dados ficam só neste navegador. Baixe um backup de vez em quando e use-o para levar
        tudo para outro aparelho ou recuperar depois de limpar o navegador.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={downloadBackup}>
          <Download className="size-4" />
          Baixar backup
        </Button>
        <Button type="button" variant="outline" onClick={() => ref.current?.click()}>
          <Upload className="size-4" />
          Restaurar backup
        </Button>
        <input
          ref={ref}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            void restore(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </section>
  );
}

function WorkoutSettingsSection() {
  const { data } = useQuery(workoutSettingsQueryOptions());
  const custom = useCustomization();
  const showInMenu = !custom.tabs["/treinos"]?.hidden;
  const [sets, setSets] = useState<string | null>(null);
  const [between, setBetween] = useState<string | null>(null);
  if (!data) return null;
  const save = (patch: Partial<WorkoutSettings>) =>
    saveWorkoutSettings(patch).catch((err: unknown) =>
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar."),
    );
  const toggles: {
    key: "auto_start_timer" | "auto_advance" | "sound" | "vibration";
    label: string;
    hint: string;
  }[] = [
    {
      key: "auto_start_timer",
      label: "Iniciar o cronômetro sozinho",
      hint: "Começa o descanso assim que você conclui uma série.",
    },
    {
      key: "auto_advance",
      label: "Avançar para o próximo exercício sozinho",
      hint: "Desligado, você avança manualmente ao terminar as séries.",
    },
    { key: "sound", label: "Aviso sonoro no fim do descanso", hint: "" },
    {
      key: "vibration",
      label: "Vibrar no fim do descanso",
      hint: canVibrate() ? "" : "Este aparelho ou navegador não permite vibração.",
    },
  ];
  return (
    <section
      id="treinos"
      className="mt-5 scroll-mt-20 rounded-lg border border-border bg-card/70 p-5 sm:p-6"
    >
      <h2 className="font-display flex items-center gap-2 text-xl font-medium">
        <Dumbbell className="size-5 text-link" /> Treinos
      </h2>
      <form
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          void save({
            rest_between_sets: Number(sets ?? data.rest_between_sets),
            rest_between_exercises: Number(between ?? data.rest_between_exercises),
          }).then(() => {
            setSets(null);
            setBetween(null);
            toast.success("Descanso padrão salvo.");
          });
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="rest-sets">Descanso padrão entre séries (segundos)</Label>
          <Input
            id="rest-sets"
            type="number"
            inputMode="numeric"
            min={0}
            max={3600}
            required
            value={sets ?? data.rest_between_sets}
            onChange={(e) => setSets(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rest-exercises">Descanso padrão entre exercícios (segundos)</Label>
          <Input
            id="rest-exercises"
            type="number"
            inputMode="numeric"
            min={0}
            max={3600}
            required
            value={between ?? data.rest_between_exercises}
            onChange={(e) => setBetween(e.target.value)}
          />
        </div>
        <p className="text-xs text-muted-foreground sm:col-span-2">
          Cada exercício pode ter o próprio descanso entre séries; o padrão vale para os que não
          têm.
        </p>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={sets === null && between === null}>
            <Save className="size-4" /> Salvar descanso
          </Button>
        </div>
      </form>
      <div className="mt-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <Label htmlFor="w-menu">Mostrar Treinos no menu lateral</Label>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Desligado, a aba some do menu, mas seus treinos e o histórico continuam salvos.
            </p>
          </div>
          <Switch
            id="w-menu"
            checked={showInMenu}
            onCheckedChange={(v) =>
              void saveCustomization((c) => {
                c.tabs["/treinos"] = { ...c.tabs["/treinos"], hidden: !v };
              })
            }
          />
        </div>
        {toggles.map((t) => (
          <div key={t.key} className="flex items-center justify-between gap-3">
            <div>
              <Label htmlFor={`w-${t.key}`}>{t.label}</Label>
              {t.hint && <p className="mt-0.5 text-xs text-muted-foreground">{t.hint}</p>}
            </div>
            <Switch
              id={`w-${t.key}`}
              checked={data[t.key]}
              onCheckedChange={(v) => void save({ [t.key]: v })}
            />
          </div>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        className="mt-5"
        onClick={() => {
          unlockAudio();
          restFinishedAlert(data);
        }}
      >
        <BellRing className="size-4" /> Testar aviso
      </Button>
    </section>
  );
}

function SyncSettings() {
  const sync = useSyncState();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  async function run(kind: "entrar" | "criar") {
    setBusy(true);
    try {
      if (kind === "entrar") {
        await signIn(email, password);
        toast.success("Conectado. Seus dados vão sincronizar sozinhos.");
      } else if (await signUp(email, password)) setSent(true);
      else toast.success("Conta criada e conectada.");
      setPassword("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível conectar.");
    } finally {
      setBusy(false);
    }
  }
  const on = sync.status !== "off";
  const when = sync.last_synced_at
    ? new Date(sync.last_synced_at).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : null;
  const statusText =
    sync.status === "syncing"
      ? "Sincronizando…"
      : sync.status === "needs-login"
        ? "Sua sessão expirou. Entre de novo para voltar a sincronizar."
        : sync.status === "error"
          ? `Não foi possível sincronizar: ${sync.error ?? ""}`
          : when
            ? `Sincronizado em ${when}.`
            : "Conectado.";
  return (
    <section
      id="sincronizacao"
      className="mt-5 scroll-mt-20 rounded-lg border border-border bg-card/70 p-5 sm:p-6"
    >
      <h2 className="font-display flex items-center gap-2 text-xl font-medium">
        <Cloud className="size-5 text-link" /> Sincronização
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Mantém celular e computador iguais, quase na hora: o que você digita num aparelho aparece no
        outro em poucos segundos. Entre com a mesma conta em cada aparelho. O app continua
        funcionando sem internet e envia quando a conexão voltar.
      </p>
      {on && sync.status !== "needs-login" ? (
        <>
          <p className="mt-3 text-sm">
            Conectado como <strong className="font-medium">{sync.email}</strong>
          </p>
          <p
            role="status"
            className={`mt-1 text-sm ${sync.status === "error" ? "text-destructive" : "text-muted-foreground"}`}
          >
            {statusText}
            {sync.status !== "error" && sync.live ? " Tempo real ligado." : ""}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={sync.status === "syncing"}
              onClick={() => void syncNow()}
            >
              <RefreshCw className="size-4" /> Sincronizar agora
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                if (
                  window.confirm(
                    "Sair da conta neste aparelho? Os dados continuam aqui e na nuvem.",
                  )
                )
                  void signOut();
              }}
            >
              Sair
            </Button>
          </div>
          <NewPassword />
        </>
      ) : sent ? (
        <p role="status" className="mt-4 rounded-md border border-border p-3 text-sm">
          Enviamos um link de confirmação para <strong className="font-medium">{email}</strong>.
          Abra o e-mail, toque no link e depois volte aqui e toque em{" "}
          <strong className="font-medium">Entrar</strong>.
          <Button
            type="button"
            variant="link"
            className="h-auto px-1"
            onClick={() => setSent(false)}
          >
            Voltar
          </Button>
        </p>
      ) : (
        <form
          className="mt-4 grid gap-3 sm:max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            void run("entrar");
          }}
        >
          {sync.status === "needs-login" && (
            <p role="status" className="text-sm text-destructive">
              {statusText}
            </p>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="sync-email">E-mail</Label>
            <Input
              id="sync-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="sync-pass">Senha</Label>
            <Input
              id="sync-pass"
              type="password"
              autoComplete="current-password"
              minLength={6}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy}>
              <Cloud className="size-4" /> Entrar
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !email || password.length < 6}
              onClick={() => void run("criar")}
            >
              Criar conta
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Primeira vez? Toque em <strong className="font-medium">Criar conta</strong> num aparelho
            só. Nos outros, use <strong className="font-medium">Entrar</strong> com o mesmo e-mail e
            senha.
          </p>
        </form>
      )}
    </section>
  );
}

/** Notificações no celular com o app fechado (avisos mandados pelo servidor). */
function PushSettings({ onEnabled }: { onEnabled: () => void }) {
  const sync = useSyncState();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void pushEnabledHere()
      .then(setOn)
      .catch(() => setOn(false));
  }, []);
  const logged = sync.status !== "off" && sync.status !== "needs-login";
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="mt-6 rounded-md border border-border p-4">
      <h3 className="font-medium">Notificações no celular, mesmo com o app fechado</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Os avisos dos compromissos (com <strong className="font-medium">Avisar</strong> escolhido)
        chegam na hora certa, como mensagem de outro app. Ative em cada aparelho que deve receber.
        No Android, use o Chrome ou o app instalado.
      </p>
      {typeof navigator !== "undefined" && navigator.userAgent.includes("LifeHubApp") ? (
        <p role="status" className="mt-3 text-sm">
          No app Life Hub do Android os avisos já vêm pelo próprio app. Para ligar ou desligar,
          segure o ícone do app e toque em <strong className="font-medium">Widgets e conta</strong>.
        </p>
      ) : !pushSupported() ? (
        <p className="mt-3 text-sm text-destructive">
          Este navegador não recebe notificações. No celular Android, abra o Life Hub no Chrome.
        </p>
      ) : !logged ? (
        <p className="mt-3 text-sm">
          Para ativar, entre na sua conta em{" "}
          <Link to="/configuracoes" hash="sincronizacao" className="text-link underline">
            Conta e sincronização
          </Link>{" "}
          (é por ela que o servidor sabe dos seus avisos).
        </p>
      ) : (
        <>
          <p role="status" className="mt-3 text-sm">
            {on === null
              ? "Verificando…"
              : on
                ? "Ativadas neste aparelho."
                : "Desativadas neste aparelho."}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {!on && (
              <Button
                type="button"
                disabled={busy || on === null}
                onClick={() =>
                  void run(async () => {
                    await enablePush();
                    setOn(true);
                    onEnabled();
                    toast.success("Notificações ativadas neste aparelho.");
                  })
                }
              >
                <BellRing className="size-4" /> Ativar neste aparelho
              </Button>
            )}
            {on && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    const n = await sendTestPush();
                    toast.success(
                      n
                        ? "Notificação de teste enviada. Ela chega em alguns segundos."
                        : "Nenhum aparelho recebeu. Tente ativar de novo.",
                    );
                  })
                }
              >
                <BellRing className="size-4" /> Enviar notificação de teste
              </Button>
            )}
            {on && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await disablePush();
                    setOn(false);
                    toast.success("Notificações desativadas neste aparelho.");
                  })
                }
              >
                Desativar neste aparelho
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function PlannerSettingsSection() {
  const { data } = useQuery(plannerSettingsQueryOptions());
  const [perm, setPerm] = useState(() =>
    notificationsSupported() ? Notification.permission : "denied",
  );
  if (!data) return null;
  async function toggle(on: boolean) {
    if (on) {
      if (!notificationsSupported()) return void toast.error("Este navegador não mostra avisos.");
      const p =
        Notification.permission === "default"
          ? await Notification.requestPermission()
          : Notification.permission;
      setPerm(p);
      if (p !== "granted")
        return void toast.error(
          "Os avisos foram bloqueados. Libere as notificações do site nas configurações do navegador.",
        );
    }
    await savePlannerSettings({ alerts_enabled: on });
  }
  async function test() {
    const reg = await Promise.race([
      navigator.serviceWorker?.getRegistration(),
      new Promise<undefined>((r) => setTimeout(() => r(undefined), 1500)),
    ]);
    const icon = import.meta.env.BASE_URL + "icons/icon-192.png";
    if (reg)
      await reg.showNotification("Life Hub", {
        body: "Assim aparece o aviso de um compromisso.",
        icon,
      });
    else new Notification("Life Hub", { body: "Assim aparece o aviso de um compromisso.", icon });
  }
  return (
    <section
      id="planner"
      className="mt-5 scroll-mt-20 rounded-lg border border-border bg-card/70 p-5 sm:p-6"
    >
      <h2 className="font-display flex items-center gap-2 text-xl font-medium">
        <BellRing className="size-5 text-link" /> Planner
      </h2>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="alerts-on">Avisos dos compromissos</Label>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Aparecem como notificação no celular ou no computador, com o app aberto ou em segundo
            plano.
          </p>
        </div>
        <Switch
          id="alerts-on"
          checked={data.alerts_enabled && perm === "granted"}
          onCheckedChange={(v) => void toggle(v)}
        />
      </div>
      {perm === "denied" && notificationsSupported() && (
        <p className="mt-2 text-xs text-destructive">
          As notificações estão bloqueadas para este site no navegador.
        </p>
      )}
      <div className="mt-4 grid gap-2 sm:max-w-xs">
        <Label htmlFor="default-alert">Aviso padrão para compromissos novos</Label>
        <select
          id="default-alert"
          value={data.default_alert === null ? "" : String(data.default_alert)}
          onChange={(e) =>
            void savePlannerSettings({
              default_alert: e.target.value === "" ? null : Number(e.target.value),
            })
          }
          className="h-9 rounded-md border border-input bg-background px-2 text-sm"
        >
          {ALERT_OPTIONS.map((o) => (
            <option key={o.label} value={o.minutes === null ? "" : String(o.minutes)}>
              {o.label}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground">
          Cada compromisso pode ter o próprio aviso. Tarefas sem horário avisam contando 9h.
        </p>
      </div>
      {data.alerts_enabled && perm === "granted" && (
        <Button type="button" variant="outline" className="mt-4" onClick={() => void test()}>
          <BellRing className="size-4" /> Testar aviso
        </Button>
      )}
      <PushSettings
        onEnabled={() => {
          setPerm("granted");
          void savePlannerSettings({ alerts_enabled: true });
        }}
      />
    </section>
  );
}

function SpecialEditions() {
  const { data } = useQuery(appearanceQueryOptions());
  if (!data) return null;
  return (
    <section
      id="edicoes-especiais"
      className="mt-5 scroll-mt-20 rounded-lg border border-border bg-card/70 p-5 sm:p-6"
    >
      <h2 className="font-display flex items-center gap-2 text-xl font-medium">
        <PixelTree className="size-6" /> Edições especiais
      </h2>
      <div className="mt-4 flex items-center justify-between gap-3">
        <div>
          <Label htmlFor="edicao-natal">Edição de Natal</Label>
        </div>
        <Switch
          id="edicao-natal"
          checked={!!data.natal}
          onCheckedChange={(natal) => void saveAppearance({ natal })}
        />
      </div>
    </section>
  );
}

/* ------------------------------ Mini Painel ------------------------------ */

function MiniPainelSettings() {
  const { data: s } = useQuery(miniSettingsQueryOptions());
  if (!s) return null;
  const set = (next: MiniSettings) => void saveMiniSettings(next);
  const choice = <K extends string>(
    value: K,
    options: { id: K; label: string }[],
    onPick: (v: K) => void,
    label: string,
  ) => (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={value === o.id}
          onClick={() => onPick(o.id)}
          className={`rounded-full border px-3.5 py-1.5 text-sm ${value === o.id ? "border-transparent bg-primary font-semibold text-primary-foreground" : "border-input hover:bg-accent"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="grid gap-5 2xl:grid-cols-[minmax(0,1fr)_auto] 2xl:items-start">
      <div>
        <section className="rounded-lg border border-border bg-card/70 p-5 sm:p-6">
          <h2 className="font-display text-xl">O que aparece</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ligue os blocos que quer ver e use as setas para mudar a ordem.
          </p>
          <ul className="mt-4 divide-y divide-border">
            {s.blocks.map((b, i) => {
              const meta = MINI_BLOCKS.find((m) => m.id === b.id);
              return (
                <li key={b.id} className="flex items-center gap-3 py-3">
                  <Switch
                    id={`mini-${b.id}`}
                    checked={b.on}
                    onCheckedChange={(on) =>
                      set({ ...s, blocks: s.blocks.map((x) => (x.id === b.id ? { ...x, on } : x)) })
                    }
                  />
                  <Label htmlFor={`mini-${b.id}`} className="min-w-0 flex-1 cursor-pointer">
                    <span className={`block ${b.on ? "" : "text-muted-foreground"}`}>
                      {meta?.label}
                    </span>
                    <span className="block text-sm font-normal text-muted-foreground">
                      {meta?.hint}
                    </span>
                  </Label>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    aria-label={`Subir ${meta?.label}`}
                    disabled={i === 0}
                    onClick={() => set(moveMiniBlock(s, b.id, -1))}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-8"
                    aria-label={`Descer ${meta?.label}`}
                    disabled={i === s.blocks.length - 1}
                    onClick={() => set(moveMiniBlock(s, b.id, 1))}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="mt-5 rounded-lg border border-border bg-card/70 p-5 sm:p-6">
          <h2 className="font-display text-xl">Topo e tamanho</h2>
          <div className="mt-4 flex items-center justify-between gap-3">
            <Label htmlFor="mini-greeting">Cumprimento (bom dia, boa tarde…)</Label>
            <Switch
              id="mini-greeting"
              checked={s.greeting}
              onCheckedChange={(greeting) => set({ ...s, greeting })}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <Label htmlFor="mini-date">Data e dias que faltam</Label>
            <Switch
              id="mini-date"
              checked={s.date}
              onCheckedChange={(date) => set({ ...s, date })}
            />
          </div>
          <p className="mt-5 mb-2 text-sm font-medium">Tamanho do texto</p>
          {choice(
            s.text,
            [
              { id: "p", label: "Pequeno" },
              { id: "m", label: "Médio" },
              { id: "g", label: "Grande" },
            ],
            (text) => set({ ...s, text }),
            "Tamanho do texto",
          )}
          <p className="mt-5 mb-2 text-sm font-medium">Largura da janela</p>
          {choice(
            s.width,
            [
              { id: "estreita", label: "Estreita" },
              { id: "media", label: "Média" },
              { id: "larga", label: "Larga" },
            ],
            (width) => set({ ...s, width }),
            "Largura da janela",
          )}
          <p className="mt-2 text-sm text-muted-foreground">
            A largura vale da próxima vez que o Mini Painel abrir. Você também pode arrastar a borda
            da janela.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={openMiniPainel}>
              <PanelRightOpen className="size-4" /> Abrir Mini Painel
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                if (window.confirm("Voltar o Mini Painel ao padrão?")) void saveMiniSettings(null);
              }}
            >
              <RotateCcw className="size-4" /> Restaurar padrão
            </Button>
          </div>
        </section>
      </div>

      <div className="hidden md:block">
        <p className="mb-2 text-sm font-medium text-muted-foreground">Prévia</p>
        <iframe
          key={JSON.stringify(s)}
          title="Prévia do Mini Painel"
          src={MINI_URL}
          style={{ width: MINI_WIDTH[s.width], height: 640 }}
          className="rounded-2xl border border-border bg-background"
        />
      </div>
    </div>
  );
}

/** Criar uma senha nova estando conectada (para entrar no widget do Android ou em outro aparelho). */
function NewPassword() {
  const [open, setOpen] = useState(false);
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!open)
    return (
      <Button
        type="button"
        variant="link"
        className="mt-3 h-auto px-0"
        onClick={() => setOpen(true)}
      >
        Esqueceu a senha? Criar uma nova
      </Button>
    );
  return (
    <form
      className="mt-4 grid max-w-sm gap-2 rounded-md border border-border p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (pass !== again) return setMsg({ ok: false, text: "As duas senhas não são iguais." });
        setBusy(true);
        setMsg(null);
        changePassword(pass)
          .then(() => {
            setMsg({
              ok: true,
              text: "Senha nova salva. Use ela no widget e em outros aparelhos.",
            });
            setPass("");
            setAgain("");
          })
          .catch((err: Error) => setMsg({ ok: false, text: err.message }))
          .finally(() => setBusy(false));
      }}
    >
      <p className="text-sm text-muted-foreground">
        Este aparelho já está conectado à sua conta, então não precisa da senha antiga.
      </p>
      <Label htmlFor="nova-senha">Senha nova</Label>
      <Input
        id="nova-senha"
        type="password"
        autoComplete="new-password"
        value={pass}
        onChange={(e) => setPass(e.target.value)}
        minLength={6}
        required
      />
      <Label htmlFor="nova-senha-2">Repita a senha nova</Label>
      <Input
        id="nova-senha-2"
        type="password"
        autoComplete="new-password"
        value={again}
        onChange={(e) => setAgain(e.target.value)}
        minLength={6}
        required
      />
      {msg && (
        <p role="status" className={`text-sm ${msg.ok ? "text-link" : "text-destructive"}`}>
          {msg.text}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Salvando…" : "Salvar senha nova"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
          Fechar
        </Button>
      </div>
    </form>
  );
}
