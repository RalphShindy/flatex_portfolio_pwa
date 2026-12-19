# Flatex Portfolio

Vue 3, TypeScript, Tailwind CSS, and Vite port of the local Flatex portfolio tracker.

## Development

```bash
npm install
npm run dev
```

## Validation

```bash
npm run type-check
npm run build
```

The app stores data in browser `localStorage`. JSON backups and CSV exports remain available. The production build is written to `dist/` and includes the PWA manifest, icons, and service worker.
