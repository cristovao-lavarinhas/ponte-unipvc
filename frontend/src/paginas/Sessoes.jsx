import { Link } from "react-router";
import { CalendarClock, Hammer, ListOrdered, MessagesSquare, ShieldCheck } from "lucide-react";
import { Cartao, Etiqueta, classesBotao } from "../componentes/ui";

const PASSOS = [
  {
    icone: CalendarClock,
    titulo: "Um mentor marca uma sessão",
    texto: "Com dia, hora e tema, por exemplo «Como é o 1.º ano de Engenharia Informática?».",
  },
  {
    icone: ListOrdered,
    titulo: "Os candidatos enviam perguntas e votam",
    texto: "A fila ordena-se pelos votos, para as dúvidas mais comuns serem respondidas primeiro.",
  },
  {
    icone: MessagesSquare,
    titulo: "O mentor responde em direto",
    texto: "Marca a pergunta atual, passa à seguinte e todos acompanham sem recarregar a página.",
  },
  {
    icone: ShieldCheck,
    titulo: "Tudo público e moderado",
    texto: "Como no resto da plataforma, não há conversas privadas e as perguntas podem ser denunciadas.",
  },
];

// Funcionalidade prevista; por agora a página só explica o que vai ser.
export default function Sessoes() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <Etiqueta cor="laranja">
        <Hammer className="size-3.5" aria-hidden />
        Em desenvolvimento
      </Etiqueta>
      <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">Sessões ao vivo</h1>
      <p className="mt-3 max-w-2xl text-lg text-slate-600">
        Em breve vais poder participar em sessões de perguntas e respostas com mentores, à hora marcada. Ainda
        estamos a construir esta parte da plataforma.
      </p>

      <h2 className="mt-10 text-lg font-semibold text-slate-900">Como vão funcionar</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {PASSOS.map(({ icone: Icone, titulo, texto }) => (
          <Cartao key={titulo} className="p-5">
            <span className="flex size-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
              <Icone className="size-5" aria-hidden />
            </span>
            <h3 className="mt-3 font-semibold text-slate-900">{titulo}</h3>
            <p className="mt-1 text-sm text-slate-600">{texto}</p>
          </Cartao>
        ))}
      </div>

      <Cartao className="mt-8 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-slate-900">Tens uma dúvida agora?</p>
          <p className="text-sm text-slate-600">Pergunta já na página do curso: os mentores respondem lá.</p>
        </div>
        <Link to="/#cursos" className={classesBotao("primario", "shrink-0")}>
          Ver cursos
        </Link>
      </Cartao>
    </div>
  );
}
