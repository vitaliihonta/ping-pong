import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { tsconfigPaths: true },
  server: {
    strictPort: true,
    proxy: {
      "/api": {
        target: `http://localhost:${process.env.PORT ?? 3000}`,
      },
    },
  },
});
