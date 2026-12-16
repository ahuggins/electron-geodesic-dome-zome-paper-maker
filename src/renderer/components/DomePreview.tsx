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
    let scene: DomeScene;
    try {
      scene = new DomeScene(containerRef.current!);
    } catch {
      // Without 3D graphics the rest of the app, printing included, still works.
      containerRef.current!.textContent =
        'The 3D preview could not start. Quit and reopen the app to try again.';
      containerRef.current!.classList.add('grid', 'place-items-center', 'text-sm');
      return;
    }
    sceneRef.current = scene;
    return () => {
      sceneRef.current = null;
      scene.dispose();
    };
  }, []);

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.onPanelClick = onToggleWindow;
  }, [onToggleWindow]);

  useEffect(() => {
    sceneRef.current?.setWindows(windows);
  }, [windows]);

  useEffect(() => {
    sceneRef.current?.setDome(data, radius);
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
