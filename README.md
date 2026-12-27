# Human Atlas

An interactive anatomy study app built with Next.js, React, Tailwind CSS, Framer Motion and Three.js. It includes 11 body systems, a cell biology layer and searchable lessons. Each lesson explains structure and function, and organ lessons link to representative cell types where available.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. For a production build use `npm run build` and `npm start`.

## Explore

- Drag to orbit. Scroll or pinch to zoom.
- Choose a body system, then tap a model or select a topic from the study guide.
- Switch between Anatomy and X-ray. Toggle surface visibility, change opacity or turn off labels. The X-ray view is a wireframe visualization.
- Open supplied models from 3D specimens in the study guide. The Cardiovascular, Respiratory, Digestive, Nervous and Integumentary layers provide direct access.
- Use the search field to find a structure, cell or organelle by name or synonym.
- Open Sources for textbook references and 3D asset credits.

## Scope and assets

The procedural body and cell meshes are teaching schematics, with approximate positions and simplified geometry. Microscopic views use their own display scale. The catalog is an introductory study reference covering representative structures and cell types. Production use in medical education requires specialist review and additional validated anatomy, including structures and cell types outside the current catalog.

- **Human No Organs** by Samwell82, CC BY 4.0. Displayed as an isolated head-and-torso specimen.
- **Fresh Human Heart & Lung Bloc** by VisibleHeartLabs, CC BY-NC 4.0. Included for local noncommercial study. Replace or license it before commercial deployment.
- **Realistic Human Heart – Diagram** by ModoVIs, Sketchfab Standard. Optional local asset.

- **Digestive and Respiratory Systems Model** by jumishat, CC BY 4.0. Selected texture maps downscaled for browser use.
- **Human Nervous System – Full Body 3D Model** by gemaglob1n, Sketchfab Standard. Selected texture maps downscaled for browser use. Optional local asset.
- **Heart0063 Coronary Arteries** by VisibleHeartLabs, CC BY-NC 4.0. Recolored for visibility. Replace or license it before commercial deployment.
- **Human Eye** by DEGUIDER, CC BY 4.0. Selected texture maps downscaled for browser use.

The app links to the original asset listings and to OpenStax Anatomy and Physiology 2e.

## Anatomy Studio

The studio opens on the full-body scan. Use the region controls to frame the brain, chest or right hand. The Skeletal layer shows the labeled anatomical skeleton, the Nervous layer shows neural anatomy and opens the supplied full-body nerve specimen when installed, and the Respiratory layer shows source-derived lung segment meshes with a separate illustrated branching airway overlay. Use Isolate to reduce surrounding layers and Test recall to hide and reveal a lesson explanation.

- **Skeleton** — BodyParts3D, © The Database Center for Life Science, adapted and compressed by OrganUI. [Source and modifications](https://github.com/organui/skeleton-3d/blob/main/docs/MODEL_PROVENANCE.md) · [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). The GLB is included unchanged. The viewer adjusts coordinates, colors and visibility. Its 242 meshes include bones, discs and cartilage. The source omits teeth, ear ossicles and the coccyx.
- **Brain** — BodyParts3D, © The Database Center for Life Science, adapted by OrganUI. [Source and modifications](https://github.com/organui/brain-3d/blob/main/public/models/ATTRIBUTION.md) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The GLB is included unchanged. The viewer positions it in the body and provides a separate specimen view.
- The hand close-up uses the BodyParts3D bones, with simplified radial/ulnar circulation and nerve paths overlaid for teaching. The combined body view aligns models approximately and cannot be used for measurements or clinical interpretation.

Run `npm test` to check asset decoding, skeletal region mapping, study links and respiratory geometry before compiling.


### Additional sourced anatomy

All four GLBs are included unchanged. The atlas selects the relevant source nodes, scales and places each group relative to the skeletal model, and applies illustrative colors for the integrated view. Complete source specimens remain available in their study topics.

- [Lung segments](https://github.com/organui/lungs-3d), [spleen and related organs](https://github.com/organui/spleen-3d), and [kidneys and adrenals](https://github.com/organui/adrenals-3d): BodyParts3D / Anatomography, © The Database Center for Life Science, adapted by OrganUI. [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/).
- [Liver and gallbladder](https://github.com/organui/liver-3d): BodyParts3D, © The Database Center for Life Science, adapted by OrganUI. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

The product's study workflow is to locate an anatomical structure, isolate it, read the explanation and check recall. An eventual AI tutor should use this same curated, attributed catalog as its grounding source and point back to the matching anatomy and references.


### Optional local specimens

The public repository includes the Creative Commons models listed above. The two Sketchfab Standard GLBs are excluded from Git because their license restricts stand-alone redistribution. The app detects installed models at build time, displays only available specimens, and uses its own teaching geometry for the default heart and nervous views when these files are absent.

For licensed local use, place the models in `public/models/` under the original names below, then restart the development server or rebuild.

- `realistic_human_heart_-_diagram.glb`
- `human_nervous_system_-_full_body_3d_model.glb`
# human-atlas
