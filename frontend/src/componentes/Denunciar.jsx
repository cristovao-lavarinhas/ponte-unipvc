import { useState } from "react";
import { Flag } from "lucide-react";
import { api } from "../api/cliente";
import { Botao, classesInput, MensagemErro } from "./ui";

const MOTIVOS = [
  ["spam", "Spam ou publicidade"],
  ["ofensivo", "Linguagem ofensiva"],
  ["dados-pessoais", "Contém dados pessoais (telefone, morada…)"],
  ["informacao-falsa", "Informação falsa"],
  ["outro", "Outro motivo"],
];

// Ligação "Denunciar" que abre um pequeno formulário no próprio sítio.
export default function Denunciar({ caminho }) {
  const [aberto, setAberto] = useState(false);
  const [motivo, setMotivo] = useState("spam");
  const [descricao, setDescricao] = useState("");
  const [estado, setEstado] = useState(null);

  async function enviar(e) {
    e.preventDefault();
    setEstado("a enviar");
    try {
      await api(`${caminho}/denuncias`, {
        metodo: "POST",
        corpo: { motivo, ...(descricao.trim() ? { descricao: descricao.trim() } : {}) },
      });
      setEstado("enviada");
    } catch (err) {
      setEstado({ erro: err.message });
    }
  }

  if (estado === "enviada") {
    return <span className="text-xs font-medium text-slate-500">Denúncia enviada. Obrigado.</span>;
  }

  if (!aberto) {
    return (
      <button
        onClick={() => setAberto(true)}
        className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-700"
      >
        <Flag className="size-3.5" aria-hidden />
        Denunciar
      </button>
    );
  }

  return (
    <form onSubmit={enviar} className="mt-3 w-full space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <p className="text-sm font-semibold text-slate-800">Porque estás a denunciar?</p>
      <select value={motivo} onChange={(e) => setMotivo(e.target.value)} className={classesInput}>
        {MOTIVOS.map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </select>
      <textarea
        value={descricao}
        onChange={(e) => setDescricao(e.target.value)}
        maxLength={500}
        rows={2}
        placeholder="Detalhes (opcional)"
        className={classesInput}
      />
      <MensagemErro>{estado?.erro}</MensagemErro>
      <div className="flex gap-2">
        <Botao type="submit" aCarregar={estado === "a enviar"} className="py-2">
          Enviar denúncia
        </Botao>
        <Botao type="button" variante="fantasma" className="py-2" onClick={() => setAberto(false)}>
          Cancelar
        </Botao>
      </div>
    </form>
  );
}
