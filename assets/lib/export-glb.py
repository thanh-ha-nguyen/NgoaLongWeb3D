"""Headless Blender script to export a .blend scene to a runtime-ready .glb file.

Usage:
  blender --background <input.blend> --python assets/lib/export-glb.py -- <output.glb>
"""

import os
import sys
import bpy


def main() -> None:
    if "--" not in sys.argv:
        raise SystemExit("Missing '-- <output.glb>' argument.")

    args = sys.argv[sys.argv.index("--") + 1 :]
    if not args:
        raise SystemExit("Missing output .glb path after '--'.")

    output_path = os.path.abspath(args[0])
    os.makedirs(os.path.dirname(output_path), exist_ok=True)

    bpy.ops.export_scene.gltf(
        filepath=output_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=True,
        export_nla_strips=True,
        export_def_bones=True,
    )
    print(f"Exported GLB: {output_path}")


if __name__ == "__main__":
    main()
