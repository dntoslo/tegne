# Bibliotekene

Bakt inn i `index.html` av `build.py`, så programmet virker uten nett (9. desember 2026, trinn B i `docs/plan-forenkling.md`).
Filene er uendret fra CDN-adressene under (samme SHA-256). Ikke rediger dem. Ny versjon: last ned, bytt filen og lisensen, kjør `python build.py` og alle testene.

| Fil | Bibliotek | Kilde | Lisens |
|---|---|---|---|
| `three.min.js` | three.js r128 | https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js | MIT, `LICENSE-three.txt` |
| `polygon-clipping.umd.min.js` | polygon-clipping 0.15.7 | https://cdn.jsdelivr.net/npm/polygon-clipping@0.15.7/dist/polygon-clipping.umd.min.js | MIT, `LICENSE-polygon-clipping.txt` |

Lisenskommentaren i `polygon-clipping.umd.min.js` (for splaytree, som er bundlet inn) har forfatterens e-postadresse, og den bakes inn i index.html. Filen er latt uendret, fordi det er en tredjeparts lisensmerknad. JLo avgjorde 9. desember 2026 at den skal stå uendret (spørsmål 10 i `docs/plan-forenkling.md`). Regelen om e-postadresser gjelder tekst vi skriver selv.

SHA-256:
- `three.min.js`: 9274bbcec8d96168626c732b5d31c775aa8cfb7eaa0599bec0c175908a2c1ce2
- `polygon-clipping.umd.min.js`: 7f8619e84a86ce8dd400c9b50430e9c8cf8f26027b19eeb479f109f5c1a9d688
