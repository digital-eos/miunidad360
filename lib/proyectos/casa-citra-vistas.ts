import { ANCHO, PROFUNDIDAD } from "./casa-citra";

/**
 * Casa Citra's guided tour: fixed camera stops, each with the render made from that exact
 * frame. The viewer flies to a stop, then the 3D fades into the render, so the photo lines up
 * with the model pixel for pixel.
 *
 * How a render is made for a stop:
 *   1. Open the project page with `?vistas=captura`, choose "Recorrido", go to the stop and
 *      press "Descargar captura": a 1920 × 1080 PNG of the model from that camera.
 *   2. Give that PNG to the image model (Higgsfield · Nano Banana, Flux Kontext…) as the
 *      start image and ask for materials, furniture and light, keeping walls, openings and
 *      framing exactly as they are.
 *   3. Save the result as public/projects/casa-citra/vistas/<id>.webp; the viewer finds it.
 * A 16:9 render made this way lines up with the 3D and replaces it seamlessly. A render of any
 * other shape (portrait, freely reframed) is shown whole as a photo over a blurred backdrop.
 * Changing a stop's camera means making its render again.
 */

/** Width / height of every render. The viewer crops it like the 3D, so both stay aligned. */
export const VISTA_ASPECTO = 16 / 9;
/** Capture size handed to the image model. */
export const CAPTURA = { width: 1920, height: 1080 };

/** Finished floor of each level (same as NIVELES in casa-citra-3d). */
const PISO = [0, 2.45, 5.35];
/** Eye height of a standing person. */
const OJOS = 1.55;

type Punto = [number, number, number];

/**
 * A point given on the architect's plan (meters from the top-left corner of the sheets) at a
 * height above a level's floor → scene coordinates (house centered, +X plan right, +Z plan down).
 */
function enPlanta(x: number, y: number, nivel: number, altura = OJOS): Punto {
  return [x - ANCHO / 2, PISO[nivel] + altura, y - PROFUNDIDAD / 2];
}

export type Vista = {
  id: string;
  nombre: string;
  /** Where it is: "Exterior", "Primer piso"… */
  lugar: string;
  descripcion: string;
  interior: boolean;
  camara: {
    position: Punto;
    target: Punto;
    /** Vertical field of view in degrees, for a 16:9 frame. */
    fov: number;
  };
  /** The render made from this camera; until there is one, the stop shows the 3D. */
  render?: string;
};

const RENDERS = "/projects/casa-citra/vistas";
/** Path the render of a stop is expected at (see the steps above). */
export const renderDe = (id: string) => `${RENDERS}/${id}.webp`;

export const VISTAS_CASA_CITRA: Vista[] = [
  {
    id: "llegada",
    nombre: "Llegada desde el bosque",
    lugar: "Exterior",
    descripcion: "La caja blanca sobre pilotes, con la loggia del primer piso hacia la calle.",
    interior: false,
    camara: { position: [-21, 1.7, 11.5], target: [0, 3.4, 0.6], fov: 40 },
  },
  {
    id: "cochera",
    nombre: "Bajo los pilotes",
    lugar: "Exterior",
    descripcion: "La cochera semicubierta y el volumen curvo de madera de la planta baja.",
    interior: false,
    camara: { position: [-11, 1.6, 12.5], target: [1.5, 1.4, 1.2], fov: 42 },
  },
  {
    id: "estudio",
    nombre: "Estudio",
    lugar: "Planta baja",
    descripcion: "Espacio de trabajo con mesa para cuatro, junto a la kitchenette.",
    interior: true,
    camara: { position: enPlanta(4.0, 3.55, 0), target: enPlanta(0.6, 1.7, 0, 1.2), fov: 62 },
  },
  {
    id: "estar",
    nombre: "Estar y comedor",
    lugar: "Primer piso",
    descripcion: "Un solo ambiente abierto a la cocina y a la terraza cubierta del norte.",
    interior: true,
    camara: { position: enPlanta(7.9, 5.9, 1), target: enPlanta(1.0, 3.2, 1, 1.2), fov: 62 },
  },
  {
    id: "cocina",
    nombre: "Cocina",
    lugar: "Primer piso",
    descripcion: "Cocina integrada con isla y desayunador, mirando al bosque.",
    interior: true,
    camara: { position: enPlanta(2.4, 5.9, 1), target: enPlanta(8.0, 3.6, 1, 1.2), fov: 62 },
  },
  {
    id: "suite",
    nombre: "Dormitorio en suite",
    lugar: "Primer piso",
    descripcion: "Dormitorio principal con baño propio y ventana corrida al oeste.",
    interior: true,
    camara: { position: enPlanta(9.45, 3.1, 1), target: enPlanta(11.6, 6.4, 1, 1.1), fov: 64 },
  },
  {
    id: "quincho",
    nombre: "Quincho",
    lugar: "Terraza",
    descripcion: "Quincho cerrado con mesa para diez y parrilla, abierto a la terraza mirador.",
    interior: true,
    camara: { position: enPlanta(11.8, 1.6, 2), target: enPlanta(7.4, 5.8, 2, 1.2), fov: 62 },
  },
  {
    id: "mirador",
    nombre: "Terraza mirador",
    lugar: "Terraza",
    descripcion: "Sobre las copas de los pinos, con alero y cantero.",
    interior: false,
    camara: { position: enPlanta(7.3, 6.2, 2), target: enPlanta(0.3, 2.4, 2, 1.0), fov: 58 },
  },
];

/**
 * Vertical field of view that shows the same picture as a 16:9 render drawn with
 * `object-fit: cover` in a frame of aspect `aspecto` (width / height): on a wider frame the
 * render is cropped top and bottom, so the camera narrows; on a taller one it is cropped at
 * the sides and the vertical angle stays.
 */
export function fovParaMarco(fov: number, aspecto: number): number {
  if (aspecto <= VISTA_ASPECTO) return fov;
  const mitad = (fov * Math.PI) / 360;
  return (Math.atan((Math.tan(mitad) * VISTA_ASPECTO) / aspecto) * 360) / Math.PI;
}
