import { TransientNotice } from "@/components/ui/transient-notice";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  atualizarConfiguracaoPonto,
  carregarConfiguracaoPonto,
  salvarConfiguracaoPonto,
  validarReferenciaPonto,
  type ConfiguracaoPonto as DadosConfiguracao,
} from "@/lib/ponto-api";
import {
  AvailabilityScheduler,
  type WeekAvailability,
} from "@/components/motion/availability-scheduler";
const box = "rounded-xl border border-border bg-card p-4";
const modelosEscala = [
  ["12X36", "12 × 36"],
  ["6X1", "6 × 1"],
  ["5X2", "5 × 2"],
  ["ROTATIVA", "Turnos rotativos"],
  ["SOBREAVISO", "Sobreaviso"],
];
const diasSemana = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;

function semanaDaEscala(
  ciclo: Array<{
    tipo: string;
    entrada?: string;
    saida?: string;
    intervalo_min?: number;
  }>,
): WeekAvailability {
  return Object.fromEntries(
    diasSemana.map((dia, indice) => {
      const item = ciclo[indice];
      const enabled = item?.tipo !== "FOLGA";
      return [
        dia,
        {
          enabled,
          ranges: [
            {
              id: `${dia}-0`,
              start: item?.entrada || "08:00",
              end: item?.saida || "17:30",
            },
          ],
        },
      ];
    }),
  ) as WeekAvailability;
}

function cicloDaSemana(
  semana: WeekAvailability,
  cicloAtual: Array<{
    tipo: string;
    entrada?: string;
    saida?: string;
    intervalo_min?: number;
  }>,
) {
  return diasSemana.map((dia, indice) => {
    const atual = cicloAtual[indice];
    const disponibilidade = semana[dia];
    if (!disponibilidade.enabled) return { tipo: "FOLGA" };
    const faixa = disponibilidade.ranges[0];
    return {
      tipo: "TRABALHO",
      entrada: faixa?.start || atual?.entrada || "08:00",
      saida: faixa?.end || atual?.saida || "17:30",
      intervalo_min: atual?.intervalo_min || 0,
    };
  });
}
const labels: Record<string, string> = {
  dsr_noturno_percentual: "DSR sobre adicional noturno (%)",
  extra_util_percentual: "Adicional de extra em dia útil (%)",
  extra_domingo_feriado_percentual: "Adicional de extra domingo/feriado (%)",
  dsr_extras_percentual: "DSR sobre hora extra (%)",
  banco_fator_util: "Fator de crédito em dia útil",
  banco_fator_domingo_feriado: "Fator de crédito domingo/feriado",
  carga_semanal_limite_min: "Limite semanal em minutos",
  intervalo_curto_remunerado: "Pausa curta computada como trabalho",
  sobreaviso_validado: "Regra de sobreaviso validada pelo DP",
  antecedencia_escala_dias: "Comunicação prévia da escala (dias)",
  ufs_abrangencia: "UFs de abrangência (separadas por vírgula)",
  tolerancia_atraso_min: "Tolerância de atraso (min)",
  pausa_apos_min: "Alertar pausa após (min)",
  intervalo_longo_min: "Intervalo acima de 6 horas (min)",
  intervalo_curto_min: "Intervalo entre 4 e 6 horas (min)",
  noturno_inicio: "Início do período noturno",
  noturno_fim: "Fim do período noturno",
  hora_noturna_min: "Duração da hora noturna (min)",
  adicional_noturno_percentual: "Adicional noturno (%)",
  sobreaviso_fator: "Fator de sobreaviso",
  banco_horas: "Utilizar banco de horas",
  banco_validade_meses: "Prazo do banco (meses)",
  prorrogacao_noturna: "Considerar prorrogação do noturno",
  fechamento_automatico: "Fechar no dia 1 após conferência e aprovação",
};
export default function ConfiguracaoPonto({
  aoErro,
}: {
  aoErro: (e: unknown) => void;
}) {
  const [baseCct, setBaseCct] = useState<any>(null);
  const [dados, setDados] = useState<DadosConfiguracao | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [ok, setOk] = useState("");
  const [tipo, setTipo] = useState("12X36");
  const [aba, setAba] = useState("vinculos");
  const [nomeEscala, setNomeEscala] = useState("");
  const [escalaSelecionada, setEscalaSelecionada] = useState("");
  const [escalaEditando, setEscalaEditando] = useState<string | null>(null);
  const [vinculoEditando, setVinculoEditando] = useState<any | null>(null);
  const [colaboradorSelecionado, setColaboradorSelecionado] = useState("");
  const [coordenadores, setCoordenadores] = useState<string[]>([]);
  const [erroCoordenacao, setErroCoordenacao] = useState("");
  const [ciclo, setCiclo] = useState<
    Array<{
      tipo: string;
      entrada?: string;
      saida?: string;
      intervalo_min?: number;
    }>
  >([]);
  const [parametros, setParametros] = useState<
    Record<string, string | number | boolean>
  >({});
  const semanaEscala = useMemo(() => semanaDaEscala(ciclo), [ciclo]);
  const carregar = useCallback(async () => {
    const d = await carregarConfiguracaoPonto();
    setDados(d);
    setParametros((p) => (Object.keys(p).length ? p : d.referencia_regras));
    setCiclo((c) => (c.length ? c : d.modelos["12X36"]));
  }, []);
  useEffect(() => {
    void carregar().catch(aoErro);
  }, [aoErro, carregar]);
  const salvar = async (
    tipo: "regras" | "escalas" | "vinculos" | "feriados",
    body: unknown,
  ) => {
    if (ocupado) return;
    setOcupado(true);
    setOk("");
    try {
      const resultado = tipo === "escalas" && escalaEditando
        ? await atualizarConfiguracaoPonto("escalas", escalaEditando, body)
        : tipo === "vinculos" && vinculoEditando
          ? await atualizarConfiguracaoPonto("vinculos", vinculoEditando.id, body)
          : await salvarConfiguracaoPonto(tipo, body);
      await carregar();
      if (tipo === "escalas") {
        setEscalaSelecionada(resultado.id);
        setEscalaEditando(null);
        setAba("vinculos");
        setOk(escalaEditando ? "Horários da escala atualizados." : "Escala salva e selecionada. Conclua o vínculo do colaborador.");
      } else if (tipo === "vinculos") {
        setVinculoEditando(null);
        setOk(vinculoEditando ? "Vínculo, regra e horários atualizados." : "Configuração registrada no histórico.");
      } else setOk("Configuração registrada no histórico.");
    } catch (e) {
      aoErro(e);
    } finally {
      setOcupado(false);
    }
  };
  const enviar = (
    e: FormEvent<HTMLFormElement>,
    tipo: "regras" | "escalas" | "vinculos" | "feriados",
  ) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(f.entries());
    if (tipo === "regras") {
      body.parametros = parametros;
      body.validar = f.get("validar") === "on";
    }
    if (tipo === "feriados")
      body.recorrente_anual = f.get("recorrente_anual") === "on";
    if (tipo === "vinculos") {
      if (!coordenadores.length) {
        setErroCoordenacao("Selecione ao menos um coordenador responsável.");
        return;
      }
      body.gestores_ids = coordenadores;
      body.anuencia_colaborador = f.get("anuencia_colaborador") === "on";
    }
    if (tipo === "escalas") {
      body.tipo = tipoEscala();
      body.ciclo = ciclo;
    }
    void salvar(tipo, body);
  };
  const tipoEscala = () => tipo;
  const iniciarModelo = (modelo: string) => {
    if (!dados?.modelos[modelo]) return;
    setEscalaEditando(null);
    setTipo(modelo);
    setNomeEscala(
      `Escala ${modelosEscala.find(([id]) => id === modelo)?.[1] || modelo}`,
    );
    setCiclo(dados.modelos[modelo].map((dia) => ({ ...dia })));
    setOk("");
    setAba("escalas");
  };
  if (!dados)
    return (
      <p role="status" className="text-sm text-muted-foreground">
        Carregando escalas e regras…
      </p>
    );
  return (
    <Tabs value={aba} onValueChange={setAba} className="space-y-4">
      <TabsList
        aria-label="Configuração do ponto"
        className="h-auto max-w-full justify-start overflow-x-auto"
      >
        <TabsTrigger value="vinculos">Colaboradores e vínculos</TabsTrigger>
        {dados.permissoes.dp && (
          <TabsTrigger value="escalas">Escalas</TabsTrigger>
        )}
        <TabsTrigger value="regras">Regras e CCT</TabsTrigger>
        {dados.permissoes.dp && (
          <TabsTrigger value="feriados">Feriados</TabsTrigger>
        )}
      </TabsList>

      {ok && (
        <TransientNotice status="success"><p
          role="status"
          className="text-xs text-emerald-700 dark:text-emerald-300"
        >
          {ok}
        </p></TransientNotice>
      )}
      <TabsContent value="regras" className="space-y-4">
        <div className={box}>
          <h2 className="text-sm font-semibold">
            Regras compartilhadas e versionadas
          </h2>
          <p className="mt-2 max-w-3xl text-xs leading-relaxed text-muted-foreground">
            O DP cadastra o documento aplicável, o grupo e a vigência uma vez.
            Novas versões validadas entram em vigor para os colaboradores do
            grupo, sem refazer escalas a cada mês. Marcações permanecem
            disponíveis mesmo quando a regra aguarda validação.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {dados.regras.map((r) => (
              <span
                key={r.id}
                className="rounded-lg border border-border px-3 py-2 text-[11px]"
              >
                {r.nome} · {r.vigencia_inicio} a{" "}
                {r.vigencia_fim || "sem término informado"} ·{" "}
                {r.status === "VALIDADA"
                  ? "Validada pelo DP"
                  : r.status === "REFERENCIA_INTERNA"
                    ? "Referência interna 2026"
                    : "Rascunho"}
                {dados.permissoes.dp && r.status === "RASCUNHO" && (
                  <button
                    type="button"
                    className="ml-2 font-semibold text-primary"
                    disabled={ocupado}
                    onClick={() => {
                      setOcupado(true);
                      void validarReferenciaPonto(r.id)
                        .then(carregar)
                        .catch(aoErro)
                        .finally(() => setOcupado(false));
                    }}
                  >
                    Validar referência
                  </button>
                )}
              </span>
            ))}
          </div>
          {!dados.permissoes.dp && (
            <p className="mt-3 text-xs text-muted-foreground">
              A configuração é restrita ao DP. Você pode acompanhar as escalas e
              aprovar solicitações da sua equipe.
            </p>
          )}
        </div>
        {dados.permissoes.dp && (
          <>
            <div className={box}>
              <h3 className="text-sm font-semibold">Bases disponíveis</h3>
              <p className="mt-2 text-xs text-muted-foreground">
                A referência interna 2026 foi preparada com os parâmetros da CCT
                2025, conforme orientação da empresa. O documento original e sua
                vigência permanecem identificados.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {dados.bases_cct.map((b) => (
                  <Button
                    variant="outline"
                    size="sm"
                    type="button"
                    key={b.nome}
                    onClick={() => {
                      setBaseCct(b);
                      setParametros(b.parametros);
                    }}
                  >
                    {b.nome}
                  </Button>
                ))}
              </div>
            </div>
            <form
              key={baseCct?.nome || "nova"}
              onSubmit={(e) => enviar(e, "regras")}
              className={box}
            >
              <h3 className="text-sm font-semibold">
                Cadastrar versão da regra
              </h3>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Grupo de regras
                  </FieldLabel>
                  <Input
                    name="grupo_codigo"
                    defaultValue={baseCct?.grupo_codigo || ""}
                    required
                    minLength={3}
                    placeholder="Ex.: SINEATA-FENASCON"
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Nome / versão
                  </FieldLabel>
                  <Input
                    name="nome"
                    defaultValue={baseCct?.nome || ""}
                    required
                    minLength={3}
                    placeholder="CCT e ano de referência"
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Início de vigência
                  </FieldLabel>
                  <Input
                    type="date"
                    name="vigencia_inicio"
                    defaultValue={baseCct?.vigencia_inicio || ""}
                    required
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Fim de vigência
                  </FieldLabel>
                  <Input
                    type="date"
                    name="vigencia_fim"
                    defaultValue={baseCct?.vigencia_fim || ""}
                  />
                </Field>
                <Field className="gap-1.5 sm:col-span-2 xl:col-span-4">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Documento e enquadramento aplicável
                  </FieldLabel>
                  <Input
                    name="fonte_documento"
                    defaultValue={baseCct?.fonte_documento || ""}
                    required
                    minLength={5}
                    placeholder="Identificação da CCT/ACT, cláusulas e enquadramento do grupo"
                  />
                </Field>
                <Tabs
                  defaultValue="jornada"
                  className="sm:col-span-2 xl:col-span-4"
                >
                  <TabsList
                    aria-label="Categorias de regras"
                    className="h-auto max-w-full justify-start overflow-x-auto"
                  >
                    {[
                      ["jornada", "Jornada e intervalos"],
                      ["banco", "Banco de horas"],
                      ["noturno", "Adicional noturno"],
                      ["sobreaviso", "Sobreaviso"],
                      ["extras", "Horas extras"],
                      ["abrangencia", "Escala e abrangência"],
                    ].map(([id, nome]) => (
                      <TabsTrigger key={id} value={id}>
                        {nome}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                  {[
                    "jornada",
                    "banco",
                    "noturno",
                    "sobreaviso",
                    "extras",
                    "abrangencia",
                  ].map((grupo) => (
                    <TabsContent
                      key={grupo}
                      value={grupo}
                      className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
                    >
                      {Object.entries(parametros)
                        .filter(([key]) => {
                          const categoria =
                            key.startsWith("banco_") || key === "banco_horas"
                              ? "banco"
                              : key.startsWith("sobreaviso_")
                                ? "sobreaviso"
                                : key.includes("noturn")
                                  ? "noturno"
                                  : key.startsWith("extra_") ||
                                      key === "dsr_extras_percentual"
                                    ? "extras"
                                    : [
                                          "ufs_abrangencia",
                                          "antecedencia_escala_dias",
                                        ].includes(key)
                                      ? "abrangencia"
                                      : "jornada";
                          return categoria === grupo;
                        })
                        .map(([key, value]) => (
                          <Field key={key} className="gap-1.5">
                            <FieldLabel className="text-xs text-muted-foreground">
                              {labels[key] || key}
                            </FieldLabel>
                            {typeof value === "boolean" ? (
                              <label className="flex h-9 items-center gap-2 text-xs text-foreground">
                                <input
                                  type="checkbox"
                                  checked={value}
                                  onChange={(e) =>
                                    setParametros((p) => ({
                                      ...p,
                                      [key]: e.target.checked,
                                    }))
                                  }
                                  className="h-4 w-4 accent-primary"
                                />
                                Ativar
                              </label>
                            ) : (
                              <Input
                                type={
                                  typeof value === "number"
                                    ? "number"
                                    : /^\d{2}:\d{2}$/.test(String(value))
                                      ? "time"
                                      : "text"
                                }
                                min={0}
                                step={
                                  typeof value === "number" ? "any" : undefined
                                }
                                value={String(value)}
                                onChange={(e) =>
                                  setParametros((p) => ({
                                    ...p,
                                    [key]:
                                      typeof value === "number"
                                        ? Number(e.target.value)
                                        : e.target.value,
                                  }))
                                }
                              />
                            )}
                          </Field>
                        ))}
                    </TabsContent>
                  ))}
                </Tabs>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <label className="flex max-w-2xl items-start gap-2 text-xs text-muted-foreground">
                  <input
                    type="checkbox"
                    name="validar"
                    className="mt-0.5 h-4 w-4 accent-primary"
                  />
                  Valido o enquadramento e as regras para este grupo conforme o
                  documento informado. Sem validação, esta versão ficará em
                  rascunho.
                </label>
                <Button disabled={ocupado}>Salvar versão</Button>
              </div>
            </form>
          </>
        )}
      </TabsContent>
      {!dados.permissoes.dp && (
        <TabsContent
          value="vinculos"
          forceMount
          className="space-y-4 data-[state=inactive]:hidden"
        >
          <section className={box}>
            <h3 className="text-sm font-semibold">Vínculos cadastrados</h3>
            <div className="mt-3 divide-y divide-border">
              {dados.vinculos.map((v) => (
                <div
                  key={v.id}
                  className="flex flex-wrap justify-between gap-2 py-3 text-xs"
                >
                  <span>
                    {dados.equipe.find((u) => u.id === v.user_id)
                      ?.nome_completo || "Colaborador"}{" "}
                    ·{" "}
                    {dados.escalas.find((e) => e.id === v.escala_id)?.nome ||
                      "Escala"}
                  </span>
                  <span className="text-muted-foreground">
                    Desde {v.vigencia_inicio} · {v.fuso_horario}
                    {" · Coordenadores: "}
                    {(v.gestores_ids || [v.gestor_id])
                      .filter(Boolean)
                      .map(
                        (id: string) =>
                          dados.gestores.find((g) => g.id === id)
                            ?.nome_completo || "Responsável vinculado",
                      )
                      .join(", ")}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </TabsContent>
      )}
      {dados.permissoes.dp && (
        <>
          <TabsContent value="escalas" className="space-y-4">
            <section className={box}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Escalas cadastradas</h3>
                <span className="text-[11px] text-muted-foreground">Edite horários e intervalos sem perder os vínculos.</span>
              </div>
              <div className="mt-3 divide-y divide-border">
                {dados.escalas.map((escala: any) => (
                  <div key={escala.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                    <span><strong>{escala.nome}</strong><span className="ml-2 text-muted-foreground">{escala.tipo}</span></span>
                    <Button type="button" variant="outline" size="sm" onClick={() => { setEscalaEditando(escala.id); setNomeEscala(escala.nome); setTipo(escala.tipo); setCiclo(JSON.parse(escala.ciclo_json || "[]")); setAba("escalas"); }}>Editar horários</Button>
                  </div>
                ))}
                {!dados.escalas.length && <p className="py-2 text-xs text-muted-foreground">Nenhuma escala cadastrada.</p>}
              </div>
            </section>
            <form key={escalaEditando || "nova-escala"} onSubmit={(e) => enviar(e, "escalas")} className={box}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">{escalaEditando ? "Editar escala recorrente" : "Escala recorrente"}</h3>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setAba("vinculos")}
                >
                  Voltar ao vínculo
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Confira o nome, os horários e os intervalos do modelo antes de
                salvar.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Nome
                  </FieldLabel>
                  <Input
                    name="nome"
                    value={nomeEscala}
                    onChange={(e) => setNomeEscala(e.target.value)}
                    required
                    minLength={3}
                    placeholder="Nome da escala"
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Modelo
                  </FieldLabel>
                  <Select
                    value={tipo}
                    onValueChange={(valor) => {
                      setTipo(valor);
                      setCiclo(
                        dados.modelos[valor].map((d) => ({ ...d })),
                      );
                    }}
                  >
                    <SelectTrigger aria-label="Modelo">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {modelosEscala.map(([id, nome]) => (
                        <SelectItem key={id} value={id}>
                          {nome}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              {tipo === "5X2" && ciclo.length === 7 ? (
                <div className="mt-4 space-y-4">
                  <AvailabilityScheduler
                    value={semanaEscala}
                    step={30}
                    onChange={(semana) =>
                      setCiclo((atual) => cicloDaSemana(semana, atual))
                    }
                    labels={{
                      toggleDay: "Ativar ou desativar {day}",
                      unavailable: "Folga",
                      addTime: "Adicionar horário",
                      addRange: "Adicionar horário a {day}",
                      remove: "Remover",
                      removeRange: "Remover horário",
                      copyTimes: "Copiar horários",
                      copyDay: "Copiar horários de {day}",
                      copyTo: "Copiar para",
                      everyDay: "Todos os dias",
                      apply: "Aplicar",
                    }}
                  />
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                    {ciclo.map((dia, indice) =>
                      dia.tipo === "FOLGA" ? null : (
                        <Field key={indice} className="gap-1">
                          <FieldLabel className="text-[11px] text-muted-foreground">
                            Intervalo · dia {indice + 1}
                          </FieldLabel>
                          <Input
                            aria-label={`Intervalo do dia ${indice + 1}`}
                            type="number"
                            min={0}
                            value={String(dia.intervalo_min ?? 0)}
                            onChange={(evento) =>
                              setCiclo((atual) =>
                                atual.map((item, itemIndice) =>
                                  itemIndice === indice
                                    ? {
                                        ...item,
                                        intervalo_min: Number(
                                          evento.target.value,
                                        ),
                                      }
                                    : item,
                                ),
                              )
                            }
                          />
                        </Field>
                      ),
                    )}
                  </div>
                </div>
              ) : (
              <div className="mt-4 space-y-2">
                {ciclo.map((dia, indice) => (
                  <div
                    key={indice}
                    className="grid items-center gap-2 rounded-lg border border-border p-2 sm:grid-cols-[70px_1fr_1fr_1fr_1fr]"
                  >
                    <span className="text-xs font-medium">Dia {indice + 1}</span>
                    <Field className="gap-1">
                      <FieldLabel className="text-[11px] text-muted-foreground">
                        Situação
                      </FieldLabel>
                      <Select
                        value={dia.tipo}
                        onValueChange={(valor) =>
                          setCiclo((c) =>
                            c.map((d, i) =>
                              i === indice
                                ? {
                                    ...d,
                                    tipo: valor,
                                    entrada: d.entrada || "08:00",
                                    saida: d.saida || "18:00",
                                    intervalo_min: d.intervalo_min || 0,
                                  }
                                : d,
                            ),
                          )
                        }
                      >
                        <SelectTrigger aria-label={`Situação do dia ${indice + 1}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="TRABALHO">Trabalho</SelectItem>
                          <SelectItem value="FOLGA">Folga</SelectItem>
                          <SelectItem value="SOBREAVISO">Sobreaviso</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    {["entrada", "saida", "intervalo_min"].map((key) => (
                      <Field key={key} className="gap-1">
                        <FieldLabel className="text-[11px] text-muted-foreground">
                          {key === "intervalo_min"
                            ? "Intervalo (min)"
                            : key === "entrada"
                              ? "Entrada"
                              : "Saída"}
                        </FieldLabel>
                        <Input
                          aria-label={`${key} do dia ${indice + 1}`}
                          type={key === "intervalo_min" ? "number" : "time"}
                          min={0}
                          value={String((dia as any)[key] ?? "")}
                          disabled={dia.tipo === "FOLGA"}
                          onChange={(e) =>
                            setCiclo((c) =>
                              c.map((d, i) =>
                                i === indice
                                  ? {
                                      ...d,
                                      [key]:
                                        key === "intervalo_min"
                                          ? Number(e.target.value)
                                          : e.target.value,
                                    }
                                  : d,
                              ),
                            )
                          }
                        />
                      </Field>
                    ))}
                  </div>
                ))}
              </div>
              )}
              <div className="mt-3 flex justify-between gap-2">
                {tipo === "ROTATIVA" && (
                  <Button
                    variant="outline"
                    type="button"
                    onClick={() => setCiclo((c) => [...c, { tipo: "FOLGA" }])}
                    disabled={ciclo.length >= 62}
                  >
                    Adicionar dia ao ciclo
                  </Button>
                )}
                <Button disabled={ocupado}>{escalaEditando ? "Salvar alterações" : "Salvar escala"}</Button>
              </div>
              <p className="mt-3 text-[11px] text-muted-foreground">
                O ciclo se repete a partir da data-base do vínculo. Turnos que
                terminam em horário menor que a entrada atravessam a meia-noite.
              </p>
            </form>
          </TabsContent>
          <TabsContent
            value="vinculos"
            forceMount
            className="space-y-4 data-[state=inactive]:hidden"
          >
            <form key={vinculoEditando?.id || "novo-vinculo"} onSubmit={(e) => enviar(e, "vinculos")} className={box}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">
                  {vinculoEditando ? "Editar vínculo, regra e escala do colaborador" : "Vincular colaborador à escala e ao grupo"}
                </h3>
                {vinculoEditando && <Button type="button" variant="ghost" size="sm" onClick={() => { setVinculoEditando(null); setColaboradorSelecionado(""); setEscalaSelecionada(""); setCoordenadores([]); }}>Cancelar edição</Button>}
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Colaborador
                  </FieldLabel>
                  <Select
                    required
                    name="user_id"
                    value={colaboradorSelecionado}
                    onValueChange={(valor) => {
                      setColaboradorSelecionado(valor);
                      setCoordenadores((ids) =>
                        ids.filter((id) => id !== valor),
                      );
                    }}
                  >
                    <SelectTrigger aria-label="Colaborador">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {dados.equipe.filter((u) => Boolean(u.id)).map((u) => (
                        <SelectItem value={u.id} key={u.id}>
                          {u.nome_completo}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Escala
                  </FieldLabel>
                  <Select
                    required
                    name="escala_id"
                    value={escalaSelecionada}
                    onValueChange={(valor) => {
                      if (valor.startsWith("modelo:"))
                        iniciarModelo(valor.slice(7));
                      else setEscalaSelecionada(valor);
                    }}
                  >
                    <SelectTrigger aria-label="Escala">
                      <SelectValue
                        placeholder={
                          dados.escalas.length
                            ? "Selecione uma escala"
                            : "Escolha um modelo para cadastrar"
                        }
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {dados.escalas.length > 0 && (
                        <SelectGroup>
                          <SelectLabel>Escalas cadastradas</SelectLabel>
                          {dados.escalas.filter((e) => Boolean(e.id)).map((e) => (
                            <SelectItem value={e.id} key={e.id}>
                              {e.nome}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      )}
                      <SelectGroup>
                        <SelectLabel>Cadastrar a partir de um modelo</SelectLabel>
                        {modelosEscala.map(([id, nome]) => (
                          <SelectItem key={id} value={`modelo:${id}`}>
                            {nome} · criar escala
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                  {!dados.escalas.length && (
                    <span className="block pt-1 text-[11px] leading-relaxed text-muted-foreground">
                      Nenhuma escala cadastrada. Escolha um modelo, confira os
                      horários e salve para continuar.
                    </span>
                  )}
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Regra validada do grupo
                  </FieldLabel>
                  <Select required name="regra_id" defaultValue={vinculoEditando?.regra_id || undefined}>
                    <SelectTrigger aria-label="Regra validada do grupo">
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {dados.regras
                        .filter(
                          (r) =>
                            Boolean(r.id) &&
                            ["VALIDADA", "REFERENCIA_INTERNA"].includes(r.status),
                        )
                        .map((r) => (
                          <SelectItem value={r.id} key={r.id}>
                            {r.nome}
                          </SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
                </Field>
                <fieldset
                  className="space-y-2 rounded-lg border border-border p-3 sm:col-span-2 xl:col-span-3"
                  aria-describedby="ajuda-coordenadores-ponto"
                >
                  <legend className="px-1 text-xs font-medium">
                    Coordenadores responsáveis
                  </legend>
                  <p
                    id="ajuda-coordenadores-ponto"
                    className="text-[11px] text-muted-foreground"
                  >
                    Selecione um ou mais responsáveis. Gestor Master, Admin e
                    Contabilidade podem atuar juntos na coordenação.
                  </p>
                  <div className="grid max-h-56 gap-2 overflow-y-auto sm:grid-cols-2 xl:grid-cols-3">
                    {dados.gestores
                      .filter((g) => g.id !== colaboradorSelecionado)
                      .map((g) => (
                        <label
                          key={g.id}
                          className={`flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-xs ${coordenadores.includes(g.id) ? "border-primary/40 bg-primary/5" : "border-border"}`}
                        >
                          <input
                            type="checkbox"
                            name="gestores_ids"
                            value={g.id}
                            checked={coordenadores.includes(g.id)}
                            onChange={(e) => {
                              setCoordenadores((ids) =>
                                e.target.checked
                                  ? [...ids, g.id]
                                  : ids.filter((id) => id !== g.id),
                              );
                              setErroCoordenacao("");
                            }}
                            className="mt-0.5 h-4 w-4 accent-primary"
                          />
                          <span>
                            <span className="block font-medium">
                              {g.nome_completo}
                            </span>
                            <span className="mt-1 block text-[11px] text-muted-foreground">
                              {g.perfis?.join(" · ") || "Coordenador"}
                            </span>
                          </span>
                        </label>
                      ))}
                  </div>
                  {!dados.gestores.filter(
                    (g) => g.id !== colaboradorSelecionado,
                  ).length && (
                    <p className="text-xs text-muted-foreground">
                      Nenhum outro responsável ativo disponível.
                    </p>
                  )}
                  <p className="text-[11px] text-muted-foreground">
                    {coordenadores.length} responsável(is) selecionado(s)
                  </p>
                  {erroCoordenacao && (
                    <TransientNotice status="error"><p role="alert" className="text-xs text-destructive">
                      {erroCoordenacao}
                    </p></TransientNotice>
                  )}
                </fieldset>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Data-base (dia 1 do ciclo)
                  </FieldLabel>
                  <Input
                    type="date"
                    required
                    name="data_base"
                    defaultValue={vinculoEditando?.data_base || ""}
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Início do vínculo
                  </FieldLabel>
                  <Input
                    type="date"
                    required
                    name="vigencia_inicio"
                    defaultValue={vinculoEditando?.vigencia_inicio || ""}
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Escala comunicada em
                  </FieldLabel>
                  <Input
                    type="date"
                    required
                    name="comunicada_em"
                    defaultValue={vinculoEditando?.comunicada_em || ""}
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Justificativa de força maior (se necessária)
                  </FieldLabel>
                  <Input
                    name="justificativa_escala"
                    defaultValue={vinculoEditando?.justificativa_escala || ""}
                  />
                </Field>
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" name="anuencia_colaborador" className="h-4 w-4 accent-primary" />
                  Anuência do colaborador em alteração excepcional
                </label>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Fuso da jornada
                  </FieldLabel>
                  <Select
                    required
                    name="fuso_horario"
                    defaultValue={vinculoEditando?.fuso_horario || "America/Cuiaba"}
                  >
                    <SelectTrigger aria-label="Fuso da jornada">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="America/Cuiaba">Cuiabá (MT)</SelectItem>
                      <SelectItem value="America/Sao_Paulo">
                        Brasília / São Paulo
                      </SelectItem>
                      <SelectItem value="America/Manaus">Manaus</SelectItem>
                      <SelectItem value="America/Rio_Branco">Rio Branco</SelectItem>
                      <SelectItem value="America/Recife">Recife</SelectItem>
                      <SelectItem value="America/Belem">Belém</SelectItem>
                      <SelectItem value="America/Campo_Grande">Campo Grande</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
              </div>
              <div className="mt-4 flex justify-end">
                <Button disabled={ocupado}>Salvar vínculo</Button>
              </div>
            </form>
            <section className={box}>
              <h3 className="text-sm font-semibold">Vínculos cadastrados</h3>
              <div className="mt-3 divide-y divide-border">
                {dados.vinculos.map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap justify-between gap-2 py-3 text-xs"
                  >
                    <span>
                      {dados.equipe.find((u) => u.id === v.user_id)
                        ?.nome_completo || "Colaborador"}{" "}
                      ·{" "}
                      {dados.escalas.find((e) => e.id === v.escala_id)?.nome ||
                        "Escala"}
                    </span>
                    <span className="text-muted-foreground">
                      Desde {v.vigencia_inicio} · {v.fuso_horario}
                      {" · Coordenadores: "}
                      {(v.gestores_ids || [v.gestor_id])
                        .filter(Boolean)
                        .map(
                          (id: string) =>
                            dados.gestores.find((g) => g.id === id)
                              ?.nome_completo || "Responsável vinculado",
                        )
                        .join(", ")}
                    </span>
                    {dados.permissoes.dp && <Button type="button" variant="outline" size="sm" onClick={() => { setVinculoEditando(v); setColaboradorSelecionado(v.user_id); setEscalaSelecionada(v.escala_id); setCoordenadores(v.gestores_ids || (v.gestor_id ? [v.gestor_id] : [])); setAba("vinculos"); }}>Editar</Button>}
                  </div>
                ))}
              </div>
            </section>
          </TabsContent>
          <TabsContent value="feriados">
            <form onSubmit={(e) => enviar(e, "feriados")} className={box}>
              <h3 className="text-sm font-semibold">Calendário de feriados</h3>
              <p className="mt-2 text-xs text-muted-foreground">
                Feriados nacionais fixos já estão cadastrados. Inclua datas
                estaduais, municipais e móveis conforme o local de trabalho.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Data
                  </FieldLabel>
                  <Input type="date" name="data" required />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Nome
                  </FieldLabel>
                  <Input name="nome" required minLength={3} />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    UF (vazio: nacional)
                  </FieldLabel>
                  <Input
                    name="uf"
                    maxLength={2}
                    placeholder="MT"
                  />
                </Field>
                <Field className="gap-1.5">
                  <FieldLabel className="text-xs text-muted-foreground">
                    Município (opcional)
                  </FieldLabel>
                  <Input name="municipio" />
                </Field>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-2 text-xs text-muted-foreground">
                  <input type="checkbox" name="recorrente_anual" className="h-4 w-4 accent-primary" />
                  Repetir nesta data nos próximos anos
                </label>
                <Button disabled={ocupado}>Salvar feriado</Button>
              </div>
              <div className="mt-3 flex max-h-40 flex-wrap gap-2 overflow-auto">
                {dados.feriados.map((f) => (
                  <span
                    key={f.id}
                    className="rounded border border-border px-2 py-1 text-[11px] text-muted-foreground"
                  >
                    {f.nome} · {f.data.slice(5).split("-").reverse().join("/")}{" "}
                    · {f.municipio || f.uf || "Nacional"}
                  </span>
                ))}
              </div>
            </form>
          </TabsContent>
        </>
      )}
    </Tabs>
  );
}
