# Overleaf Compilation Instructions

## Project: Amaha – Adaptive Health Intelligence System

### Upload Instructions

1. Go to https://www.overleaf.com and create a new blank project.
2. Delete the default `main.tex`.
3. Upload ALL files preserving the folder structure:

```
main.tex
references.bib
sections/
    01_abstract.tex
    02_introduction.tex
    03_background.tex
    04_literature_review.tex
    05_research_gap.tex
    06_system_architecture.tex
    07_methodology.tex
    08_mathematical_formulation.tex
    09_algorithms.tex
    10_experimental_setup.tex
    11_results.tex
    12_discussion.tex
    13_limitations.tex
    14_ethics.tex
    15_conclusion.tex
figures/
    architecture.tex
    evaluation.tex
    monitoring.tex
tables/
    literature_comparison.tex
    system_comparison.tex
    notation.tex
    evaluation_results.tex
supplementary/
    supplementary_material.tex
    reproducibility_checklist.tex
```

### Compiler Settings

- **Compiler**: pdfLaTeX
- **TeX Live version**: 2023 (or latest)
- **Main document**: `main.tex`

### Build Order

Overleaf handles this automatically, but for manual builds:
```
pdflatex main
bibtex main
pdflatex main
pdflatex main
```

### Required Packages

All packages are standard TeX Live and available on Overleaf:
- geometry, lmodern, microtype
- amsmath, amssymb, amsthm, mathtools
- graphicx, float, tikz, pgfplots
- booktabs, multirow, tabularx, array, longtable, makecell
- algorithm, algpseudocode
- natbib (with plainnat style)
- hyperref, cleveref
- xcolor, enumitem, caption, subcaption, setspace
- fancyhdr, abstract, titlesec, url, soul
- pdflscape (for landscape tables)

### Known Compilation Notes

1. The literature comparison table (Table 1) uses `\begin{landscape}` —
   this requires pdflscape and will cause a page break to landscape mode.
   This is expected behaviour.

2. All experimental result cells contain `[PENDING]` or `[EXPERIMENTAL
   RESULTS PENDING]` markers in red text. This is intentional.

3. TikZ diagrams in `figures/architecture.tex` are complex; first compilation
   may be slow. Subsequent compilations will be faster.

4. If you get "Undefined control sequence" for `\pendingbox`, ensure the
   custom command definition in `main.tex` is intact.

5. The `\cleveref` package is loaded after `hyperref` — do not reorder.

### Troubleshooting

- **Missing citation key**: Run BibTeX (Step 2 above).
- **Undefined references**: Run pdflatex twice after BibTeX.
- **TikZ memory error**: Enable `--shell-escape` or increase memory in
  Overleaf compiler settings.
- **Page overflow in landscape table**: Adjust `tabularx` column widths in
  `tables/literature_comparison.tex`.

### Filling In Results

When experimental results are available:
1. Replace `[PENDING]` cells in `tables/evaluation_results.tex` with
   actual numbers.
2. Replace placeholder pgfplots coordinates in `sections/11_results.tex`
   with actual data series.
3. Remove `\pendingbox{}` wrappers from Section 11.
4. Update the abstract to report actual findings.
