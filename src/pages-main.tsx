// Browser-only entry for the GitHub Pages (static) build.
// The Lovable preview keeps using src/start.ts + src/server.ts; this file mounts the
// same route tree in the browser without any server.
import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createRouter } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";

import "./styles.css";
import { routeTree } from "./routeTree.gen";

// Vite's base ("/repo-name/" on a Pages project site) doubles as the router basepath.
const basepath = import.meta.env.BASE_URL.replace(/\/$/, "");

// The root route's shellComponent renders <html>/<body> for server rendering. Mounted inside
// #root that nests <html> in a <div>, and React's event lookup loops forever on every click,
// freezing all inputs. pages/index.html already supplies the document, so drop the shell here.
(routeTree.options as { shellComponent?: unknown }).shellComponent = undefined;

const queryClient = new QueryClient();
const router = createRouter({
  routeTree,
  context: { queryClient },
  scrollRestoration: true,
  ...(basepath ? { basepath } : {}),
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}

const rootElement = document.getElementById("root");
if (rootElement) {
  // Keep the HTML loading screen visible until the initial route is ready.
  router.load().then(() => {
    createRoot(rootElement).render(<RouterProvider router={router} />);
  }).catch(() => {
    const status = rootElement.querySelector(".pages-loading p");
    if (status) status.textContent = "화면을 불러오지 못했습니다. 새로고침해 주세요.";
    rootElement.querySelector(".pages-loading-spinner")?.remove();
  });
}
