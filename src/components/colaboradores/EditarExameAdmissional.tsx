import { useEffect, useState, type FormEvent } from "react";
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
import {
  buscarEmpresasMedicinaTrabalho,
  type ColaboradorGestao,
  type EmpresaMedicinaTrabalho,
} from "@/lib/colaborador-api";
import { AvisoGestao } from "./ComponentesColaboradores";
import { Campo } from "./FormularioColaborador";

export function EditarExameAdmissional({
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
  const [empresas, setEmpresas] = useState<EmpresaMedicinaTrabalho[]>([]);
  const [realizado, setRealizado] = useState(Boolean(perfil.exame_admissional_realizado));
  const [empresaId, setEmpresaId] = useState("");

  useEffect(() => {
    void buscarEmpresasMedicinaTrabalho()
      .then((items) => {
        setEmpresas(items);
        const atual = items.find(
          (item) => item.nome.toLowerCase() === (perfil.exame_admissional_empresa || "").toLowerCase(),
        );
        if (atual) setEmpresaId(atual.id);
      })
      .catch(() => setEmpresas([]));
  }, [perfil.exame_admissional_empresa]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    const formData = new FormData(event.currentTarget);
    const empresa = empresas.find((item) => item.id === empresaId);
    void onSave({
      exame_admissional_realizado: realizado,
      exame_admissional_data: String(formData.get("exame_admissional_data") || ""),
      exame_admissional_local: String(formData.get("exame_admissional_local") || ""),
      exame_admissional_empresa: empresa?.nome || "",
      exame_admissional_prazo: String(formData.get("exame_admissional_prazo") || ""),
    });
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
                Editar exame admissional
              </DialogTitle>
            </div>
            <button
              type="button"
              className="rh-btn rh-icon-btn !px-1 !py-[5px] !border-[rgba(208,2,27,1)]"
              onClick={onCancel}
              disabled={salvando}
              aria-label="Fechar edição do exame admissional"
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
                  <Campo nome="exame_admissional_realizado" titulo="Situação do exame">
                    <Select
                      name="exame_admissional_realizado"
                      value={realizado ? "1" : "0"}
                      onValueChange={(value) => setRealizado(value === "1")}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Exame pendente</SelectItem>
                        <SelectItem value="1">Exame realizado e concluído</SelectItem>
                      </SelectContent>
                    </Select>
                  </Campo>
                  <Campo nome="exame_admissional_data" titulo="Data do exame">
                    <Input
                      id="rh-exame_admissional_data"
                      name="exame_admissional_data"
                      type="date"
                      defaultValue={perfil.exame_admissional_data?.slice(0, 10) || ""}
                      className="rh-input"
                    />
                  </Campo>
                  <Campo nome="exame_admissional_local" titulo="Local do exame">
                    <Input
                      id="rh-exame_admissional_local"
                      name="exame_admissional_local"
                      defaultValue={perfil.exame_admissional_local || ""}
                      className="rh-input"
                      placeholder="Nome da clínica ou endereço"
                    />
                  </Campo>
                  <Campo nome="exame_admissional_empresa" titulo="Empresa responsável">
                    <Select
                      name="empresa_medicina_trabalho_id"
                      value={empresaId || "__NONE__"}
                      onValueChange={(value) => setEmpresaId(value === "__NONE__" ? "" : value)}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione a empresa" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__NONE__">Selecione a empresa</SelectItem>
                        {empresas.map((empresa) => (
                          <SelectItem key={empresa.id} value={empresa.id}>
                            {empresa.nome.toUpperCase()} · {empresa.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Campo>
                  <Campo
                    nome="exame_admissional_prazo"
                    titulo="Prazo para realizar"
                    help="Informe quando o colaborador deve realizar o exame."
                  >
                    <Input
                      id="rh-exame_admissional_prazo"
                      name="exame_admissional_prazo"
                      type="date"
                      defaultValue={perfil.exame_admissional_prazo?.slice(0, 10) || ""}
                      className="rh-input"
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
              {salvando ? "Salvando..." : "Salvar exame"}
            </button>
          </footer>
        </form>
      </DialogContent>
    </Dialog>
  );
}
