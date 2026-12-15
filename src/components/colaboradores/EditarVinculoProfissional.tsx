import { useState, type FormEvent } from "react";
import { Save, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TransientNotice } from "@/components/ui/transient-notice";
import type { ColaboradorGestao } from "@/lib/colaborador-api";
import { AvisoGestao } from "./ComponentesColaboradores";
import {
  Campo,
  departamentoLegado,
  funcaoLegada,
  opcoesDepartamento,
  opcoesFuncao,
} from "./FormularioColaborador";

export function EditarVinculoProfissional({
  perfil,
  salvando,
  erro,
  onCancel,
  onSave,
}: {
  perfil: ColaboradorGestao;
  salvando: boolean;
  erro: string;
  onCancel: () => void;
  onSave: (values: Record<string, unknown>) => Promise<void>;
}) {
  const [departamento, setDepartamento] = useState(
    (perfil.departamentos_email || perfil.departamento || "").toUpperCase(),
  );
  const [status, setStatus] = useState(
    String(perfil.status || "ativo").toLowerCase(),
  );
  const [funcao, setFuncao] = useState(
    (perfil.funcao || "").toLocaleUpperCase("pt-BR"),
  );
  const [erros, setErros] = useState<Record<string, string>>({});
  const tripulante =
    departamento === "TRIPULANTE" ||
    perfil.funcoes?.some((f) => f.toLowerCase() === "tripulante");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    const formData = new FormData(event.currentTarget);
    const canac = String(formData.get("canac") || "").trim();
    if (tripulante && !canac) {
      setErros({ canac: "Informe o CANAC do tripulante." });
      return;
    }
    setErros({});
    const values: Record<string, unknown> = {
      departamento: departamento.toUpperCase(),
      departamentos_email: departamento.toUpperCase(),
      data_admissao: String(formData.get("data_admissao") || ""),
      canac,
      status,
    };
    if (funcao.trim() !== (perfil.funcao || "")) {
      values.funcao = funcao.trim().toUpperCase();
      values.funcao_atual = perfil.funcao || "";
    }
    void onSave(values);
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !salvando) onCancel();
      }}
    >
      <DialogContent
        className="rh-dialog"
        onPointerDownOutside={(e) => e.preventDefault()}
      >
        <form onSubmit={submit} noValidate className="rh-form">
          <header className="rh-form-header !py-3 font-light">
            <div className="flex flex-col items-start justify-end">
              <DialogTitle className="!my-[5px] !mr-auto !py-px !text-[18px] !text-left !leading-6 !tracking-[-0.6px]">
                Editar vínculo profissional
              </DialogTitle>
            </div>
            <button
              type="button"
              className="rh-btn rh-icon-btn !px-1 !py-[5px] !border-[rgba(208,2,27,1)]"
              onClick={onCancel}
              disabled={salvando}
              aria-label="Fechar edição do vínculo"
            >
              <X size={18} />
            </button>
          </header>
          <div className="rh-form-body">
            <div className="rh-form-content !py-1.5">
              {erro && (
                <TransientNotice status="error">
                  <AvisoGestao erro>{erro}</AvisoGestao>
                </TransientNotice>
              )}
              <section className="rh-panel">
                <fieldset
                  className="rh-fields !my-[13px] !px-[19px] !py-2.5"
                  disabled={salvando}
                >
                  <Campo nome="departamento" titulo="Departamento">
                    <Select
                      name="departamento"
                      value={departamento || "__NONE__"}
                      onValueChange={(v) =>
                        setDepartamento(v === "__NONE__" ? "" : v.toUpperCase())
                      }
                    >
                      <SelectTrigger id="rh-departamento">
                        <SelectValue placeholder="Selecione o departamento" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__">
                          Selecione o departamento
                        </SelectItem>
                        {opcoesDepartamento(departamento).map((d) => (
                          <SelectItem key={d} value={d} disabled={departamentoLegado(d)}>
                            {departamentoLegado(d) ? `${d} (LEGADO)` : d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Campo>
                  <Campo nome="funcao" titulo="Função">
                    <Select
                      name="funcao"
                      value={funcao || "__NONE__"}
                      onValueChange={(value) => setFuncao(value === "__NONE__" ? "" : value.toLocaleUpperCase("pt-BR"))}
                    >
                      <SelectTrigger id="rh-funcao">
                        <SelectValue placeholder="Selecione a função" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__">Sem função</SelectItem>
                        {opcoesFuncao(funcao).map((item) => (
                          <SelectItem key={item} value={item} disabled={funcaoLegada(item)}>
                            {funcaoLegada(item) ? `${item} (LEGADO)` : item}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Campo>
                  <Campo nome="data_admissao" titulo="Data de admissão">
                    <Input
                      id="rh-data_admissao"
                      name="data_admissao"
                      type="date"
                      defaultValue={perfil.data_admissao?.slice(0, 10) || ""}
                      className="rh-input"
                    />
                  </Campo>
                  <Campo nome="status" titulo="Situação">
                    <Select
                      name="status"
                      value={status}
                      onValueChange={setStatus}
                    >
                      <SelectTrigger id="rh-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ativo">Ativo</SelectItem>
                        <SelectItem value="inativo">Inativo</SelectItem>
                      </SelectContent>
                    </Select>
                  </Campo>
                  <Campo
                    nome="canac"
                    titulo={`CANAC${tripulante ? " *" : ""}`}
                    erro={erros.canac}
                    help="Obrigatório para tripulantes."
                  >
                    <Input
                      id="rh-canac"
                      name="canac"
                      defaultValue={perfil.canac || ""}
                      onChange={(e) => {
                        e.currentTarget.value = e.currentTarget.value.toUpperCase();
                      }}
                      className="rh-input"
                      aria-required={tripulante}
                      aria-invalid={Boolean(erros.canac)}
                      aria-describedby={erros.canac ? "rh-error-canac" : undefined}
                    />
                  </Campo>
                </fieldset>
              </section>
            </div>
          </div>
          <footer className="rh-form-footer !py-[5px]">
            <button
              type="button"
              className="rh-btn"
              onClick={onCancel}
              disabled={salvando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rh-btn rh-btn-primary"
              disabled={salvando}
            >
              <Save size={16} />
              {salvando ? "Salvando..." : "Salvar vínculo"}
            </button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
