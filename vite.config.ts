import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig(({ command }) => {
  const base =
    process.env.APP_BASE_PATH ?? (command === "build" ? "/jobstudy/" : "/");
  return {
    plugins: [react()],
    base,
    server: {
      proxy: {
        [base + "api/"]: {
          target: process.env.API_TARGET ?? "http://127.0.0.1:3100",
          changeOrigin: false,
        },
      },
    },
  };
});
