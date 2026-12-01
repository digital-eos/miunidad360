"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import {
  CAPTURA,
  VISTA_ASPECTO,
  VISTAS_CASA_CITRA,
  fovParaMarco,
  renderDe,
  type Vista,
} from "@/lib/proyectos/casa-citra-vistas";

/**
 * A render within this much of 16:9 was made from the stop's capture: it is drawn over the 3D
 * and lines up with it. Any other shape was framed freely, so it is shown as a photo instead.
 */
const TOLERANCIA_ASPECTO = 0.06;

/** Field of view of the free 3D view (the Canvas default). */
const FOV_MODELO = 35;
const NEAR_MODELO = 0.5;
/** Inside a room the walls come close: a shorter near plane keeps them from being cut. */
const NEAR_INTERIOR = 0.08;

/** `?vistas=captura` on the page URL: the tour framed 16:9 with a download button per stop. */
export function useModoCaptura() {
  const [captura] = useState(
    () => typeof window !== "undefined" && new URLSearchParams(window.location.search).get("vistas") === "captura"
  );
  return captura;
}

/**
 * Lens of the camera: at a stop, the stop's angle adjusted to the frame so the 3D shows the
 * same crop as the render drawn with object-fit: cover; otherwise the free view's lens.
 * It eases over the flight, so the lens has settled when the camera lands.
 */
export function LenteVista({ parada }: { parada: Vista | null }) {
  const get = useThree((s) => s.get);

  useEffect(() => {
    const camera = get().camera as THREE.PerspectiveCamera;
    camera.near = parada?.interior ? NEAR_INTERIOR : NEAR_MODELO;
    camera.updateProjectionMatrix();
  }, [get, parada]);

  useFrame((state, delta) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    const { size } = state;
    const objetivo = parada ? fovParaMarco(parada.camara.fov, size.width / size.height) : FOV_MODELO;
    if (Math.abs(camera.fov - objetivo) < 0.01) {
      if (camera.fov !== objetivo) {
        camera.fov = objetivo;
        camera.updateProjectionMatrix();
      }
      return;
    }
    camera.fov = THREE.MathUtils.damp(camera.fov, objetivo, 4, delta);
    camera.updateProjectionMatrix();
  });

  return null;
}

/**
 * Inside a room the sun only enters through the windows and the walls go dark grey. A soft
 * fill, only at interior stops, keeps the 3D readable and gives the image model a clear
 * capture to work from.
 */
export function LuzInterior({ parada }: { parada: Vista | null }) {
  const luz = useRef<THREE.HemisphereLight>(null);
  useFrame((_, delta) => {
    if (!luz.current) return;
    const objetivo = parada?.interior ? 1.6 : 0;
    luz.current.intensity = THREE.MathUtils.damp(luz.current.intensity, objetivo, 3, delta);
    luz.current.visible = luz.current.intensity > 0.01;
  });
  return <hemisphereLight ref={luz} args={["#fff8ee", "#d8d2c6", 0]} visible={false} />;
}

/**
 * The stop's render over the canvas. It is looked for at `render`, or at the stop's default
 * path: dropping the file in public/projects/casa-citra/vistas/ is enough. Without a file the
 * stop just shows the 3D.
 *
 * A 16:9 render made from the capture covers the canvas and lines up with the model. A render
 * of another shape (a portrait photo, say) does not match the camera, so it is shown whole,
 * centered over a blurred copy of itself.
 */
export function RenderVista({ parada, visible }: { parada: Vista | null; visible: boolean }) {
  const src = parada ? (parada.render ?? renderDe(parada.id)) : null;
  /** Width / height of each render that loaded; "falta" for those missing. */
  const [estado, setEstado] = useState<Record<string, number | "falta">>({});
  /** The visitor switched back to the 3D on this render (each new stop starts on the render). */
  const [modeloEn, setModeloEn] = useState<string | null>(null);
  const verModelo = modeloEn !== null && modeloEn === src;

  // Start loading as soon as the flight starts, so the image is ready when the camera lands.
  useEffect(() => {
    if (!src || estado[src]) return;
    const img = new Image();
    img.onload = () => setEstado((e) => ({ ...e, [src]: img.naturalWidth / img.naturalHeight }));
    img.onerror = () => setEstado((e) => ({ ...e, [src]: "falta" }));
    img.src = src;
  }, [src, estado]);

  const aspecto = src ? estado[src] : undefined;
  const hay = typeof aspecto === "number";
  const alineado = hay && Math.abs(aspecto / VISTA_ASPECTO - 1) <= TOLERANCIA_ASPECTO;
  const mostrar = hay && visible && !verModelo;

  return (
    <>
      <AnimatePresence>
        {mostrar && src ? (
          alineado ? (
            <motion.img
              key={src}
              src={src}
              alt={parada ? `${parada.nombre}: render` : ""}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.9, ease: "easeInOut" }}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              draggable={false}
            />
          ) : (
            <motion.div
              key={src}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.7, ease: "easeInOut" }}
              className="pointer-events-none absolute inset-0 overflow-hidden"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- decorative backdrop */}
              <img
                src={src}
                alt=""
                aria-hidden
                className="absolute inset-0 h-full w-full scale-110 object-cover blur-2xl brightness-[0.55]"
                draggable={false}
              />
              <div className="absolute inset-0 flex items-start justify-center px-3 pt-16 pb-52 sm:items-center sm:px-6 sm:py-6">
                <motion.img
                  src={src}
                  alt={parada ? `${parada.nombre}: render` : ""}
                  initial={{ scale: 0.97 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                  className="max-h-full max-w-full rounded-lg object-contain shadow-2xl"
                  draggable={false}
                />
              </div>
            </motion.div>
          )
        ) : null}
      </AnimatePresence>
      {hay && visible ? (
        <button
          type="button"
          onClick={() => setModeloEn(verModelo ? null : src)}
          aria-pressed={verModelo}
          className="viewer-panel absolute right-3 bottom-[13.5rem] z-10 px-3 py-1.5 text-xs font-medium sm:top-4 sm:right-4 sm:bottom-auto"
        >
          {verModelo ? "Ver render" : "Ver modelo 3D"}
        </button>
      ) : null}
    </>
  );
}

/** Downloads the canvas as the stop's 1920 × 1080 capture (the canvas is framed 16:9 here). */
function descargarCaptura(desde: HTMLElement, id: string) {
  const origen = desde.closest("[data-visor]")?.querySelector("canvas");
  if (!origen) return;
  const lienzo = document.createElement("canvas");
  lienzo.width = CAPTURA.width;
  lienzo.height = CAPTURA.height;
  lienzo.getContext("2d")?.drawImage(origen, 0, 0, CAPTURA.width, CAPTURA.height);
  lienzo.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `casa-citra-${id}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}

/** The tour's card: where we are, the stops, previous / next. */
export function PanelRecorrido({
  parada,
  enParada,
  captura,
  onIr,
  onSalir,
}: {
  parada: number;
  enParada: boolean;
  captura: boolean;
  onIr: (i: number) => void;
  onSalir: () => void;
}) {
  const v = VISTAS_CASA_CITRA[parada];
  const total = VISTAS_CASA_CITRA.length;
  const ref = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);

  // Keep the current stop's chip in view.
  useEffect(() => {
    const chip = chipsRef.current?.querySelector<HTMLElement>(`[data-parada="${parada}"]`);
    chip?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [parada]);

  return (
    <div
      ref={ref}
      className="viewer-panel absolute right-3 bottom-3 left-3 z-10 p-3 sm:right-auto sm:bottom-4 sm:left-4 sm:w-[26rem] sm:p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <AnimatePresence mode="wait">
          <motion.div
            key={v.id}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2 }}
            className="min-w-0"
          >
            <p className="label-caps text-foreground-subtle">
              {v.lugar} · {parada + 1} / {total}
            </p>
            <p className="mt-1 font-display text-xl leading-tight">{v.nombre}</p>
            <p className="mt-1 text-sm leading-relaxed text-foreground-muted">{v.descripcion}</p>
          </motion.div>
        </AnimatePresence>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() => onIr(parada - 1)}
            aria-label="Vista anterior"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border-subtle transition-colors hover:border-primary hover:text-primary"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => onIr(parada + 1)}
            aria-label="Vista siguiente"
            className="flex h-9 w-9 items-center justify-center rounded-md border border-border-subtle transition-colors hover:border-primary hover:text-primary"
          >
            →
          </button>
        </div>
      </div>

      <div ref={chipsRef} className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1">
        {VISTAS_CASA_CITRA.map((s, i) => (
          <button
            key={s.id}
            type="button"
            data-parada={i}
            aria-current={i === parada}
            onClick={() => onIr(i)}
            className={cn(
              "shrink-0 rounded-md border px-2.5 py-1 text-xs whitespace-nowrap transition-colors",
              i === parada
                ? "border-primary bg-primary-soft text-foreground"
                : "border-border-subtle text-foreground-muted hover:text-foreground"
            )}
          >
            {s.nombre}
          </button>
        ))}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onSalir}
          className="text-xs text-foreground-muted transition-colors hover:text-foreground"
        >
          ← Volver a la maqueta
        </button>
        {captura ? (
          <button
            type="button"
            disabled={!enParada}
            onClick={() => ref.current && descargarCaptura(ref.current, v.id)}
            className="rounded-md border border-border-subtle px-3 py-1.5 text-xs font-medium transition-colors hover:border-primary hover:text-primary disabled:opacity-40"
          >
            Descargar captura {CAPTURA.width}×{CAPTURA.height}
          </button>
        ) : null}
      </div>
    </div>
  );
}
