---
title: "HandPong"
summary: "Pong controlled by your index fingertip, tracked in the browser with MediaPipe Hands."
group: tooling
order: 3
languages: [typescript]
mode: external
links:
  repo: "https://github.com/VitalyVorobyev/handpong"
  demo: "https://vitalyvorobyev.github.io/handpong/"
cover: images/labs/handpong.webp
---

HandPong is a game of Pong that you play with your hand. It reads your webcam in the browser, uses Google's MediaPipe Hands to track the tip of your index finger in real time, and maps that point to the left paddle. No controller or keyboard is needed, and mouse and arrow-key fallbacks take over when the camera is unavailable.

You play against a built-in opponent, and the score is shown on screen. Before a game you can calibrate the control band, setting the top and bottom limits so that a comfortable range of hand motion covers the whole court. Motion smoothing and sensitivity can be adjusted while playing, and an optional mirrored webcam preview shows the detected hand and the control band. The game can be paused, resumed and reset at any time.

The demo is a small, complete example of a vision model driving an interface. The control band and the smoothing setting address two practical problems of hand input: mapping a hand's reach to screen coordinates, and jitter in the tracked point.

The camera needs a secure context, so the hosted demo and a local development server both work. The code is TypeScript, and Bun runs the development server.

The demo is for anyone curious about hand tracking in the browser, and for developers who want a reference for wiring MediaPipe into a real-time interface.
