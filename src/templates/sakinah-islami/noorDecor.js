import * as THREE from 'three';

const tau = 2 * Math.PI;
export function turned(profile, segments = 24) {
  return new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), segments);
}

// Narrow brass ribs follow the fluted silhouette of the opal shade.
export function pendantGeometry(world) {
  const shell = turned([[.02,-.26],[.11,-.23],[.22,-.16],[.29,-.04],[.28,.06],[.21,.14],[.08,.2],[.04,.22]], 72);
  const pos = shell.attributes.position;
  for (let i=0; i<pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const radius = 1 + .059 * Math.cos(12 * Math.atan2(x,z));
    pos.setXYZ(i,x*radius,pos.getY(i),z*radius);
  }
  shell.computeVertexNormals();
  const rib = new THREE.CubicBezierCurve3(
    new THREE.Vector3(0,.216,.05), new THREE.Vector3(0,.14,.42),
    new THREE.Vector3(0,-.22,.37), new THREE.Vector3(0,-.26,.015)
  );
  return {
    shade: world.trackGeo(shell),
    rib: world.trackGeo(new THREE.TubeGeometry(rib, 15, .006, 5, false)),
  };
}

export function dressPendant(head, world) {
  const { shade, rib } = world.sharedGeos;
  head.add(new THREE.Mesh(shade, world.mats.opalGlass));
  const ribs = new THREE.InstancedMesh(rib, world.mats.brushedBrass, 6);
  for (let i=0; i<6; i++) ribs.setMatrixAt(i,new THREE.Matrix4().makeRotationY(i * tau/6));
  head.add(ribs);
}

export function dressGate(world, archGeometry) {
  const { scene, mats } = world;
  for (const [radius, height, thickness, z, material] of [
    [3.62,5.23,.13,7.96,mats.marble], [3.96,5.41,.045,7.98,mats.champagneGold],
    [4.12,5.49,.16,7.99,mats.sageStone], [4.5,5.7,.035,8.03,mats.brushedBrass],
  ]) {
    const molding = new THREE.Mesh(world.trackGeo(archGeometry(radius,height,thickness)),material);
    molding.position.z = z;
    scene.add(molding);
  }
  const star = new THREE.Shape();
  for (let i=0; i<16; i++) {
    const angle = tau*i/16, r = i%2 ? .141 : .21;
    star[i ? 'lineTo':'moveTo'](r*Math.cos(angle),r*Math.sin(angle));
  }
  star.closePath();
  const eye = new THREE.Path();
  eye.absarc(0,0,.09,0,tau,true);
  star.holes.push(eye);
  const filigree = world.trackGeo(new THREE.ExtrudeGeometry(star, {
    depth:.018, bevelSegments:1, bevelThickness:.005, bevelSize:.005, curveSegments:6,
  }));
  for (const [pivot,sign] of [[world.leftDoorPivot,1],[world.rightDoorPivot,-1]]) {
    const relief = new THREE.InstancedMesh(filigree,mats.champagneGold,5);
    const dummy = new THREE.Object3D();
    [[.83,2.95,1.35],[.83,2.46,.72],[.83,3.44,.72],[.47,2.95,.63],[1.19,2.95,.63]].forEach(([x,y,r],i) => {
      dummy.position.set(sign*x,y,.074);
      dummy.scale.setScalar(r);
      dummy.updateMatrix();
      relief.setMatrixAt(i,dummy.matrix);
    });
    pivot.add(relief);
  }
  for (const sign of [-1,1]) {
    world.addOpalPendantLamp(sign*1.63,7.33,9.38,{drop:3.18+(sign>0 ? .33:0),scale:1.13,phase:2+sign});
    world.addFloralArrangement(sign*1.79,0,8.86,{scale:sign>0?1.69:1.47,flipX:sign>0,primary:sign>0?'magnolia':'peony',secondary:'jasmine',tint:sign>0?'white':'blush'});
    world.addFloralArrangement(sign*1.28,0,9.6,{scale:1.04,withUrn:false,primary:sign>0?'hydrangea':'corner',flipX:sign>0});
  }
}

// Curved petals and foliage are drawn in batches, sharing one shell per species.
export function botanicalGeometry(world) {
  const petal = new THREE.SphereGeometry(1,8,5,0,Math.PI);
  const pos = petal.attributes.position;
  for (let i=0; i<pos.count; i++) {
    const y = pos.getY(i);
    pos.setXYZ(i, pos.getX(i)*(.78+.22*y), y, pos.getZ(i)*.37 + .28*y*y);
  }
  petal.computeVertexNormals();
  world.mats.petalWhite.side = world.mats.petalBlush.side = THREE.DoubleSide;
  return {
    petal: world.trackGeo(petal),
    leaf: world.trackGeo(new THREE.SphereGeometry(1,6,4)),
    bud: world.trackGeo(new THREE.IcosahedronGeometry(1,0)),
  };
}

export function plantBouquet(group, world, y, blush, seed) {
  const {mats,sharedGeos:g} = world;
  const dummy = new THREE.Object3D();
  let n=seed;
  const rand=()=>THREE.MathUtils.euclideanModulo(Math.sin(++n * 78.233)*43758.55,1);
  function batch(geometry, material, count, place) {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    for (let i=0;i<count;i++) {
      place(i);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    }
    group.add(mesh);
  }
  // Three different whorls: garden rose, peony and broad magnolia.
  for (let j=0;j<3;j++) {
    const cx = (j-1)*.295 + rand()*.11, cy = y+.09+rand()*.28, cz = .17+rand()*.1;
    const size = .077+rand()*.05;
    const count = [19,15,7][j];
    batch(g.petal, j===(blush?1:0)?mats.petalBlush:mats.petalWhite,count,i=>{
      const a = i*2.4, r = size*Math.sqrt((i+1)/count);
      dummy.position.set(cx+Math.sin(a)*r, cy+Math.cos(a)*r,cz+.11-r*.55);
      dummy.rotation.set(.85-r*3,.13,-a,'ZXY');
      dummy.scale.set(.64*r+.012,.8*r+.018,.052);
    });
  }
  batch(g.leaf,mats.leafOlive,24,i=>{
    const a = i*2.4, r = .37+rand()*.26;
    dummy.position.set(Math.sin(a)*r,y+.12+Math.cos(a)*r*.69,.024+rand()*.14);
    dummy.rotation.set(rand()-.5,rand(),-a,'ZXY');
    dummy.scale.set(i%2 ? .048:.071,i%2 ? .18:.092,.012);
  });
  batch(g.bud,mats.petalWhite,26,i=>{
    const a = i*.33;
    dummy.position.set(Math.sin(a)*.5+rand()*.12,y+.19+Math.cos(a)*.41+rand()*.12,.13+rand()*.12);
    dummy.scale.setScalar(.013+rand()*.017);
  });
}
