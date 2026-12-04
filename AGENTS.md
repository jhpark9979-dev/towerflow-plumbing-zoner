<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- All engineering calculations (zoning, FU/DFU, Hunter flow, KS pipe sizing) live as pure functions in src/lib/plumbing.ts with tests in src/test/plumbing.test.ts — keeps the UI thin and the formulas verifiable.
- Drain stack sizing uses project-defined DFU limits per system (single/dual) in DRAIN_LIMITS — adjust there, not in the UI.
- Manual zoning is stored as floor counts per zone (top→bottom); resolveZoneFloors lets the last zone absorb building-height changes and falls back to auto when invalid.
- GitHub Pages is a separate browser-only build (vite.pages.config.ts + pages/index.html + src/pages-main.tsx → dist-pages), deployed by .github/workflows/deploy-pages.yml with BASE_PATH=/<repo>/ — keeps the Lovable build untouched and needs no server.
- The Pages HTML shell keeps an accessible loading status until router.load() completes, with critical styles in public/pages-loading.css and nonblocking external font styles — avoids a blank first paint without changing the Lovable entry.
