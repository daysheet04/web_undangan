// A single WebGL frame per iframe. Build it only when a portrait is needed.
export async function createViewer(pic) {
  const [T, parts] = await Promise.all([
    import('./three.js'),
    fetch('frame.json').then(response => response.json()),
  ])
  const r = new T.WebGLRenderer({alpha:true, antialias:true})
  r.setSize(880,880,false)
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(32,1,.1,30), frame = new T.Group()
  cam.position.z = 8.05
  const mat = [
    new T.MeshStandardMaterial({color:0xd4a54e,metalness:.43,roughness:.32}),
    new T.MeshStandardMaterial({color:0xfff6df}),
  ]
  for (const [m,points] of parts) {
    const g = new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.computeVertexNormals()
    frame.add(new T.Mesh(g,mat[m]))
  }
  const face = new T.Mesh(new T.PlaneGeometry(2,2.5),new T.MeshBasicMaterial())
  face.position.z = .135
  frame.add(face)
  const key = new T.DirectionalLight(0xfff7ed,2)
  key.position.set(-3,4,5)
  scene.add(frame,key,new T.AmbientLight(0xffffff,1.95))
  r.domElement.hidden = true
  pic.append(r.domElement)

  let texture, disposed = false
  return {
    // Reuse the decoded portrait used by the CSS walk, even in live preview.
    draw(image, a, b) {
      if (disposed) return
      if (texture?.image !== image) {
        texture?.dispose()
        texture = new T.Texture(image)
        texture.colorSpace = T.SRGBColorSpace
        texture.needsUpdate = true
        face.material.map = texture
      }
      frame.rotation.set(a,b,0)
      r.render(scene,cam)
      r.domElement.hidden = false
    },
    hide() {
      r.domElement.hidden = true
    },
    dispose() {
      if (disposed) return
      disposed = true
      texture?.dispose()
      frame.children.forEach(mesh => mesh.geometry.dispose())
      for (const material of [...mat,face.material]) material.dispose()
      r.dispose()
      r.domElement.remove()
    },
  }
}
