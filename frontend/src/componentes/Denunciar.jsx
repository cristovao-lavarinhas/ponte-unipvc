import { useEffect, useId, useState } from "react";
import { CircleCheck, Flag, X } from "lucide-react";
import { api } from "../api/cliente";
import { Botao, classesInput, MensagemErro } from "./ui";
import { MOTIVOS_DENUNCIA } from "../utils/formatar";

const DESCRICOES = {
  spam: "Publicidade, ligações suspeitas ou mensagens repetidas.",
  ofensivo: "Insultos, ataques pessoais ou discriminação.",
  "dados-pessoais": "Telefone, morada, email ou outros contactos.",
  "informacao-falsa": "Informação errada que pode enganar os candidatos.",
  outro: "Explica nos detalhes o que se passa.",
};

const MAX_DETALHES = 500;

// Estado partilhado entre o botão (na linha de ações) e o painel (por baixo, a toda a largura),
// para o formulário não empurrar os outros botões.
export function useDenuncia() {
  const [estado, setEstado] = useState("fechada"); // fechada | aberta | enviada
  const id = useId();
  return {
    estado,
    idPainel: `denuncia-${id}`,
    abrir: () => setEstado("aberta"),
    fechar: () => setEstado("fechada"),
    concluir: () => setEstado("enviada"),
  };
}

export function BotaoDenunciar({ denuncia }) {
  if (denuncia.estado === "enviada") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
        <CircleCheck className="size-3.5 text-emerald-600" aria-hidden />
        Denúncia enviada
      </span>
    );
  }
  const aberta = denuncia.estado === "aberta";
  return (
    <button
      type="button"
      onClick={aberta ? denuncia.fechar : denuncia.abrir}
      aria-expanded={aberta}
      aria-controls={denuncia.idPainel}
      className={`inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium transition-colors ${
        aberta ? "bg-red-50 text-red-700" : "text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      }`}
    >
      <Flag className="size-3.5" aria-hidden />
      Denunciar
    </button>
  );
}

export function PainelDenuncia({ denuncia, caminho, alvo = "conteúdo" }) {
  const [motivo, setMotivo] = useState("spam");
  const [detalhes, setDetalhes] = useState("");
  const [aEnviar, setAEnviar] = useState(false);
  const [erro, setErro] = useState(null);

  // Escape fecha o painel.
  useEffect(() => {
    if (denuncia.estado !== "aberta") return;
    const tecla = (e) => e.key === "Escape" && denuncia.fechar();
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [denuncia]);

  if (denuncia.estado !== "aberta") return null;

  const precisaDetalhes = motivo === "outro" && !detalhes.trim();

  async function enviar(e) {
    e.preventDefault();
    if (precisaDetalhes) return setErro("Escreve nos detalhes o motivo da denúncia.");
    setErro(null);
    setAEnviar(true);
    try {
      await api(`${caminho}/denuncias`, {
        metodo: "POST",
        corpo: { motivo, ...(detalhes.trim() ? { descricao: detalhes.trim() } : {}) },
      });
      denuncia.concluir();
    } catch (err) {
      setErro(err.message);
    } finally {
      setAEnviar(false);
    }
  }

  return (
    <form
      id={denuncia.idPainel}
      onSubmit={enviar}
      className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5"
      aria-label={`Denunciar ${alvo}`}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
          <Flag className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-slate-900">Denunciar {alvo}</p>
          <p className="text-sm text-slate-500">Diz-nos o que está errado. Um moderador vai rever o conteúdo.</p>
        </div>
        <button
          type="button"
          onClick={denuncia.fechar}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          aria-label="Fechar"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <fieldset className="mt-4">
        <legend className="mb-2 text-sm font-semibold text-slate-800">Motivo</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {MOTIVOS_DENUNCIA.map(([valor, texto]) => {
            const escolhido = motivo === valor;
            return (
              <label
                key={valor}
                className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${
                  escolhido
                    ? "border-blue-600 bg-superficie ring-2 ring-blue-600/20"
                    : "border-slate-200 bg-superficie hover:border-slate-300"
                }`}
              >
                <input
                  type="radio"
                  name={`${denuncia.idPainel}-motivo`}
                  value={valor}
                  checked={escolhido}
                  onChange={() => setMotivo(valor)}
                  autoFocus={escolhido}
                  className="mt-0.5 size-4 shrink-0 accent-blue-600"
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">{texto}</span>
                  <span className="block text-xs text-slate-500">{DESCRICOES[valor]}</span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <label className="mt-4 block">
        <span className="mb-1.5 flex items-baseline justify-between text-sm font-semibold text-slate-800">
          <span>
            Detalhes{" "}
            <span className="font-normal text-slate-500">{motivo === "outro" ? "(obrigatório)" : "(opcional)"}</span>
          </span>
          <span className="text-xs font-normal text-slate-400">
            {detalhes.length}/{MAX_DETALHES}
          </span>
        </span>
        <textarea
          value={detalhes}
          onChange={(e) => setDetalhes(e.target.value)}
          maxLength={MAX_DETALHES}
          rows={3}
          placeholder="Ex.: a resposta inclui um número de telemóvel."
          className={`${classesInput} resize-y`}
        />
      </label>

      {erro && (
        <div className="mt-3">
          <MensagemErro>{erro}</MensagemErro>
        </div>
      )}

      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Botao type="button" variante="fantasma" onClick={denuncia.fechar}>
          Cancelar
        </Botao>
        <Botao type="submit" variante="perigo" aCarregar={aEnviar}>
          <Flag className="size-4" aria-hidden />
          Enviar denúncia
        </Botao>
      </div>
    </form>
  );
}
