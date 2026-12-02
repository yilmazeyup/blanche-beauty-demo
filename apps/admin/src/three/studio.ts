import { POLISH } from '@blanche/shared';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

import { floatTag, Tokens } from './fx';
import { damp, el, type Stage, type Tip, type Vec } from './stage';
import { rng } from '../data/random';
import { PALETTE } from '../palette';
import { lookFor, Person, peopleKit, type Hair, type PeopleKit } from './people';

export type StationState = 'busy' | 'free' | 'done' | 'off';

/** One station as the scene shows it: the stylist, what is going on, and the client in the chair. */
export type StationView = {
  state: StationState;
  status: string;
  staffed: boolean;
  client: { id: string; name: string; with: string } | null;
  /** At a place with both a table and a bed (Hawin's): whether the client lies on the bed (lashes, brows). */
  bed?: boolean;
};

export type Waiting = { id: string; name: string };

/** A stylist's place: a nail table, the lash & brow bed, or both (Hawin's: she does nails, lashes and brows). */
export type PlaceKind = 'table' | 'bed' | 'duo';

/** One stylist at her place: her id (for her figure), her name on the sign, what she does, and her kind of place. */
export type StudioStylist = { id: string; name: string; crafts: string; kind: PlaceKind };

/** The team (Hawin and Kinga) in the order of the panel's stations, and the room's signs; `real` marks the stylists' signs as Huidly's. */
export type StudioLabels = { stylists: StudioStylist[]; desk: string; wall: string; sofa: string; hint: string; real?: string };

/** Where the camera looks from when it shows the whole studio. */
export const OVERVIEW = { camera: [6.4, 8.4, 10.6] as Vec, target: [-0.2, 0.5, 0.1] as Vec };

/** The studio in the classic colours of the website and the app (Hawin, 2 Dec 2026): crème and sand walls, a warm beige
 * floor, walnut and espresso furniture, olive plants. The gel colours on the wall and the tables stay the real shades. */
const ROOM = {
  floor: '#EEE5D8',
  flecks: ['#E2D6C6', '#D9CAB6', '#FAF6F0', '#D4C3AD'],
  back: '#F8F3EB',
  side: '#F1E8DC',
  walnut: '#6B4A35',
  walnutLight: '#8A6648',
  top: PALETTE.cream,
  ink: PALETTE.espresso,
  cushion: '#EFE6D9',
  pillow: PALETTE.field,
  sofa: PALETTE.chocolate,
  flowers: [PALETTE.bordeaux, PALETTE.cream, PALETTE.latte, '#7A2434', PALETTE.sandDeep],
  pot: PALETTE.espresso,
  leaves: '#6E7A55',
  bulb: '#FFF3DC',
  glow: '#F6E3C2',
  light: '#FFF6EA',
  uniform: '#EFE6D8',
} as const;

/** A station's rug: crème while it is free, latte while a client is in the chair, quieter when nobody works there today. */
const PAD = { free: '#F3ECE2', busy: '#CDB497', off: '#DCD1C2' } as const;

/** The scene's legend in the panel, in the same colours as the rugs and the waiting sofa. */
export const LEGEND = { busy: PAD.busy, free: PAD.free, wait: ROOM.sofa } as const;

/** A station's marker: the colour of its sign, the stylist's apron, a stool, the lamp and the coins it pays. */
type Craft = { ink: string };

/** Hawin's place (nails, lashes and brows) is marked in bordeaux, a nail table or the bed in espresso. */
const CRAFT: Record<PlaceKind, Craft> = { table: { ink: PALETTE.espresso }, bed: { ink: PALETTE.espresso }, duo: { ink: PALETTE.bordeaux } };

/** Each stylist's figure, by her id: a toy figure in a light studio tunic with her marker's apron, not a likeness. */
const STAFF: Record<string, { skin: string; hair: string; style: Hair }> = {
  hawin: { skin: '#E6BC9A', hair: '#1C1416', style: 'long' },
  kinga: { skin: '#F3DCCB', hair: '#A06A45', style: 'pony' },
};
const STAFF_OTHER: { skin: string; hair: string; style: Hair } = { skin: '#D9A988', hair: '#24191A', style: 'bun' };

/** Where each kind of place stands, taken in this order: the place with both at the front, nail tables and the bed at the back. */
const SPOTS: Record<PlaceKind, { x: number; z: number }[]> = {
  duo: [{ x: -0.1, z: 2.1 }],
  table: [
    { x: -1.2, z: -1.6 },
    { x: -4.6, z: -1.6 },
  ],
  bed: [{ x: 3.4, z: -1.5 }],
};

/** Where the stylist and the client sit (or lie) at one piece of furniture, in the station's own space. */
type Seat = { stylist: { x: number; z: number; rot: number }; client: { x: number; z: number; rot: number }; bed: boolean; x: number };

type Station = {
  index: number;
  craft: Craft;
  root: THREE.Group;
  pad: THREE.MeshStandardMaterial;
  padTarget: THREE.Color;
  stylist: Person;
  client: Person;
  /** 0 away, 1 in. */
  staff: number;
  seat: number;
  shown: StationView['client'];
  wanted: StationView['client'];
  staffed: boolean;
  state: StationState | null;
  tag: HTMLDivElement;
  status: HTMLSpanElement;
  who: HTMLSpanElement;
  flash: number;
  /** Where coins start and hearts rise. */
  spot: THREE.Vector3;
  bed: boolean;
  /** A place with a table and a bed (Hawin's): the two seats, and the one the next client needs. */
  duo: { table: Seat; bed: Seat } | null;
  wantBed: boolean;
};

const mat = (color: string, roughness = 0.6, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, ...extra });

function box(w: number, h: number, d: number, material: THREE.Material, r = 0.04) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function cylinder(radius: number, height: number, material: THREE.Material, top = radius, segments = 24) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(top, radius, height, segments), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** The logo's script, drawn once on a canvas for the back wall. Waits for the web font so it is not a fallback. */
function scriptSign(text: string, color: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 340;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const draw = () => {
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '210px "Pinyon Script", cursive';
    ctx.fillText(text, 512, 150);
    // BEAUTY spaced out under the script, as in the website's logo.
    ctx.font = '500 46px "Instrument Sans", sans-serif';
    ctx.fillText('B   E   A   U   T   Y', 530, 290);
    texture.needsUpdate = true;
  };
  draw();
  Promise.all([document.fonts.load('210px "Pinyon Script"'), document.fonts.load('500 46px "Instrument Sans"')])
    .then(draw)
    .catch(() => {});
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false });
  return new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.2), material);
}

/**
 * Blanche's studio as a small, calm model: Hawin's place with a nail table and the lash & brow bed, Kinga's nail table,
 * the colour wall, the desk and the waiting sofa. Each stylist sits at her station while she works; clients sit down, lie
 * on the bed or wait on the sofa as the day goes; payments fly to the desk as coins and shop orders hop off the colour
 * wall.
 */
export class StudioScene {
  private readonly root = new THREE.Group();
  private readonly kit: PeopleKit = peopleKit();
  private readonly stations: Station[] = [];
  private readonly sofa: { person: Person; wanted: Waiting | null; shown: Waiting | null; fade: number }[] = [];
  private readonly tokens: Tokens;
  private readonly desk = new THREE.Vector3(3.9, 1.0, 2.5);
  private readonly wall = new THREE.Vector3(0.9, 1.4, -4.1);
  private readonly bottles: THREE.Mesh[] = [];
  private readonly hops: { mesh: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number }[] = [];
  private readonly tipEl = el('scene-tip');
  private readonly tip: CSS2DObject;
  private readonly unsubscribe: () => void;

  constructor(
    private readonly stage: Stage,
    labels: StudioLabels,
    private readonly describe: (station: number) => Tip | null,
    private readonly select: (clientId: string | null) => void,
  ) {
    stage.scene.add(this.root);
    this.tokens = new Tokens(this.root, 10);
    this.buildRoom(labels);
    this.buildStations(labels);
    this.buildSofa();

    this.tip = new CSS2DObject(this.tipEl);
    this.tip.visible = false;
    this.root.add(this.tip);

    const targets = [...this.stations.flatMap((s) => [s.client.group, s.stylist.group]), ...this.sofa.map((s) => s.person.group)];
    stage.setHoverTargets(targets, (object) => this.hover(object));
    stage.onSelect(
      (object) => {
        const station = this.stations.find((s) => s.client.group === object);
        const waiting = this.sofa.find((s) => s.person.group === object);
        this.select(station?.shown?.id ?? waiting?.shown?.id ?? null);
      },
      (object) => this.stations.some((s) => s.client.group === object && s.shown) || this.sofa.some((s) => s.person.group === object && s.shown),
    );
    this.unsubscribe = stage.onFrame((time, delta) => this.frame(time, delta));
  }

  private buildRoom(labels: StudioLabels) {
    const floor = box(13.4, 0.26, 9.4, mat(ROOM.floor, 0.85), 0.12);
    floor.position.y = -0.13;
    this.root.add(floor);
    // Terrazzo-like flecks in warm beiges.
    const flecks = new THREE.InstancedMesh(new THREE.CircleGeometry(0.035, 5), mat(ROOM.flecks[0], 0.9), 120);
    const m = new THREE.Matrix4();
    const scatter = rng('blanche-terrazzo');
    for (let i = 0; i < 120; i++) {
      const x = scatter() * 13 - 6.5;
      const z = scatter() * 9 - 4.5;
      m.makeRotationX(-Math.PI / 2).multiply(new THREE.Matrix4().makeRotationZ(scatter() * Math.PI)).setPosition(x, 0.002, z);
      flecks.setMatrixAt(i, m);
      flecks.setColorAt(i, new THREE.Color(ROOM.flecks[i % ROOM.flecks.length]));
    }
    this.root.add(flecks);

    const back = box(13.4, 2.6, 0.2, mat(ROOM.back, 0.9), 0.06);
    back.position.set(0, 1.3, -4.6);
    const side = box(0.2, 2.6, 9.4, mat(ROOM.side, 0.9), 0.06);
    side.position.set(-6.6, 1.3, 0);
    // A walnut skirting along the back wall.
    const stripe = box(13.4, 0.12, 0.24, mat(ROOM.walnut, 0.5), 0.04);
    stripe.position.set(0, 0.06, -4.5);
    this.root.add(back, side, stripe);

    const sign = scriptSign('Blanche', ROOM.ink);
    sign.position.set(-2.6, 1.72, -4.48);
    this.root.add(sign);

    // The colour wall: walnut shelves of gel bottles in every shade.
    const shelf = mat(ROOM.walnutLight, 0.5);
    for (let row = 0; row < 4; row++) {
      const board = box(2.5, 0.05, 0.26, shelf, 0.02);
      board.position.set(this.wall.x, 0.75 + row * 0.42, -4.36);
      this.root.add(board);
      for (let i = 0; i < 9; i++) {
        const shade = POLISH[(row * 9 + i) % POLISH.length];
        const bottle = cylinder(0.065, 0.16, mat(shade.hex, 0.25, { metalness: shade.finish === 'chrome' ? 0.6 : 0.05 }));
        bottle.position.set(this.wall.x - 1.1 + i * 0.275, 0.86 + row * 0.42, -4.32);
        const cap = cylinder(0.03, 0.1, mat(ROOM.ink, 0.4));
        cap.position.y = 0.13;
        bottle.add(cap);
        this.root.add(bottle);
        this.bottles.push(bottle);
      }
    }
    this.areaLabel(labels.wall, [this.wall.x, 2.6, -4.2]);

    // The desk by the door, in walnut with a crème top, with the till where payments land.
    const deskBody = box(2.2, 0.95, 0.9, mat(ROOM.walnut, 0.45), 0.12);
    deskBody.position.set(4.3, 0.48, 2.6);
    const deskTop = box(2.35, 0.06, 1.0, mat(ROOM.top, 0.4), 0.03);
    deskTop.position.set(4.3, 0.98, 2.6);
    const till = box(0.36, 0.22, 0.3, mat(ROOM.ink, 0.35), 0.05);
    till.position.set(this.desk.x, 1.12, this.desk.z - 0.1);
    const vase = cylinder(0.09, 0.3, mat(ROOM.top, 0.3));
    vase.position.set(5.0, 1.16, 2.5);
    for (let i = 0; i < 5; i++) {
      const flower = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), mat(ROOM.flowers[i], 0.5));
      flower.position.set(5.0 + Math.cos(i * 1.3) * 0.09, 1.42 + (i % 2) * 0.06, 2.5 + Math.sin(i * 1.3) * 0.09);
      this.root.add(flower);
    }
    this.root.add(deskBody, deskTop, till, vase);
    this.areaLabel(labels.desk, [4.3, 1.75, 2.6]);

    // Plants in the corners.
    for (const [x, z] of [
      [-6.0, -4.0],
      [6.1, -4.0],
      [-6.0, 3.9],
    ]) {
      const pot = cylinder(0.22, 0.42, mat(ROOM.pot, 0.4), 0.26);
      pot.position.set(x, 0.21, z);
      const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 1), mat(ROOM.leaves, 0.7, { flatShading: true }));
      leaves.position.set(x, 0.78, z);
      leaves.scale.set(1, 1.25, 1);
      leaves.castShadow = true;
      this.root.add(pot, leaves);
    }
  }

  private buildStations(labels: StudioLabels) {
    // Each stylist at her kind of place: Hawin's, at the front of the studio, has both a nail table and a bed (she does
    // nails, lashes and brows); Kinga works at a nail table at the back, in front of the colour wall.
    const used: Record<PlaceKind, number> = { table: 0, bed: 0, duo: 0 };
    labels.stylists.forEach((who, index) => {
      const place = { kind: who.kind, ...(SPOTS[who.kind][used[who.kind]++] ?? { x: -4.6 + 3.4 * index, z: -1.6 }) };
      const root = new THREE.Group();
      root.position.set(place.x, 0, place.z);
      this.root.add(root);
      const craft = CRAFT[place.kind];
      const pad = mat(PAD.free, 0.9);
      const [width, depth] = place.kind === 'bed' ? [3.4, 2.4] : place.kind === 'duo' ? [4.6, 2.7] : [2.4, 2.7];
      const rug = box(width, 0.03, depth, pad, 0.4);
      rug.position.y = 0.015;
      rug.receiveShadow = true;
      rug.castShadow = false;
      root.add(rug);

      const stylist = new Person(this.kit, { ...(STAFF[who.id] ?? STAFF_OTHER), top: ROOM.uniform, bottom: ROOM.ink }, craft.ink);
      const client = new Person(this.kit, lookFor(`seed-${index}`));
      client.opacity = 0;
      root.add(stylist.group, client.group);

      const table = place.kind === 'bed' ? null : this.buildTable(root, index, craft, place.kind === 'duo' ? -1.2 : 0);
      const bed = place.kind === 'table' ? null : this.buildBed(root, craft, place.kind === 'duo' ? 1.0 : 0);
      const first = (table ?? bed) as Seat;

      const tag = el('station-tag');
      tag.style.setProperty('--craft', craft.ink);
      const real = labels.real ? `<em class="src">${labels.real}</em>` : '';
      tag.innerHTML = `<b>${who.name}</b>${real}<span class="status"></span><span class="who"></span>`;
      tag.title = who.crafts;
      if (labels.real) tag.classList.add('is-real');
      // While someone is in the chair, the sign opens her card too (and Enter does, for keyboard users).
      const open = () => {
        const shown = this.stations[index]?.shown;
        if (shown) this.select(shown.id);
      };
      tag.addEventListener('click', open);
      tag.addEventListener('keydown', (event) => event.key === 'Enter' && open());
      const label = new CSS2DObject(tag);
      // Hawin's place is at the front: its sign stands on the floor in front of it, so it hides nobody behind.
      if (place.kind === 'duo') label.position.set(-0.6, 0.15, 1.75);
      else label.position.set(place.kind === 'bed' ? 0.4 : 0, place.kind === 'bed' ? 1.9 : 2.0, place.kind === 'bed' ? -0.2 : -0.9);
      root.add(label);
      const station: Station = {
        index,
        craft,
        root,
        pad,
        padTarget: new THREE.Color(PAD.free),
        stylist,
        client,
        staff: 0,
        seat: 0,
        shown: null,
        wanted: null,
        staffed: false,
        state: null,
        tag,
        status: tag.querySelector('.status') as HTMLSpanElement,
        who: tag.querySelector('.who') as HTMLSpanElement,
        flash: 0,
        spot: new THREE.Vector3(place.x, 1.0, place.z),
        bed: first.bed,
        duo: table && bed ? { table, bed } : null,
        wantBed: first.bed,
      };
      this.place(station, first);
      this.stations.push(station);
    });
  }

  /** A nail table with its lamp, UV light, polish and two stools, `x` along the station; the seats at it. */
  private buildTable(root: THREE.Group, index: number, craft: Craft, x: number): Seat {
    const table = box(1.4, 0.07, 0.78, mat(ROOM.top, 0.35), 0.03);
    table.position.set(x, 0.74, 0);
    const leg = box(1.2, 0.7, 0.6, mat(ROOM.walnut, 0.6), 0.1);
    leg.position.set(x, 0.36, 0);
    const lampArm = cylinder(0.018, 0.55, mat(ROOM.ink, 0.4));
    lampArm.position.set(x + 0.55, 1.03, -0.22);
    lampArm.rotation.z = 0.35;
    const lampShade = cylinder(0.14, 0.14, mat(craft.ink, 0.4, { side: THREE.DoubleSide }), 0.05);
    lampShade.position.set(x + 0.45, 1.3, -0.12);
    lampShade.rotation.z = -0.6;
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), mat(ROOM.bulb, 0.2, { emissive: '#FFE7B8', emissiveIntensity: 1.6 }));
    bulb.position.set(x + 0.42, 1.25, -0.11);
    const uv = box(0.32, 0.12, 0.26, mat(ROOM.top, 0.3), 0.05);
    uv.position.set(x - 0.45, 0.84, 0.05);
    const glow = box(0.24, 0.02, 0.2, mat(ROOM.glow, 0.2, { emissive: ROOM.glow, emissiveIntensity: 1.1 }), 0.01);
    glow.position.set(x - 0.45, 0.79, 0.05);
    root.add(table, leg, lampArm, lampShade, bulb, uv, glow);
    for (let i = 0; i < 4; i++) {
      const bottle = cylinder(0.04, 0.1, mat(POLISH[(index * 5 + i * 3) % POLISH.length].hex, 0.25));
      bottle.position.set(x + 0.18 + i * 0.1, 0.83, -0.28);
      root.add(bottle);
    }
    for (const z of [-0.78, 0.8]) {
      const stool = cylinder(0.2, 0.46, mat(z < 0 ? ROOM.ink : craft.ink, 0.45), 0.22);
      stool.position.set(x, 0.23, z);
      root.add(stool);
    }
    return { stylist: { x, z: -0.78, rot: 0 }, client: { x, z: 0.8, rot: Math.PI }, bed: false, x };
  }

  /** The lash & brow bed with its stool and ring light, `x` along the station; the client lies, the stylist sits at her head. */
  private buildBed(root: THREE.Group, craft: Craft, x: number): Seat {
    const base = box(2.0, 0.5, 0.62, mat(ROOM.walnut, 0.4), 0.08);
    base.position.set(x, 0.25, 0);
    const cushion = box(2.15, 0.16, 0.78, mat(ROOM.cushion, 0.55), 0.08);
    cushion.position.set(x, 0.58, 0);
    const pillow = box(0.42, 0.12, 0.58, mat(ROOM.pillow, 0.6), 0.06);
    pillow.position.set(x + 0.82, 0.71, 0);
    const stool = cylinder(0.2, 0.46, mat(craft.ink, 0.45), 0.22);
    stool.position.set(x + 1.45, 0.23, 0);
    // The ring light lash artists swear by.
    const stand = cylinder(0.02, 1.3, mat(ROOM.ink, 0.4));
    stand.position.set(x + 1.15, 0.65, -0.62);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 12, 40), mat(ROOM.light, 0.2, { emissive: ROOM.light, emissiveIntensity: 1.1 }));
    ring.position.set(x + 1.15, 1.32, -0.62);
    ring.rotation.y = Math.PI / 2.6;
    root.add(base, cushion, pillow, stool, stand, ring);
    return { stylist: { x: x + 1.45, z: 0, rot: -Math.PI / 2 }, client: { x, z: 0, rot: 0 }, bed: true, x };
  }

  /** Seats the stylist and the client at one piece of furniture of their station. */
  private place(s: Station, seat: Seat) {
    s.stylist.group.position.set(seat.stylist.x, 0, seat.stylist.z);
    s.stylist.group.rotation.y = seat.stylist.rot;
    s.stylist.sit(0.46);
    s.client.group.position.set(seat.client.x, 0, seat.client.z);
    s.client.group.rotation.y = seat.client.rot;
    if (seat.bed) s.client.lie(0.58);
    else s.client.sit(0.46);
    s.bed = seat.bed;
    s.spot.set(s.root.position.x + seat.x, 1.0, s.root.position.z);
  }

  private buildSofa() {
    const sofa = new THREE.Group();
    sofa.position.set(-3.9, 0, 2.9);
    const fabric = mat(ROOM.sofa, 0.7);
    const seat = box(2.4, 0.4, 0.86, fabric, 0.14);
    seat.position.y = 0.26;
    const back = box(2.4, 0.62, 0.24, fabric, 0.12);
    back.position.set(0, 0.6, 0.36);
    const armL = box(0.26, 0.56, 0.86, fabric, 0.12);
    armL.position.set(-1.23, 0.36, 0);
    const armR = armL.clone();
    armR.position.x = 1.23;
    const table = box(0.9, 0.36, 0.5, mat(ROOM.walnutLight, 0.4), 0.06);
    table.position.set(0, 0.18, -0.95);
    const mag = box(0.32, 0.03, 0.24, mat(PALETTE.bordeaux, 0.5), 0.01);
    mag.position.set(-0.1, 0.38, -0.95);
    mag.rotation.y = 0.3;
    sofa.add(seat, back, armL, armR, table, mag);
    this.root.add(sofa);
    for (let i = 0; i < 3; i++) {
      const person = new Person(this.kit, lookFor(`sofa-${i}`));
      person.group.position.set(-0.75 + i * 0.75, 0, 0.12);
      person.group.rotation.y = Math.PI;
      person.sit(0.42);
      person.opacity = 0;
      sofa.add(person.group);
      this.sofa.push({ person, wanted: null, shown: null, fade: 0 });
    }
    this.areaLabel('', [-3.9, 1.7, 2.9]);
  }

  private areaLabel(text: string, at: Vec) {
    if (!text) return;
    const object = new CSS2DObject(el('area-tag', text));
    object.position.set(...at);
    this.root.add(object);
  }

  /** Updates who is where; the figures fade and the labels change on the next frames. */
  update(views: StationView[], waiting: Waiting[]) {
    views.forEach((view, i) => {
      const s = this.stations[i];
      if (!s) return;
      s.wanted = view.client;
      s.staffed = view.staffed;
      if (s.duo) s.wantBed = Boolean(view.bed);
      s.status.textContent = view.status;
      s.who.textContent = view.client ? view.client.with : '';
      if (view.state !== s.state) {
        s.state = view.state;
        s.tag.dataset.state = view.state;
        s.tag.tabIndex = view.client ? 0 : -1;
        s.tag.setAttribute('role', view.client ? 'button' : 'note');
        s.padTarget.set(view.state === 'busy' ? PAD.busy : view.state === 'off' ? PAD.off : PAD.free);
      }
    });
    this.sofa.forEach((seat, i) => {
      seat.wanted = waiting[i] ?? null;
    });
  }

  /** A payment: a coin in the station's marker colour flies from the station to the desk, and the amount floats up. */
  pay(station: number, text: string, fast: boolean) {
    const s = this.stations[station];
    if (!s) return;
    this.tokens.fire(s.spot.clone(), this.desk.clone(), {
      color: s.craft.ink,
      duration: fast ? 0.7 : 1.3,
      height: 1.8,
      onLand: () => floatTag(this.root, this.desk.clone().add(new THREE.Vector3(0, 0.5, 0)), 'float-tag money', text, fast ? 1.2 : 2),
    });
  }

  /** A booking from the app: the station glows and a tag floats up. */
  booked(station: number, text: string) {
    const s = this.stations[station];
    if (!s) return;
    s.flash = 1.6;
    floatTag(this.root, s.spot.clone().add(new THREE.Vector3(0, 1.4, 0)), 'float-tag booking', text, 2.2);
  }

  /** A post that tags the studio: a heart rises from the station. */
  tagged(station: number) {
    const s = this.stations[station];
    if (!s) return;
    floatTag(this.root, s.spot.clone().add(new THREE.Vector3(0.2, 1.6, 0)), 'float-tag heart', '♥', 2);
  }

  /** A shop order: a bottle hops off the colour wall to the desk. */
  order(text: string) {
    const source = this.bottles[Math.floor(Math.random() * this.bottles.length)];
    const mesh = source.clone();
    mesh.position.copy(source.getWorldPosition(new THREE.Vector3()));
    this.root.add(mesh);
    this.hops.push({ mesh, from: mesh.position.clone(), to: this.desk.clone().add(new THREE.Vector3(-0.5, 0.15, 0.1)), t: 0 });
    window.setTimeout(() => floatTag(this.root, this.desk.clone().add(new THREE.Vector3(-0.4, 0.6, 0)), 'float-tag shop', text, 2), 900);
  }

  /** The station's tag, for keyboard focus after the card closes. */
  stationTag(index: number): HTMLElement | null {
    return this.stations[index]?.tag ?? null;
  }

  private hover(object: THREE.Object3D | null) {
    const station = this.stations.find((s) => s.client.group === object || s.stylist.group === object);
    const sofa = this.sofa.find((s) => s.person.group === object);
    let tip: Tip | null = null;
    if (station) tip = this.describe(station.index);
    else if (sofa?.shown) tip = { title: sofa.shown.name, detail: '' };
    if (!tip || !object) {
      this.tip.visible = false;
      return;
    }
    this.tipEl.innerHTML = `<strong>${tip.title}</strong><span>${tip.detail}</span>${tip.hint ? `<em>${tip.hint}</em>` : ''}`;
    object.getWorldPosition(this.tip.position);
    this.tip.position.y += station?.bed && object === station.client.group ? 1.0 : 1.9;
    this.tip.visible = true;
  }

  private frame(time: number, delta: number) {
    for (const s of this.stations) {
      s.pad.color.lerp(s.padTarget, 1 - Math.exp(-6 * delta));
      if (s.flash > 0) {
        // A booking lights the rug up warmly for a moment.
        s.flash = Math.max(0, s.flash - delta);
        s.pad.emissive.set(ROOM.glow);
        s.pad.emissiveIntensity = Math.sin((s.flash / 1.6) * Math.PI) * 0.45;
      } else s.pad.emissiveIntensity = 0;

      // At Hawin's place: when the next client needs the other piece of furniture, both fade out, move and come back.
      const moving = s.duo !== null && s.wantBed !== s.bed;
      s.staff = damp(s.staff, s.staffed && !moving ? 1 : 0, 6, delta);
      s.stylist.opacity = s.staff;
      if (moving && s.duo) {
        s.seat = damp(s.seat, 0, 9, delta);
        if (s.seat < 0.02 && s.staff < 0.02) this.place(s, s.wantBed ? s.duo.bed : s.duo.table);
      } else if (s.shown?.id !== s.wanted?.id) {
        // A new client: the old one fades out first, then the new one fades in.
        s.seat = damp(s.seat, 0, 9, delta);
        if (s.seat < 0.02) {
          s.shown = s.wanted;
          if (s.shown) s.client.look = lookFor(s.shown.name);
        }
      } else {
        s.seat = damp(s.seat, s.shown ? 1 : 0, 5, delta);
      }
      s.client.opacity = s.seat;
      const working = s.seat > 0.5 && s.staff > 0.5;
      s.stylist.reach(working ? 1 : 0.15, time + s.index, working);
      if (!s.bed) s.client.reach(0.85, 0, false);
    }
    for (const seat of this.sofa) {
      if (seat.shown?.id !== seat.wanted?.id) {
        seat.fade = damp(seat.fade, 0, 9, delta);
        if (seat.fade < 0.02) {
          seat.shown = seat.wanted;
          if (seat.shown) seat.person.look = lookFor(seat.shown.name);
        }
      } else seat.fade = damp(seat.fade, seat.shown ? 1 : 0, 4, delta);
      seat.person.opacity = seat.fade;
    }
    for (let i = this.hops.length - 1; i >= 0; i--) {
      const hop = this.hops[i];
      hop.t = Math.min(1, hop.t + delta / 0.9);
      const k = hop.t;
      hop.mesh.position.lerpVectors(hop.from, hop.to, k);
      hop.mesh.position.y += Math.sin(k * Math.PI) * 1.4;
      hop.mesh.rotation.z = k * Math.PI * 2;
      if (hop.t >= 1) {
        this.root.remove(hop.mesh);
        this.hops.splice(i, 1);
      }
    }
    this.tokens.update(delta);
  }

  dispose() {
    this.unsubscribe();
    this.tokens.dispose();
    for (const s of this.stations) {
      s.stylist.dispose();
      s.client.dispose();
    }
    for (const seat of this.sofa) seat.person.dispose();
    Object.values(this.kit).forEach((g) => g.dispose());
  }

  /** Where the camera goes to show the studio. */
  static readonly overview = OVERVIEW;
  /** The stylist's station, for the hover tip in React. */
  stationCount() {
    return this.stations.length;
  }
  flyHome() {
    this.stage.flyTo(OVERVIEW.camera, OVERVIEW.target, 1200);
  }
}
