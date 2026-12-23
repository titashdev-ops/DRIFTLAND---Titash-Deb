# DRIFTLANDS

Interactive portfolio world of **Titash Deb**, AI-native product builder (`titashdev@gmail.com`).

## Stack

- **UI**: React 19, TypeScript, Tailwind CSS v4
- **3D & Motion**: Three.js (`@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`), Lenis, GSAP ScrollTrigger, Motion
- **Mini-games**: HTML5 2D Canvas (`SignalStormGame`, `SchemaGuardianGame`) + WebAudio synthesis
- **Build & Tooling**: Vite 8, Bun / Node (`node:test`)

## Scripts

```bash
bun install      # install dependencies
bun run dev      # start local dev server on port 3000
bun run build    # build production bundle into dist/
bun run lint     # run TypeScript typecheck (tsc --noEmit)
bun test         # run unit test suite
```

## Deploy

Configured for static deployment on Vercel with security headers in `vercel.json` and canonical origin defined via `PRODUCTION_URL` in `src/data/world.ts`, `index.html`, `public/robots.txt`, and `public/sitemap.xml`.

```bash
vercel deploy --prod
```
