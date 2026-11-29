import { useEffect, useRef } from "react";

export default function CatCanvas({ mode, className }: { mode: "laptop" | "play"; className: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let cancelled = false;
    let unmount: (() => void) | undefined;

    const start = async () => {
      try {
        const { mountCatScene } = await import("../lib/cat-scene.js");
        if (!cancelled) unmount = mountCatScene(canvas, mode);
      } catch (error) {
        if (!cancelled) console.warn("[cat] No se pudo iniciar la escena 3D.", error);
      }
    };

    const observer = "IntersectionObserver" in window ? new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer?.disconnect();
        void start();
      }
    }) : null;
    if (observer) observer.observe(canvas);
    else void start();

    return () => {
      cancelled = true;
      observer?.disconnect();
      unmount?.();
    };
  }, [mode]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
