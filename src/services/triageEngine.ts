/**
 * Re-export barrel: all triage engine logic now lives in `src/engine/`.
 * This file forwards the original public API so existing callers
 * (views, context, server plugins, tests) continue to work unchanged.
 */
export * from '../engine/index';
