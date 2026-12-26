import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { readData, writeData } from "@/lib/store";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { queryClient } from "@/lib/query-client";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpRight,
  Eye,
  EyeOff,
  MoreHorizontal,
  RotateCcw,
} from "lucide-react";
import {
  arrangeTabs,
  imageToDataUrl,
  moveTab,
  saveCustomization,
  useCustomization,
  useEditMode,
} from "@/lib/customize";
import tabIcon from "@/assets/tab-icon.png";
import logoFlores from "@/assets/logo-flores.png";
import { SantaHat } from "@/components/christmas/pixel-art";
import { useChristmas } from "@/components/christmas/christmas";
import iconCastelo from "@/assets/tab-icons/castelo.png";
import iconComputador from "@/assets/tab-icons/computador.png";
import iconEstrela from "@/assets/tab-icons/estrela.png";
import iconFlores from "@/assets/tab-icons/flores.png";
import iconAbelha from "@/assets/tab-icons/abelha.png";
import iconSapo from "@/assets/tab-icons/sapo.png";
import iconAguaViva from "@/assets/tab-icons/agua-viva.png";
import iconCogumelo from "@/assets/tab-icons/cogumelo.png";
import iconLivros from "@/assets/planner-stickers/livros.png";
import iconGatinho from "@/assets/tab-icons/gatinho-flores.png";
import iconLua from "@/assets/planner-stickers/lua.png";
import iconLanterna from "@/assets/tab-icons/lanterna.png";
import { useQuery } from "@tanstack/react-query";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { areaColor } from "@/lib/areas";
import { areaIconSrc } from "@/lib/area-icons";
import { formatDateBR, periodStats } from "@/lib/dates";
import {
  brandingQueryOptions,
  profileQueryOptions,
  settingsQueryOptions,
  useAreas,
} from "@/lib/queries";
import { defaultPeriod } from "@/lib/store";

/** Ícone padrão de cada aba (pixel art). Um ícone escolhido no modo de edição tem prioridade. */
const TAB_ICONS: Record<string, string> = {
  "/planner": iconCastelo,
  "/painel": iconComputador,
  "/configuracoes": iconEstrela,
  "/habitos": iconFlores,
  "/treinos": iconAbelha,
  "/metas": iconSapo,
  "/contagens": iconAguaViva,
  "/vitorias": iconCogumelo,
  "/leituras": iconLivros,
  "/listas": iconGatinho,
  "/diario": iconLua,
  "/chines": iconLanterna,
};
/** Leituras abre pelo Diário, então o Diário fica marcado no menu enquanto ela está aberta. */
const isActiveTab = (url: string, pathname: string) =>
  pathname === url ||
  pathname.startsWith(url + "/") ||
  (url === "/diario" &&
    (pathname.startsWith("/leituras") ||
      pathname.startsWith("/habitos") ||
      pathname.startsWith("/chines"))) ||
  (url === "/painel" && pathname.startsWith("/lembretes"));
const iconFor = (url: string, custom: string | null) => custom ?? TAB_ICONS[url] ?? tabIcon;

/** Ícone da aba (o escolhido na personalização ou o padrão), para os cabeçalhos das telas. */
export function useTabIcon(url: string): string {
  const custom = useCustomization();
  return iconFor(url, custom.tabs[url]?.icon ?? null);
}

type NavUrl =
  | "/planner"
  | "/painel"
  | "/habitos"
  | "/listas"
  | "/treinos"
  | "/diario"
  | "/chines"
  | "/metas"
  | "/contagens"
  | "/vitorias"
  | "/configuracoes";
const NAV_GROUPS: { label: string; items: { title: string; url: NavUrl }[] }[] = [
  {
    label: "Dia a dia",
    items: [
      { title: "Planner", url: "/planner" },
      { title: "Painel", url: "/painel" },
      { title: "Listas", url: "/listas" },
      { title: "Treinos", url: "/treinos" },
      { title: "Diário", url: "/diario" },
    ],
  },
  {
    label: "Objetivos",
    items: [
      { title: "Metas", url: "/metas" },
      { title: "Contagens", url: "/contagens" },
      { title: "Vitórias", url: "/vitorias" },
    ],
  },
  { label: "Ajustes", items: [{ title: "Configurações", url: "/configuracoes" }] },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const pathname = useRouterState({
    select: (router) => router.location.pathname,
  });
  const { data: profile } = useQuery(profileQueryOptions());
  const navigate = useNavigate();
  const { data: brand } = useQuery(brandingQueryOptions());
  const natal = useChristmas();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  function saveName() {
    const name = draft.trim();
    if (name)
      writeData((d) => {
        d.app_name = name;
      });
    setEditing(false);
    queryClient.invalidateQueries({ queryKey: ["branding"] });
  }
  function pickLogo(file: File | undefined) {
    if (!file || !file.type.startsWith("image/")) return;
    const img = new Image();
    img.onload = () => {
      const size = 160;
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const ctx = c.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(img.src);
        return;
      }
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      writeData((d) => {
        d.app_logo = c.toDataURL("image/png");
      });
      queryClient.invalidateQueries({ queryKey: ["branding"] });
      toast.success("Imagem atualizada");
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  }
  const areas = useAreas();
  const custom = useCustomization();
  const edit = useEditMode();
  const { data: settings } = useQuery(settingsQueryOptions());
  const period = settings?.period ?? defaultPeriod();
  const stats = periodStats(period.start_date, period.end_date);
  const left = stats.daysLeft;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-2 py-5">
        <div className="relative flex items-center gap-3 px-1">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Trocar imagem"
            className="halo grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-primary/15 text-link"
          >
            {/* Logo padrão: a pintura de flores (a imagem escolhida pela pessoa tem prioridade). */}
            <img
              src={brand?.logo ?? logoFlores}
              alt={brand?.logo ? "Sua imagem" : "Logo do Life Hub"}
              className="size-full object-cover"
            />
          </button>
          {natal && (
            <SantaHat className="pointer-events-none absolute -top-1.5 -left-2 z-10 w-7 -rotate-[24deg]" />
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              pickLogo(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              {editing ? (
                <input
                  autoFocus
                  value={draft}
                  maxLength={40}
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={saveName}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveName();
                    if (e.key === "Escape") setEditing(false);
                  }}
                  className="w-full rounded-md border border-input bg-background/60 px-2 py-1 text-sm"
                />
              ) : (
                <button
                  type="button"
                  title="Mudar nome"
                  onClick={() => {
                    setDraft(brand?.name ?? "");
                    setEditing(true);
                  }}
                  className="font-display block w-full truncate text-left text-base leading-tight font-semibold"
                >
                  {brand?.name ?? "Life Hub"}
                </button>
              )}
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        {NAV_GROUPS.map((group) => {
          const urls: string[] = group.items.map((n) => n.url);
          const tabs = arrangeTabs(group.items, custom, edit);
          if (tabs.length === 0) return null;
          return (
            <SidebarGroup key={group.label}>
              <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {tabs.map((item) =>
                    edit && !collapsed ? (
                      <SidebarMenuItem key={item.url}>
                        <TabEditor item={item} all={urls} />
                      </SidebarMenuItem>
                    ) : (
                      <SidebarMenuItem key={item.url}>
                        <SidebarMenuButton asChild isActive={isActiveTab(item.url, pathname)}>
                          <Link to={item.url} className="flex items-center gap-2.5">
                            <img
                              src={iconFor(item.url, item.icon)}
                              alt=""
                              aria-hidden
                              className="size-6 shrink-0 object-contain"
                            />
                            {!collapsed && <span>{item.label}</span>}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    ),
                  )}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          );
        })}

        <SidebarGroup>
          <SidebarGroupLabel>Áreas</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {areas.map((area) => (
                <SidebarMenuItem key={area.id}>
                  <SidebarMenuButton asChild isActive={pathname === `/areas/${area.id}`}>
                    <Link
                      to="/areas/$areaId"
                      params={{ areaId: area.id }}
                      className="flex items-center gap-2.5"
                    >
                      {areaIconSrc(area.image) ? (
                        <img
                          src={areaIconSrc(area.image)!}
                          alt=""
                          aria-hidden
                          className="size-6 shrink-0 object-contain"
                        />
                      ) : (
                        <span
                          className={`mx-[7px] size-2.5 shrink-0 rounded-full ${areaColor(areas, area.id)}`}
                          aria-hidden
                        />
                      )}
                      {!collapsed && <span className="truncate">{area.label}</span>}
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-3">
        {!collapsed && (
          <div className="panel rounded-2xl px-3 py-2.5">
            <p className="text-xs tracking-wide text-muted-foreground uppercase">
              {stats.beforeStart ? "Começa em" : "Até"}{" "}
              {formatDateBR(stats.beforeStart ? period.start_date : period.end_date)}
            </p>
            <p className="font-display text-2xl font-semibold text-gold">
              {left} {left === 1 ? "dia" : "dias"}
            </p>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

/** Sobe/desce a aba dentro do grupo dela, sem mexer na ordem dos outros grupos. */
function moveInGroup(order: string[], group: string[], url: string, dir: -1 | 1): string[] {
  return [...order.filter((u) => !group.includes(u)), ...moveTab(order, group, url, dir)];
}

function TabEditor({
  item,
  all,
}: {
  item: { url: string; title: string; label: string; icon: string | null; hidden: boolean };
  all: string[];
}) {
  const [label, setLabel] = useState(item.label);
  const ref = useRef<HTMLInputElement>(null);
  const set = (fn: (t: { label?: string; icon?: string | null; hidden?: boolean }) => void) =>
    void saveCustomization((c) => {
      const t = c.tabs[item.url] ?? {};
      fn(t);
      c.tabs[item.url] = t;
    });
  const btn = "grid size-6 shrink-0 place-items-center rounded hover:bg-sidebar-accent";
  return (
    <div
      className={`flex items-center gap-1 rounded-md border border-dashed border-primary/60 p-1 ${item.hidden ? "opacity-50" : ""}`}
    >
      <button
        type="button"
        title="Trocar ícone"
        className={btn}
        onClick={() => ref.current?.click()}
      >
        <img src={iconFor(item.url, item.icon)} alt="" className="size-5 object-contain" />
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) {
            const url = await imageToDataUrl(f, 64);
            set((t) => {
              t.icon = url;
            });
          }
        }}
      />
      <input
        aria-label={`Nome da aba ${item.title}`}
        value={label}
        maxLength={30}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={() =>
          set((t) => {
            if (label.trim() === item.title || !label.trim()) delete t.label;
            else t.label = label.trim();
          })
        }
        className="min-w-0 flex-1 rounded bg-background/50 px-1 text-sm"
      />
      {item.icon && (
        <button
          type="button"
          title="Ícone padrão"
          className={btn}
          onClick={() =>
            set((t) => {
              t.icon = null;
            })
          }
        >
          <RotateCcw className="size-3.5" />
        </button>
      )}
      <button
        type="button"
        title="Subir"
        className={btn}
        onClick={() =>
          void saveCustomization((c) => {
            c.order = moveInGroup(c.order, all, item.url, -1);
          })
        }
      >
        <ArrowUp className="size-3.5" />
      </button>
      <button
        type="button"
        title="Descer"
        className={btn}
        onClick={() =>
          void saveCustomization((c) => {
            c.order = moveInGroup(c.order, all, item.url, 1);
          })
        }
      >
        <ArrowDown className="size-3.5" />
      </button>
      <button
        type="button"
        title={item.hidden ? "Mostrar" : "Esconder"}
        className={btn}
        onClick={() =>
          set((t) => {
            t.hidden = !t.hidden;
          })
        }
      >
        {item.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
      </button>
      <Link
        to={item.url as NavUrl}
        title={`Abrir ${item.label}`}
        aria-label={`Abrir ${item.label}`}
        className={btn}
      >
        <ArrowUpRight className="size-3.5" />
      </Link>
    </div>
  );
}

/* ------------------------- Barra de abas no celular ------------------------- */

const MOBILE_TABS: NavUrl[] = ["/planner", "/painel", "/listas", "/diario"];

/**
 * No celular, as 4 abas mais usadas ficam numa barra fixa embaixo; as outras ficam em "Mais",
 * que abre o mesmo menu lateral. Respeita nomes, ícones e abas escondidas da personalização.
 */
export function MobileTabBar() {
  const { setOpenMobile, openMobile } = useSidebar();
  const custom = useCustomization();
  const pathname = useRouterState({ select: (router) => router.location.pathname });
  const all = NAV_GROUPS.flatMap((g) => g.items);
  const tabs = arrangeTabs(all, custom).filter((t) => MOBILE_TABS.includes(t.url as NavUrl));
  const onMain = tabs.some((t) => isActiveTab(t.url, pathname));

  // Ao trocar de tela pelo menu do celular, ele fecha sozinho.
  useEffect(() => setOpenMobile(false), [pathname, setOpenMobile]);

  return (
    <nav
      aria-label="Abas principais"
      className="mobile-tabbar fixed inset-x-0 bottom-0 z-30 flex border-t border-border/60 bg-background/90 px-1 pt-1.5 backdrop-blur-md md:hidden"
    >
      {tabs.map((t) => {
        const active = isActiveTab(t.url, pathname);
        return (
          <Link
            key={t.url}
            to={t.url}
            aria-current={active ? "page" : undefined}
            className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1 text-xs ${active ? "font-semibold text-foreground" : "text-muted-foreground"}`}
          >
            <span
              className={`grid size-9 place-items-center rounded-xl ${active ? "bg-primary/20" : ""}`}
            >
              <img
                src={iconFor(t.url, t.icon)}
                alt=""
                aria-hidden
                className="size-7 object-contain"
              />
            </span>
            <span className="max-w-full truncate px-1">{t.label}</span>
          </Link>
        );
      })}
      <button
        type="button"
        onClick={() => setOpenMobile(!openMobile)}
        aria-expanded={openMobile}
        className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1 text-xs ${!onMain ? "font-semibold text-foreground" : "text-muted-foreground"}`}
      >
        <span
          className={`grid size-9 place-items-center rounded-xl ${!onMain ? "bg-primary/20" : ""}`}
        >
          <MoreHorizontal className="size-6" aria-hidden />
        </span>
        <span>Mais</span>
      </button>
    </nav>
  );
}
