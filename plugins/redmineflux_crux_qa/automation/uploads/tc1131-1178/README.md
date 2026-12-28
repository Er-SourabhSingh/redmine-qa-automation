# Fixtures for TC-CRX-1131–1178 (#133301 / #134309)

All files here are checked in except `oversized.txt`, which is gitignored (11 MB of trivial repeated content —
not worth committing). Regenerate it before re-running TC-CRX-1144:

```bash
dd if=/dev/zero bs=1M count=11 | tr '\0' 'A' > oversized.txt
```

| File | Purpose |
|------|---------|
| `sample.txt`, `sample.md` | Allowed text-family types (TC-CRX-1137) |
| `sample.pdf` | Normal text-based PDF, pypdf-extractable (TC-CRX-1139, 1150) |
| `protected.pdf` | Password-protected PDF — refusal path (TC-CRX-1151) |
| `tickets.csv` | 5-row CSV, one row with an invalid tracker — mapping + unmappable-row check (TC-CRX-1147, 1148) |
| `tickets_55rows.csv` | 55-row CSV — 50-row cap check (TC-CRX-1149) |
| `disallowed.exe` | Disallowed file type — refusal (TC-CRX-1143) |
| `oversized.txt` (gitignored, regenerate as above) | Over the 10 MB per-file limit — refusal (TC-CRX-1144) |
| `small_image.png` | 800×600 image under the resize threshold (TC-CRX-1140) |
| `large_image.png` | 2400×1800 image over the 1568px resize threshold (TC-CRX-1154) |
