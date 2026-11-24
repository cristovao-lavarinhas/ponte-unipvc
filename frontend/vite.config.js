import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Em desenvolvimento, /api é reencaminhado para o backend local, por isso o frontend
// e a API parecem estar no mesmo endereço (sem problemas de CORS).
// O Socket.IO liga-se diretamente ao backend: passar o WebSocket pelo proxy do Vite
// enchia o terminal de erros ECONNABORTED sempre que a ligação era refeita.
const API_LOCAL = process.env.API_LOCAL || "http://localhost:4000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __SOCKET_LOCAL__: JSON.stringify(API_LOCAL),
  },
  server: {
    port: 5173,
    proxy: {
      "/api": API_LOCAL,
    },
  },
});
