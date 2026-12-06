"""Extract rounded casting meshes from Kenney Mini Characters v1.0 (CC0).

Usage: python scripts/prepare-kenney-chibi-heads.py <directory of source GLBs>
Read the Mini Characters asset page and author FAQ for the license:
  https://kenney.nl/assets/mini-characters
  https://kenney.nl/support
The character-female-a/b and character-male-a GLBs are pinned by their hashes
from packs/mini-characters in Hidencod/tge-assets at revision
e5bd31ec8b339b25d66dd5816a21dd517bd1ae87. Only derived geometry is shipped.
"""
import base64
import hashlib
import json
import math
from pathlib import Path
import struct
import sys
import zlib
from collections import defaultdict

SOURCE = {
    "female-a": "7a7f1015ebbb22d515babf6ce36fc41f5b0ce91c4886d5d963764585f709faa6",
    "female-b": "fcba60b319a70c37745e50da2b1425fdd48777a494a6cef36c6bcd3e59db9e4d",
    "male-a": "b9e4a5e2c7761f08c759ca9e013a2f57b986ac4e46961569f634d80084c3e5d7",
}
# Connected islands in head-mesh, in source index-buffer order.
# Skip the original flat eyes, mouth, glasses and headband.
SELECTION = {
    "female-a": {0: "sweptHair", 4: "backBun", 5: "rightEar", 6: "leftEar", 7: "face"},
    "female-b": {0: "sideHair", 1: "rightBun", 2: "leftBun"},
    "male-a": {3: "shortHair"},
}


def read_head(path, digest):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError(f"Source hash differs: {path}")
    size = struct.unpack_from("<I", data, 12)[0]
    gltf = json.loads(data[20:20+size])
    binary = data[28+size:]

    def values(index):
        accessor = gltf["accessors"][index]
        view = gltf["bufferViews"][accessor["bufferView"]]
        fmt = "<" + {5123: "H", 5125: "I", 5126: "f"}[accessor["componentType"]] * {"SCALAR": 1, "VEC3": 3}[accessor["type"]]
        stride = view.get("byteStride", struct.calcsize(fmt))
        offset = view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
        return [struct.unpack_from(fmt, binary, offset + i*stride) for i in range(accessor["count"])]

    primitive = next(m for m in gltf["meshes"] if m["name"] == "head-mesh")["primitives"][0]
    positions = [tuple(round(v, 6) for v in p) for p in values(primitive["attributes"]["POSITION"])]
    corners = [positions[i] for (i,) in values(primitive["indices"])]
    triangles = list(zip(corners[::3], corners[1::3], corners[2::3]))
    neighbors = defaultdict(set)
    for tri in triangles:
        for v in tri:
            neighbors[v].update(tri)
    visited = set()
    for start in neighbors:
        if start in visited:
            continue
        stack, vertices = [start], set()
        while stack:
            v = stack.pop()
            if v not in vertices:
                vertices.add(v)
                stack.extend(neighbors[v] - vertices)
        visited.update(vertices)
        ordered = sorted(vertices)
        indices = {v: i for i, v in enumerate(ordered)}
        yield ordered, [tuple(indices[v] for v in tri) for tri in triangles if tri[0] in vertices]


def subdivide(points, triangles, smoothing):
    """Split each triangle into four, with Loop weights on the rounded hair/ears."""
    opposite = defaultdict(list)
    neighbors = [set() for p in points]
    for a, b, c in triangles:
        for i, j, k in ((a, b, c), (b, c, a), (c, a, b)):
            opposite[tuple(sorted((i, j)))].append(k)
            neighbors[i].add(j)
            neighbors[j].add(i)
    result = list(points)
    mid = {}
    for (i, j), other in opposite.items():
        middle = tuple((a + b) / 2 for a, b in zip(points[i], points[j]))
        if len(other) == 2:
            k, l = other
            middle = tuple(a + smoothing * ((b+c)*0.125-a*0.25) for a,b,c in zip(middle, points[k], points[l]))
        mid[(i, j)] = mid[(j, i)] = len(result)
        result.append(middle)
    for i, adjacent in enumerate(neighbors):
        count = len(adjacent)
        weight = (3/16 if count == 3 else 3/(8*count)) * smoothing
        for_axis = zip(*(points[j] for j in sorted(adjacent)))
        result[i] = tuple(a*(1-count*weight)+sum(ns)*weight for a,ns in zip(points[i], for_axis))
    indices = []
    for a, b, c in triangles:
        d,e,f = mid[a,b], mid[b,c], mid[c,a]
        indices.extend(((a,d,f), (d,b,e), (f,e,c), (d,e,f)))
    return result, indices


def sculpt(point, name):
    x,y,z = point
    # Roll the donor's bevelled box silhouette towards an ellipsoid. Continuous
    # coordinates keep the original ears, fringe and updos attached.
    nx, ny, nz = x / .16, (y-.502)/.159, (z+.002)/.16
    length = math.hypot(nx,ny,nz)
    radial = sum(abs(s)**8 for s in (nx,ny,nz))**.125
    rounding = 1 / length if name == "face" else (radial / max(length, .001))**.86
    px, py, pz = nx*.424*rounding, .385+ny*.385*rounding, nz*.354*rounding
    if "Ear" in name:
        px *= .88
    if "Bun" in name:
        py += .065
    return (px,py,pz)


def hair_cast(points, triangles, name):
    """Resample the source fringe/sideburn outline on radial planes around the face."""
    sides, rings = 64, 16
    rim = []
    for j in range(sides):
        angle = j*math.tau/sides
        sn, cs = math.sin(angle), math.cos(angle)
        furthest = 0
        for tri in triangles:
            for a, b in zip(tri, (tri[1], tri[2], tri[0])):
                p, q = points[a], points[b]
                d0 = p[0]*cs-(p[2]+.002)*sn
                d1 = q[0]*cs-(q[2]+.002)*sn
                if d0*d1 > 0 or d0 == d1:
                    continue
                t = d0/(d0-d1)
                x,y,z = (v+(w-v)*t for v,w in zip(p,q))
                horizontal = x*sn+(z+.002)*cs
                if horizontal > .135:
                    furthest = max(furthest, math.atan2(horizontal/.16, (y-.502)/.159))
        rim.append(furthest)
    # Soften the corners of the low-poly cutting line. Style the front into a
    # side part with a longer, tapered fringe at one temple.
    weights = (1,2,3,4,3,2,1)
    rim = [sum(w*rim[(j+k-3)%sides] for k,w in enumerate(weights))/16 for j in range(sides)]
    positions = [(0,.876,0)]
    faces = []
    for i in range(1,rings+4):
        u = min(i/rings, 1)
        for j in range(sides):
            a = j*math.tau/sides
            # Lift the long source fringe away from the eyes of the smaller
            # toy face. Preserve its sideburns and nape at their sampled angles.
            frontal = min(1, max(0, (math.cos(a)-.32)/.48))
            frontal = frontal**2*(3-2*frontal)
            parting = 1.16 + .10*math.sin(3*a+.5) + .09*math.sin(6*a-.45)
            if name == "shortHair":
                parting += .055*math.sin(9*a)
            edge = rim[j]*(1-.94*frontal) + parting*.94*frontal
            phi = u*edge
            # Six broad molded locks flow from crown to fringe. Roll the last
            # three rings underneath, so profiles show a soft and solid edge.
            strand = math.cos(8*(a-.82*(1-u))+.50*math.sin(3*a))
            crown = (1-abs(math.cos(phi)))**.55
            bump = .045*crown*strand
            rounding = max(0, i-rings)
            inset = (0,.013,.048,.093)[rounding]
            phi += (0,.025,.025,-.025)[rounding]
            r = 1 + bump - inset
            positions.append((.464*math.sin(phi)*math.sin(a)*r,
                              .395+.481*math.cos(phi)*r,
                              .400*math.sin(phi)*math.cos(a)*r))
        first = 1+(i-1)*sides
        for j in range(sides):
            a,b = first+j,first+(j+1)%sides
            if i == 1:
                faces.append((0,a,b))
            else:
                faces.extend(((a-sides,a,b), (a-sides,b,b-sides)))
    return positions, faces


def packed(values, fmt):
    raw = b"".join(struct.pack(fmt, *row) for row in values)
    return base64.b64encode(zlib.compress(raw, level=9)).decode("ascii")


def main():
    directory = Path(sys.argv[1])
    shapes = {}
    output = ["// Generated by scripts/prepare-kenney-chibi-heads.py from Kenney Mini Characters (CC0).",
              "// Positions are signed int16s in 1/10000 model units. Indices are unsigned int16s. Both buffers use zlib."]
    for model, digest in SOURCE.items():
        for island, (points, triangles) in enumerate(read_head(directory/f"character-{model}.glb", digest)):
            name = SELECTION[model].get(island)
            if not name:
                continue
            # Interpolate the broad facial planes before rounding. Softer edges
            # on the source accessories retain the distinctive bun/ear silhouettes.
            if "Hair" in name:
                points,triangles = hair_cast(points,triangles,name)
            else:
                smoothing = 0 if name == "face" else 1
                for _ in range(2):
                    points,triangles = subdivide(points,triangles,smoothing)
                points = [sculpt(point,name) for point in points]
            quantized = [tuple(round(v*10000) for v in point) for point in points]
            shapes[name] = (packed(quantized, "<hhh"), packed(triangles, "<HHH"))
    # All three haircuts share the same remeshed topology.
    common = shapes["sweptHair"][1]
    assert all(shapes[name][1] == common for name in ("sideHair", "shortHair"))
    output.extend([f"const hairIndices = '{common}'", "export const chibiCasts = {"])
    for name,(positions, indices) in shapes.items():
        topology = "hairIndices" if indices == common else repr(indices)
        output.extend([f"  {name}: {{", f"    positions: '{positions}',",
                       f"    indices: {topology},", "  },"])
    output.extend(["} as const", ""])
    destination = Path(__file__).resolve().parents[1]/"packages/scenes/src/chibi-casts.ts"
    destination.write_bytes("\n".join(output).encode())


if __name__ == "__main__":
    main()
