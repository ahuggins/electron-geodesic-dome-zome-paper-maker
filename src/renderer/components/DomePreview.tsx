import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { DomeScene } from '@/render3d/scene.ts';
import type { Solid } from '../types.ts';

interface Props {
  data: Solid;
  radius: number;
  /** Indexes of the faces shown as windows. */
  windows: ReadonlySet<number>;
  onToggleWindow: (face: number) => void;
  onAllWindows: () => void;
  onClearWindows: () => void;
}

export function DomePreview({ data, radius, windows, onToggleWindow, onAllWindows, onClearWindows }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<DomeScene>(null);

  useEffect(() => {
    const scene = new DomeScene(containerRef.current!);
    sceneRef.current = scene;
    return () => scene.dispose();
  }, []);

  useEffect(() => {
    sceneRef.current!.onPanelClick = onToggleWindow;
  }, [onToggleWindow]);

  useEffect(() => {
    sceneRef.current!.setWindows(windows);
  }, [windows]);

  useEffect(() => {
    sceneRef.current!.setDome(data, radius);
  }, [data, radius]);

  return (
    <div className="relative size-full bg-neutral-100 dark:bg-neutral-900">
      <div ref={containerRef} className="size-full overflow-hidden" />
      <div className="absolute bottom-3 left-3 flex items-center gap-3 text-sm text-muted-foreground">
        <Button
          variant="outline"
          size="sm"
          onClick={onAllWindows}
          disabled={windows.size === data.faces.length}
        >
          All windows
        </Button>
        <Button variant="outline" size="sm" onClick={onClearWindows} disabled={windows.size === 0}>
          Clear windows
        </Button>
        <span>
          {windows.size === 0
            ? 'Click a panel to make it a window'
            : `${windows.size} window${windows.size === 1 ? '' : 's'}`}
        </span>
      </div>
    </div>
  );
}
