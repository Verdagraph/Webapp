# Hop probe

A three-table reproduction of the `contains`-across-`.hop()` bug reported in
`../jazz-hop-contains-report.md`. Kept so the weekly recheck does not have to
rebuild it, and so the report can point at running code.

```bash
npm install jazz-tools@2.0.0-beta.12 ws
npx jazz-tools generate --schema-dir .
npx tsc run.ts jazz.generated.ts --outDir dist --module nodenext \
  --target es2022 --moduleResolution nodenext --skipLibCheck
cp jazz.permissions.json dist/ && node dist/run.js
```

It exits non-zero while the bug is present. When it exits zero, the bug is fixed:
drop `cultivars.gardenId` and the TODO on it, and hop to the collection's garden.
