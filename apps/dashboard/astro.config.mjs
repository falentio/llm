// @ts-check
import { defineConfig } from "astro/config";

function getPort() {
  const port = Number(process.env.PORT);
  if (isNaN(port)) return 3000;
  return port;
}

// https://astro.build/config
export default defineConfig({
  vite: {
    server: {
      port: getPort(),
    },
  },
});
