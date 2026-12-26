import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Partition immutable terrain and reef geometry after building the navigation
// field. Cells retain the original vertices and normals, including at boundaries.
// Only triangle indices are reordered and the GPU vertex data is shared.
function split(scene, material, size, cells) {
  const source = scene.children.filter((o) => o.material === material)
  if (!source.length) return
  const combined = source.length === 1 ? source[0].geometry : mergeGeometries(source.map((o) => o.geometry))
  const pos = combined.attributes.position.array,
    index = combined.index.array
  const groups = new Map()
  const tile = (n) => Math.floor(n / (size * 3) + 0.5)
  // Never split a living colony between two detail levels. Fragments of
  // one branch can have different triangle counts in the two index sets.
  let sites = null
  if (source.every((o) => o.geometry.userData.sites)) {
    sites = new Int32Array(combined.attributes.position.count)
    let origin = 0
    for (const { geometry: g } of source) {
      const entries = g.userData.sites,
        n = g.attributes.position.count
      for (let j = 0; j < entries.length; j++) {
        const { start, x, z } = entries[j]
        const end = entries[j + 1]?.start ?? n
        sites.fill(tile(3 * x) + 256 * tile(3 * z), origin + start, origin + end)
      }
      origin += n
    }
  }
  function partition(ids, offset, quality) {
    for (let i = 0; i < ids.length; i += 3) {
      const ai = ids[i] + offset,
        bi = ids[i + 1] + offset,
        ci = ids[i + 2] + offset
      const a = ai * 3,
        b = bi * 3,
        c = ci * 3
      const id = sites
        ? sites[ai]
        : tile(pos[a] + pos[b] + pos[c]) + 256 * tile(pos[a + 2] + pos[b + 2] + pos[c + 2])
      let pair = groups.get(id)
      if (!pair) {
        pair = [[], []]
        groups.set(id, pair)
      }
      pair[quality].push(ai, bi, ci)
    }
  }
  partition(index, 0, 0)
  let offset = 0,
    count = index.length
  for (const mesh of source) {
    const g = mesh.geometry,
      ids = g.userData.sparse || g.index.array
    partition(ids, offset, 1)
    count += ids.length
    offset += g.attributes.position.count
    scene.remove(mesh)
  }
  const point = new T.Vector3(),
    shared = new index.constructor(count)
  const sorted = new T.BufferAttribute(shared, 1)
  let start = 0
  for (const pair of groups.values()) {
    const geo = new T.BufferGeometry()
    for (const [name, attribute] of Object.entries(combined.attributes)) geo.setAttribute(name, attribute)
    const bounds = new T.Box3()
    const ranges = pair.map((list) => {
      const r = { start, count: list.length }
      shared.set(list, start)
      start += list.length
      for (const n of list) bounds.expandByPoint(point.fromArray(pos, n * 3))
      return r
    })
    geo.setIndex(sorted)
    geo.setDrawRange(ranges[0].start, ranges[0].count)
    geo.boundingBox = bounds
    geo.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
    const mesh = new T.Mesh(geo, material)
    mesh.frustumCulled = false // Use the tighter boxes below.
    mesh.matrixAutoUpdate = false
    cells.push({ mesh, bounds, ranges, foliage: !!sites })
    scene.add(mesh)
  }
}

export function tileTrench({ scene, rock, standard }) {
  const cells = []
  split(scene, rock, 16, cells)
  split(scene, standard, 10, cells)
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4()
  return (camera, eco = false) => {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    for (const { mesh, bounds, ranges, foliage } of cells) {
      const near = bounds.distanceToPoint(camera.position)
      const { start, count } = ranges[eco || (foliage && near > 23.6) ? 1 : 0]
      mesh.visible = count > 0 && frustum.intersectsBox(bounds)
      if (mesh.visible) {
        mesh.geometry.setDrawRange(start, count)
        // Front-to-back bins keep hidden fragments out of the mineral shader,
        // while nearby cells of the same material still batch together.
        mesh.renderOrder = 4 + Math.floor(near / 5)
      }
    }
  }
}

// Unpartitioned procedural meshes use the same two index sets. Updating
// only on a quality change avoids extra work and allocations per frame.
export function movableDetail(scene) {
  const objects = []
  scene.traverse((obj) => {
    const g = obj.geometry
    if (g?.userData.sparse)
      objects.push({ g, full: g.index, coarse: new T.BufferAttribute(g.userData.sparse, 1) })
  })
  return (eco) => {
    for (const { g, full, coarse } of objects) g.setIndex(eco ? coarse : full)
  }
}
