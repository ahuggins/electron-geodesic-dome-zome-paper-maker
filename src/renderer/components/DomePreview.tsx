import { useEffect, useRef } from 'react';
import { DomeScene } from '@/render3d/scene.ts';
import type { Solid } from '../types.ts';

export function DomePreview({ data, radius }: { data: Solid; radius: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DomeScene>(null);

  useEffect(() => {
    const scene = new DomeScene(containerRef.current!);
    sceneRef.current = scene;
    return () => scene.dispose();
  }, []);

  useEffect(() => {
    sceneRef.current!.setDome(data, radius);
  }, [data, radius]);

  return <div ref={containerRef} className="size-full overflow-hidden bg-neutral-100 dark:bg-neutral-900" />;
}
