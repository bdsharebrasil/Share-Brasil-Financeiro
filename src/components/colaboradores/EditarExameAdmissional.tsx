import { useState, type FormEvent } from "react";
import { Save, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { TransientNotice } from "@/components/ui/transient-notice";
import type { ColaboradorGestao } from "@/lib/colaborador-api";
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
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando) return;
    const formData = new FormData(event.currentTarget);
    void onSave({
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
