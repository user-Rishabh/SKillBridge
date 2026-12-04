# Technical Review Log — Python (Pandas & NumPy) (`py-*`)

## Scope
Reviewed all 5 notes for **Python (Pandas & NumPy)**:
1. `content/notes/py-pandas-dataframes.md` (742 words, 3 code blocks)
2. `content/notes/py-pandas-cleaning.md` (802 words, 3 code blocks)
3. `content/notes/py-pandas-groupby-merge.md` (766 words, 3 code blocks)
4. `content/notes/py-numpy-vectorization.md` (794 words, 3 code blocks)
5. `content/notes/py-eda-plotting.md` (815 words, 3 code blocks)

## Checks Performed
- **Structure & Length**: Verified all 5 notes follow the required section order (`Overview`, `Key concepts`, `Examples`, `Common mistakes`, `Interview questions`, `References`) and fall within the 600–1300 word target range.
- **Runnable Examples**: Verified runnable Python simulation blocks (`.loc`/`.iloc` slicing & boolean filtering, median imputation & latest-wins deduplication, `LEFT JOIN` + `groupby().agg()` + `transform()`, column-wise centering & `np.where` logic, and IQR outlier detection + Pearson `r`) executed cleanly under `validate_notes.py`.
- **Loader Registration**: Verified `scripts/notes_loader.js` syntax with `node -c scripts/notes_loader.js` (exit code 0) and confirmed all 5 `py-*` IDs are registered in `AVAILABLE_NOTE_IDS`.
- **Automated Validator**:
  - `validate_notes.py --prefix py-`: `5 passed, 0 failed (total 5 files)`.

## Fixes Applied
- None required; all 5 notes passed validation on the first run.
