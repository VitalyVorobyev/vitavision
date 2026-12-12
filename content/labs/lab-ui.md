---
title: "lab-ui"
summary: "React packages for image-inspection, measurement and calibration tools, including this site's design system."
group: tooling
order: 1
languages: [typescript]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/lab-ui"
  demo: "https://vitalyvorobyev.github.io/lab-ui/"
  npm: "https://www.npmjs.com/package/@vitavision/ui"
cover: images/labs/lab-ui.webp
---

lab-ui is a set of React packages for image-inspection, measurement and calibration tools. The design direction is an instrument: the chrome is grey so that the data can be loud.

The design system package, @vitavision/ui, holds the design tokens as Tailwind v4 source CSS, the theme controller, the IBM Plex fonts and the primitives: buttons, panels, inputs, selects, tables, dialogs, menus and toasts. This site uses it for its controls and colors. The other packages build on it. One renders a JSON Schema as a form, one draws small SVG charts with hover, pick and color maps, one is a 2D image stage with overlay layers and editors, and one draws calibration-target overlays. Further packages hold the building blocks of studio apps and a three.js robot-cell scene with its React bindings.

Storybook is the place to browse the components and read how each one behaves.

The packages are for developers who build measurement or inspection interfaces and want a shared visual language and typed components.
