// Ukrasi koji postoje samo u Three backendu (r.dress(kind, opts)): ime -> make(ctx, opts) koji vraca
// { group, update(t, cam, level, opts) }. ctx: { THREE, scene, shared, renderer, level(), lin, patchMaterial, lights }.
import { createMeadow } from './meadow.js';
import { createBuild } from './build.js';

export const DRESSERS = { meadow: createMeadow, build: createBuild };
