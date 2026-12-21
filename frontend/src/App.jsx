import { useEffect } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router";
import { MapPinOff } from "lucide-react";
import { SessaoProvider } from "./contexto/Sessao";
import { NotificacoesProvider } from "./contexto/Notificacoes";
import Cabecalho from "./componentes/Cabecalho";
import Rodape from "./componentes/Rodape";
import Notificacoes from "./componentes/Notificacoes";
import { EstadoVazio } from "./componentes/ui";
import Inicio from "./paginas/Inicio";
import Curso from "./paginas/Curso";
import Pergunta from "./paginas/Pergunta";
import Entrar from "./paginas/Entrar";
import Registo from "./paginas/Registo";
import TornarMentor from "./paginas/TornarMentor";
import TornarModerador from "./paginas/TornarModerador";
import VerificarEmail from "./paginas/VerificarEmail";
import Moderacao from "./paginas/Moderacao";
import Sessoes from "./paginas/Sessoes";

// Volta ao topo ao mudar de página (exceto em ligações para secções, ex.: /#como-funciona).
function TopoAoNavegar() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function NaoEncontrada() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <EstadoVazio icone={MapPinOff} titulo="Página não encontrada">
        <Link to="/" className="font-semibold text-blue-700 hover:underline">
          Voltar à página inicial
        </Link>
      </EstadoVazio>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <SessaoProvider>
        <NotificacoesProvider>
          <TopoAoNavegar />
          <div className="flex min-h-screen flex-col">
            <Cabecalho />
            <main className="flex-1">
              <Routes>
                <Route path="/" element={<Inicio />} />
                <Route path="/cursos/:slug" element={<Curso />} />
                <Route path="/perguntas/:id" element={<Pergunta />} />
                <Route path="/entrar" element={<Entrar />} />
                <Route path="/registo" element={<Registo />} />
                <Route path="/mentor" element={<TornarMentor />} />
                <Route path="/moderador" element={<TornarModerador />} />
                <Route path="/verificar-email" element={<VerificarEmail />} />
                <Route path="/sessoes" element={<Sessoes />} />
                <Route path="/moderacao" element={<Moderacao />} />
                <Route path="*" element={<NaoEncontrada />} />
              </Routes>
            </main>
            <Rodape />
          </div>
          <Notificacoes />
        </NotificacoesProvider>
      </SessaoProvider>
    </BrowserRouter>
  );
}
