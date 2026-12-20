/* Generates puzzles off the main thread so the UI never freezes. */
importScripts("engine.js");
onmessage = e => postMessage({ id: e.data.id, puzzle: PackEngine.generate(e.data.diff, e.data.seed) });
