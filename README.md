# Dunhuang Manuscript Reconstruction

This repository contains the shareable source code for a Dunhuang manuscript
fragment analysis, retrieval, stitching, restoration, and AutoHDR integration
project.

## Included source areas

- `SOURCE/server_app/repo/`: backend, adapters, pipelines, retrieval modules,
  tests, deployment helpers, and web demo code.
- `SOURCE/scripts/paper_inpainting/`: paper-restoration utility scripts.
- `SOURCE/src/AutoHDR/`: project-facing AutoHDR code and integration utilities.
- `RAG/rag_v2/releases/f09207f/code/`: RAG v2 retrieval and service code.
- `RESTORATION/contracts/`: restoration geometry and human-review contracts.

## Deliberately excluded

Datasets, manuscript scans, OCR corpora, user or case data, generated results,
SQLite databases, search indexes, logs, model weights, CUDA/Python environments,
vendored third-party source trees without a confirmed redistribution license,
server-only configuration, and Git history are not included.

The excluded runtime assets must be obtained and reviewed separately. This
repository is therefore a source-code handoff, not a self-contained deployment
image.

## Main entry points

- Backend: `SOURCE/server_app/repo/dunhuang_backend/app.py`
- Full pipeline: `SOURCE/server_app/repo/pipelines/full_pipeline.py`
- Stitching: `SOURCE/server_app/repo/pipelines/true_stitching.py`
- RAG v2: `SOURCE/server_app/repo/retrieval/rag_v2/`
- AutoHDR integration: `SOURCE/server_app/repo/adapters/autohdr_official/`
- AutoHDR pipeline: `SOURCE/src/AutoHDR/infer_pipeline.py`

## Online demo

`web/` is the current public site. `main.py` serves that site and answers the
page API with saved replay images and the saved G2075 evidence sample. The
demo does not load stitching or DiffHDR weights.

The public pages open in English by default. The navigation button switches
between English and Chinese, and the choice is stored in the browser as
`scrollweave-lang`. Manuscript images and quoted scripture stay in Chinese.
Project-made figures that carry interface labels use a separate English
image, such as `rejoin_real_homologous.en.webp`, and switch back when the
page is shown in Chinese.

The rejoin and restoration pages include demo-case buttons so visitors can
open saved results without uploading files. Homepage links
`rejoin.html?demo=official-rejoin` and `restoration.html?demo=g2075-replay`
start those cases directly. The gallery page also links the ScienceDB
rejoin demos and the restoration replay. The history ending cards open the
same saved demos. Search in the gallery matches both the original Chinese
catalog labels and the English labels.

```bash
PORT=8080 python main.py
```

Railway should start the same command and read the port from `PORT`. The live
service is connected to `icelandicatkt/dunhuang_manuscript` on branch `main`.
A push to that branch redeploys the site.

Page images are served as WebP so navigation does not download the original
multi-megabyte PNG and JPEG files. Gallery cards use smaller thumbnail WebP
files, and the three demo API replay images remain PNG because `main.py`
reads those exact files. To regenerate the WebP files after replacing an
original image, run:

```bash
python web/scripts/compress_web_images.py
```

## Reproducibility and disclosure

Review dependencies, licenses, and data-access permissions before running or
redistributing this code. Paths and credentials from the original server
environment are intentionally not part of this repository.
