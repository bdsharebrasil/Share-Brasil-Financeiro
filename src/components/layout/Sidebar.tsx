import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  AnimatedSidebarProvider, AnimatedSidebar, AnimatedSidebarHeader,
  AnimatedSidebarContent, AnimatedSidebarFooter, AnimatedSidebarClose,
  AnimatedSidebarGroup, AnimatedSidebarGroupLabel, AnimatedSidebarMenu,
  AnimatedSidebarMenuItem, AnimatedSidebarMenuButton,
} from "@/components/motion/animated-sidebar";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { classePapelPerfil } from "@/lib/papel-perfil";
import { buscarPerfilColaborador, carregarArquivoColaborador, type PerfilColaboradorResponse } from "@/lib/colaborador-api";
import { supabase } from "@/lib/supabase";
import { menusAcessoRestrito, menusPorAmbiente, nomesAmbiente, type Ambiente, type ItemMenu } from "@/types/navegacao";
import { LogoShare } from "@/components/layout/TopBar";
import "./sidebar-aba.css";

const gruposFixos = ["Navegação principal", "Rotinas do departamento"];

type PropriedadesSidebar = {
  usuarioSessaoId: string;
  ambiente: Ambiente;
  menuAtivo: string;
  restrito: boolean;
  aberta: boolean;
  recolhida: boolean;
  podeAcessarMenuGestor: boolean;
  podeGerirPonto: boolean;
  podeVerMenuGestor: boolean;
  aoFechar: () => void;
  aoAlternarRecolhimento: () => void;
  aoSelecionar: (menu: string) => void;
};

function agruparMenus(itens: ItemMenu[]) {
  return [
    { title: gruposFixos[0], items: itens.slice(0, 1) },
    { title: gruposFixos[1], items: itens.slice(1) },
  ];
}

export function Sidebar({ usuarioSessaoId, ambiente, menuAtivo, restrito, aberta, recolhida, podeAcessarMenuGestor, podeGerirPonto, podeVerMenuGestor, aoFechar, aoAlternarRecolhimento, aoSelecionar }: PropriedadesSidebar) {
  const [dados, setDados] = useState<PerfilColaboradorResponse | null>(null);
  const [avatarUrl, setAvatarUrl] = useState("/icon.pilot.png");
  const itens = useMemo(() => menusPorAmbiente[ambiente].filter((item) => (item.id !== "gestor" || podeVerMenuGestor) && (item.id !== "gestao-ponto" || podeGerirPonto) && (!restrito || menusAcessoRestrito.includes(item.id))).map((item) => ({ ...item, badge: undefined })), [ambiente, podeGerirPonto, podeVerMenuGestor, restrito]);
  const grupos = useMemo(() => agruparMenus(itens), [itens]);

  useEffect(() => {
    let ativo = true;
    let objectUrl: string | null = null;
    let pedidoAtual = 0;
    let recarregar: ReturnType<typeof setTimeout> | undefined;

    const carregar = async () => {
      const pedido = ++pedidoAtual;
      let response: PerfilColaboradorResponse;
      try {
        response = await buscarPerfilColaborador();
      } catch {
        if (ativo && pedido === pedidoAtual) {
          setDados(null);
          setAvatarUrl("/icon.pilot.png");
        }
        return;
      }
      if (!ativo || pedido !== pedidoAtual || response.perfil?.id !== usuarioSessaoId) return;
      setDados(response);
      const foto = response?.perfil?.foto_url || (response?.perfil?.url_avatar ? "/api/colaborador/foto" : null);
      if (!foto) {
        setAvatarUrl("/icon.pilot.png");
        return;
      }
      if (foto.startsWith("https://") || foto.startsWith("http://")) {
        setAvatarUrl(foto);
        return;
      }
      try {
        const blob = await carregarArquivoColaborador(foto, usuarioSessaoId);
        if (!ativo || pedido !== pedidoAtual) return;
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = URL.createObjectURL(blob);
        setAvatarUrl(objectUrl);
      } catch {
        if (ativo && pedido === pedidoAtual) setAvatarUrl("/icon.pilot.png");
      }
    };

    void carregar();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((evento) => {
      if (evento === "USER_UPDATED") {
        clearTimeout(recarregar);
        recarregar = setTimeout(() => void carregar(), 0);
      }
    });

    return () => {
      ativo = false;
      clearTimeout(recarregar);
      subscription.unsubscribe();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [usuarioSessaoId]);


  const selecionar = (id: string) => {
    aoSelecionar(id);
    aoFechar();
  };

  const nome = dados?.perfil?.nome_exibicao || dados?.perfil?.nome_completo || "Colaborador";
  const primeiraFuncao = Array.isArray(dados?.funcoes)
    ? dados.funcoes.map((item) => (typeof item === "string" ? item : item?.funcao)).find(Boolean)
    : undefined;
  const funcao = primeiraFuncao || dados?.perfil?.tipo_user || (podeAcessarMenuGestor ? "Administrador" : dados?.perfil?.departamento || "Colaborador");
  const avatar = avatarUrl;
  const sidebarMaiuscula = ambiente === "share-brasil" || ambiente === "gestor";

  const renderItemDesktop = (item: ItemMenu) => {
    const Icon = item.icon;
    const selecionado = menuAtivo === item.id;
    const tamanho = item.id === "financeiro-cotista" ? (recolhida ? 16 : 14) : (recolhida ? 18 : 16);
    return (
      <button
        type="button"
        key={item.id}
        onClick={() => selecionar(item.id)}
        aria-current={selecionado ? "page" : undefined}
        aria-label={recolhida ? item.label : undefined}
        className={cn("sb-tab", recolhida && "sb-tab--rail")}
      >
        <Icon size={tamanho} strokeWidth={selecionado ? 2.3 : 1.8} />
        {recolhida ? <span className={cn("sb-tab-tip", sidebarMaiuscula && "uppercase")}>{item.label}</span> : <span className={cn("sb-tab-label", sidebarMaiuscula && "uppercase")}>{item.label}</span>}
      </button>
    );
  };


  return (
    <>
      <div className={cn("app-sidebar fixed bottom-0 left-[var(--safe-area-left)] top-[var(--app-header-height)] z-30 hidden w-[var(--sidebar-w,76px)] flex-col bg-sidebar py-4 md:flex [html:not(.dark)_&]:bg-[#101c2d] [html:not(.dark)_&]:text-white", sidebarMaiuscula && "uppercase")}>
        <nav aria-label="Menu principal" className={cn("sb-nav flex-1", !recolhida && "sb-nav--scroll")}>{itens.map(renderItemDesktop)}</nav>
        <div className="sb-footer">
          <button type="button" aria-label={recolhida ? "Expandir menu" : "Recolher menu"} title={recolhida ? "Expandir menu" : undefined} onClick={aoAlternarRecolhimento} className={cn("sb-toggle", recolhida && "sb-toggle--rail")}>
            {recolhida ? <ChevronRight size={16} /> : <><ChevronLeft size={16} /><span>Recolher menu</span></>}
          </button>
        </div>
      </div>

      <AnimatedSidebarProvider
        className="contents"
        openMobile={aberta}
        onOpenMobileChange={(open) => { if (!open) aoFechar(); }}
        labels={{ label: "Menu principal", toggle: "Abrir menu", close: "Fechar menu" }}
      >
        <AnimatedSidebar collapsible="none" ariaLabel="Menu principal" className="bg-sidebar text-sidebar-foreground md:hidden">
          <AnimatedSidebarHeader className="border-b border-sidebar-border px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <LogoShare inversa />
              <AnimatedSidebarClose><X size={20} /></AnimatedSidebarClose>
            </div>
            <p className="text-xs text-sidebar-foreground/60">{nomesAmbiente[ambiente]}</p>
          </AnimatedSidebarHeader>
          <AnimatedSidebarContent>
            {grupos.map((grupo) => (
              <AnimatedSidebarGroup key={grupo.title}>
                <AnimatedSidebarGroupLabel className="h-auto text-sidebar-foreground/55">{grupo.title}</AnimatedSidebarGroupLabel>
                <AnimatedSidebarMenu>
                  {grupo.items.map((item) => {
                    const Icon = item.icon;
                    return <AnimatedSidebarMenuItem key={item.id}>
                      <AnimatedSidebarMenuButton
                        icon={<Icon size={18} />}
                        isActive={menuAtivo === item.id}
                        onSelect={() => selecionar(item.id)}
                        className="min-h-11 text-sidebar-foreground hover:text-sidebar-accent-foreground"
                      >{item.label}</AnimatedSidebarMenuButton>
                    </AnimatedSidebarMenuItem>;
                  })}
                </AnimatedSidebarMenu>
              </AnimatedSidebarGroup>
            ))}
          </AnimatedSidebarContent>
          <AnimatedSidebarFooter className="border-sidebar-border">
            <div className="flex min-w-0 items-center gap-3">
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[#0b4a78] ring-2 ring-primary/10">
                <img src={avatar} alt="Avatar do perfil" className="h-full w-full object-cover" />
              </div>
              <div className="min-w-0"><p className="truncate text-xs font-bold text-sidebar-foreground">{nome}</p><p className={cn("mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider", classePapelPerfil(funcao))}>{funcao}</p></div>
            </div>
          </AnimatedSidebarFooter>
        </AnimatedSidebar>
      </AnimatedSidebarProvider>
    </>
  );
}
