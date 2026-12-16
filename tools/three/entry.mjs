// The parts of three.js that Bowling Buddies uses (Dec 6, 20-point plan #10).
// tools/make_three.py bundles ONLY these into arcade/three.min.js (window.THREE), about half the size of the full file.
// If the game ever needs another three.js part, add it here and run: python3 tools/make_three.py
export {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh,
  SphereGeometry, CylinderGeometry, LatheGeometry, BoxGeometry, PlaneGeometry, ConeGeometry, TorusGeometry, CapsuleGeometry, CircleGeometry,
  MeshLambertMaterial, MeshBasicMaterial,
  HemisphereLight, DirectionalLight, AmbientLight, PointLight,
  Color, Vector2, Vector3, Quaternion, Euler, Fog, BufferGeometry, Float32BufferAttribute,   // (Dec 16: bake() in bowl/art.js makes one shape out of many)
  CanvasTexture, RepeatWrapping, SRGBColorSpace, BackSide, DoubleSide,
} from 'three';
