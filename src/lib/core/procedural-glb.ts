import { readFile } from "node:fs/promises";
import path from "node:path";

export type StarterModelKind = "padel" | "tennis" | "shoes";

const MODEL_FILES: Record<StarterModelKind, string> = {
  padel: "padel-racket.glb",
  tennis: "tennis-racket.glb",
  shoes: "court-shoe.glb",
};

/**
 * Loads one of the pre-built studio PBR .glb starter models from public/models/
 * so `pnpm seed` can upload real 3D models into Payload `media3d` automatically.
 */
export async function loadStarterGlbModel(kind: StarterModelKind): Promise<{
  filename: string;
  buffer: Buffer;
}> {
  const filename = MODEL_FILES[kind];
  const fullPath = path.resolve(process.cwd(), "public/models", filename);
  const buffer = await readFile(fullPath);
  if (buffer.length < 12 || buffer.subarray(0, 4).toString("ascii") !== "glTF") {
    throw new Error(`Invalid .glb starter asset: ${filename}`);
  }
  return { filename, buffer };
}
