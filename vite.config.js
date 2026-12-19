import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Panggilan gRPC-Web (/rpc) diteruskan ke backend, sehingga cookie login tetap satu alamat.
const proxy = { "/rpc": "http://127.0.0.1:8010" };

export default defineConfig({
  plugins: [react()],
  server: { port: 5180, strictPort: true, proxy },
  preview: { proxy },
});
