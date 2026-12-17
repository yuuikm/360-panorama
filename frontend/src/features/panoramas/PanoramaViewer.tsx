import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Annotation } from '../../shared/types';
import { createHotspotElement, normalizePosition } from '../annotations/annotationTemplates';
import { Loader2, ZoomIn, ZoomOut, RotateCcw, Maximize2, Minimize2, Hand } from 'lucide-react';

interface PanoramaViewerProps {
  imageUrl: string;
  width?: number | null;
  height?: number | null;
  annotations?: Annotation[];
  isEditMode?: boolean;
  /** Click position on the image in percent (0..100, y counted from the top). */
  onCoordsClick?: (x: number, y: number) => void;
  onAnnotationSelect?: (annotation: Annotation) => void;
  onNavigate?: (targetPanoramaId: number) => void;
  onOpenVideo?: (annotation: Annotation) => void;
  selectedAnnotationId?: number | null;
  showFullscreenButton?: boolean;
  className?: string;
}

interface ViewState {
  scale: number;
  tx: number;
  ty: number;
}

const MAX_ZOOM = 4; // relative to the "fill the screen" scale
const CLICK_MOVE_TOLERANCE = 6;
const CLICK_MAX_DURATION = 400;

/**
 * Flat (non-360) panorama viewer.
 * The image always covers the whole viewport; the user drags it left/right (and up/down
 * when it is cropped vertically) and zooms with the wheel, pinch or the +/- buttons.
 */
export const PanoramaViewer: React.FC<PanoramaViewerProps> = ({
  imageUrl,
  annotations = [],
  isEditMode = false,
  onCoordsClick,
  onAnnotationSelect,
  onNavigate,
  onOpenVideo,
  selectedAnnotationId,
  showFullscreenButton = true,
  className = '',
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Natural size is stored together with its URL, so a stale size from the previous image is never used
  const [loaded, setLoaded] = useState<{ url: string; w: number; h: number } | null>(null);
  const [errorUrl, setErrorUrl] = useState<string | null>(null);
  const natural = loaded && loaded.url === imageUrl ? { w: loaded.w, h: loaded.h } : null;
  const loadError = errorUrl === imageUrl;
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [view, setViewState] = useState<ViewState>({ scale: 1, tx: 0, ty: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const viewRef = useRef(view);
  const naturalRef = useRef(natural);
  const viewportRef = useRef(viewport);
  naturalRef.current = natural;
  viewportRef.current = viewport;

  const minScale = natural && viewport.w && viewport.h
    ? Math.max(viewport.w / natural.w, viewport.h / natural.h)
    : 1;

  /** Keep the image covering the viewport: no empty edges. */
  const clampView = useCallback((v: ViewState): ViewState => {
    const nat = naturalRef.current;
    const vp = viewportRef.current;
    if (!nat || !vp.w || !vp.h) return v;

    const fill = Math.max(vp.w / nat.w, vp.h / nat.h);
    const scale = Math.min(fill * MAX_ZOOM, Math.max(fill, v.scale));
    const w = nat.w * scale;
    const h = nat.h * scale;
    const tx = Math.min(0, Math.max(vp.w - w, v.tx));
    const ty = Math.min(0, Math.max(vp.h - h, v.ty));
    return { scale, tx, ty };
  }, []);

  const setView = useCallback(
    (next: ViewState) => {
      const clamped = clampView(next);
      viewRef.current = clamped;
      setViewState(clamped);
    },
    [clampView]
  );

  /** Fit image to fill the viewport, centered. */
  const resetView = useCallback(() => {
    const nat = naturalRef.current;
    const vp = viewportRef.current;
    if (!nat || !vp.w || !vp.h) return;
    const scale = Math.max(vp.w / nat.w, vp.h / nat.h);
    setView({ scale, tx: (vp.w - nat.w * scale) / 2, ty: (vp.h - nat.h * scale) / 2 });
  }, [setView]);

  /** Zoom keeping the given viewport point fixed. */
  const zoomAt = useCallback(
    (factor: number, px?: number, py?: number) => {
      const vp = viewportRef.current;
      const cur = viewRef.current;
      const cx = px ?? vp.w / 2;
      const cy = py ?? vp.h / 2;
      const nextScale = cur.scale * factor;
      const imgX = (cx - cur.tx) / cur.scale;
      const imgY = (cy - cur.ty) / cur.scale;
      setView({ scale: nextScale, tx: cx - imgX * nextScale, ty: cy - imgY * nextScale });
    },
    [setView]
  );

  // Show the drag hint again for every new image
  useEffect(() => {
    setShowHint(true);
  }, [imageUrl]);

  const handleImageReady = useCallback(
    (img: HTMLImageElement | null) => {
      if (!img || !img.complete || !img.naturalWidth) return;
      setLoaded((prev) =>
        prev && prev.url === imageUrl && prev.w === img.naturalWidth && prev.h === img.naturalHeight
          ? prev
          : { url: imageUrl, w: img.naturalWidth, h: img.naturalHeight }
      );
    },
    [imageUrl]
  );

  // Track viewport size
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const update = () => setViewport({ w: el.clientWidth, h: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Initial fit once the image is loaded; keep the same center on resize
  const fittedFor = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!loaded || loaded.url !== imageUrl || !viewport.w || !viewport.h) return;
    if (fittedFor.current !== imageUrl) {
      fittedFor.current = imageUrl;
      resetView();
      return;
    }
    setView(viewRef.current);
  }, [loaded, viewport, imageUrl, resetView, setView]);

  // Wheel zoom (non-passive so the page does not scroll)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * 0.0015);
      zoomAt(factor, e.clientX - rect.left, e.clientY - rect.top);
      setShowHint(false);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // Fullscreen tracking
  useEffect(() => {
    const onChange = () => setIsFullscreen(document.fullscreenElement === wrapperRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      wrapperRef.current?.requestFullscreen?.().catch(() => {});
    }
  };

  // Pointer handling: drag to pan, two fingers to pinch-zoom, short tap = click
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    moved: boolean;
    lastX: number;
    lastY: number;
    pinchDist: number | null;
  } | null>(null);

  const isOnHotspot = (target: EventTarget | null) =>
    !!(target as HTMLElement | null)?.closest?.('.custom-panorama-hotspot, .viewer-control');

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isOnHotspot(e.target)) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);

    if (pointers.current.size === 1) {
      gesture.current = {
        startX: e.clientX,
        startY: e.clientY,
        startTime: Date.now(),
        moved: false,
        lastX: e.clientX,
        lastY: e.clientY,
        pinchDist: null,
      };
      setIsDragging(true);
    } else if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = Array.from(pointers.current.values());
      gesture.current.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      gesture.current.moved = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;

    if (pointers.current.size >= 2) {
      const [a, b] = Array.from(pointers.current.values());
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const rect = containerRef.current!.getBoundingClientRect();
      if (g.pinchDist) {
        zoomAt(dist / g.pinchDist, (a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top);
      }
      g.pinchDist = dist;
      return;
    }

    const dx = e.clientX - g.lastX;
    const dy = e.clientY - g.lastY;
    g.lastX = e.clientX;
    g.lastY = e.clientY;
    if (
      Math.abs(e.clientX - g.startX) > CLICK_MOVE_TOLERANCE ||
      Math.abs(e.clientY - g.startY) > CLICK_MOVE_TOLERANCE
    ) {
      g.moved = true;
      setShowHint(false);
    }
    const cur = viewRef.current;
    setView({ ...cur, tx: cur.tx + dx, ty: cur.ty + dy });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    const g = gesture.current;

    if (pointers.current.size === 1 && g) {
      // One finger left after pinch: continue panning from it, never treat as click
      const [rest] = Array.from(pointers.current.values());
      g.lastX = rest.x;
      g.lastY = rest.y;
      g.pinchDist = null;
      return;
    }
    if (pointers.current.size > 0) return;

    setIsDragging(false);
    gesture.current = null;

    if (!g || g.moved || Date.now() - g.startTime > CLICK_MAX_DURATION) return;
    if (!isEditMode || !onCoordsClick || !naturalRef.current) return;

    const rect = containerRef.current!.getBoundingClientRect();
    const cur = viewRef.current;
    const nat = naturalRef.current;
    const x = ((e.clientX - rect.left - cur.tx) / (nat.w * cur.scale)) * 100;
    const y = ((e.clientY - rect.top - cur.ty) / (nat.h * cur.scale)) * 100;
    if (x >= 0 && x <= 100 && y >= 0 && y <= 100) {
      onCoordsClick(Number(x.toFixed(2)), Number(y.toFixed(2)));
    }
  };

  const imgW = natural ? natural.w * view.scale : 0;
  const imgH = natural ? natural.h * view.scale : 0;
  const isReady = !!natural && !loadError;
  const canZoomIn = view.scale < minScale * MAX_ZOOM - 1e-6;
  const canZoomOut = view.scale > minScale + 1e-6;

  return (
    <div
      ref={wrapperRef}
      className={`relative overflow-hidden w-full h-full bg-slate-950 select-none ${className}`}
    >
      <div
        ref={containerRef}
        className={`absolute inset-0 touch-none ${
          isEditMode ? 'cursor-crosshair' : isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={(e) => {
          if (isEditMode || isOnHotspot(e.target)) return;
          const rect = containerRef.current!.getBoundingClientRect();
          zoomAt(1.6, e.clientX - rect.left, e.clientY - rect.top);
        }}
      >
        <img
          key={imageUrl}
          src={imageUrl}
          alt=""
          draggable={false}
          ref={handleImageReady}
          onLoad={(e) => handleImageReady(e.currentTarget)}
          onError={() => setErrorUrl(imageUrl)}
          className="absolute top-0 left-0 max-w-none pointer-events-none"
          style={{
            width: natural?.w,
            height: natural?.h,
            transform: `translate3d(${view.tx}px, ${view.ty}px, 0) scale(${view.scale})`,
            transformOrigin: '0 0',
            willChange: 'transform',
            visibility: isReady ? 'visible' : 'hidden',
          }}
        />

        {/* Hotspots are positioned in screen space so they keep their size while zooming */}
        {isReady &&
          annotations.map((annotation) => {
            const pos = normalizePosition(annotation.position || {});
            return (
              <Hotspot
                key={annotation.id}
                annotation={annotation}
                left={view.tx + (pos.x / 100) * imgW}
                top={view.ty + (pos.y / 100) * imgH}
                isSelected={selectedAnnotationId === annotation.id}
                onSelect={onAnnotationSelect}
                onNavigate={onNavigate}
                onOpenVideo={onOpenVideo}
              />
            );
          })}
      </div>

      {/* Controls */}
      {isReady && (
        <div className="viewer-control absolute bottom-4 right-4 z-30 flex flex-col gap-1.5">
          <ControlButton title="Приблизить" onClick={() => zoomAt(1.4)} disabled={!canZoomIn}>
            <ZoomIn className="w-4 h-4" />
          </ControlButton>
          <ControlButton title="Отдалить" onClick={() => zoomAt(1 / 1.4)} disabled={!canZoomOut}>
            <ZoomOut className="w-4 h-4" />
          </ControlButton>
          <ControlButton title="Сбросить вид" onClick={resetView}>
            <RotateCcw className="w-4 h-4" />
          </ControlButton>
          {showFullscreenButton && document.fullscreenEnabled && (
            <ControlButton
              title={isFullscreen ? 'Выйти из полноэкранного режима' : 'На весь экран'}
              onClick={toggleFullscreen}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </ControlButton>
          )}
        </div>
      )}

      {/* Drag hint */}
      {isReady && showHint && !isEditMode && (imgW > viewport.w + 1 || imgH > viewport.h + 1) && (
        <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 z-20 px-3.5 py-2 rounded-full bg-slate-900/80 backdrop-blur-md border border-slate-700 text-white text-xs font-semibold flex items-center gap-2 shadow-xl">
          <Hand className="w-4 h-4 text-indigo-300" />
          Потяните, чтобы осмотреться
        </div>
      )}

      {/* Loading */}
      {!natural && !loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/80 backdrop-blur-sm text-white">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-400 mb-3" />
          <p className="text-sm font-medium">Загрузка панорамы...</p>
        </div>
      )}

      {/* Error */}
      {loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-900/90 text-white p-6 text-center">
          <p className="text-base font-semibold text-red-400 mb-2">Не удалось загрузить изображение панорамы</p>
          <p className="text-xs text-slate-400 max-w-sm">
            Убедитесь, что изображение доступно и имеет правильный формат.
          </p>
        </div>
      )}
    </div>
  );
};

const ControlButton: React.FC<{
  title: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}> = ({ title, onClick, disabled, children }) => (
  <button
    type="button"
    title={title}
    onClick={onClick}
    disabled={disabled}
    className="w-10 h-10 rounded-xl bg-slate-900/85 backdrop-blur-md border border-slate-700 text-white flex items-center justify-center shadow-xl hover:bg-slate-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
  >
    {children}
  </button>
);

interface HotspotProps {
  annotation: Annotation;
  left: number;
  top: number;
  isSelected: boolean;
  onSelect?: (annotation: Annotation) => void;
  onNavigate?: (targetPanoramaId: number) => void;
  onOpenVideo?: (annotation: Annotation) => void;
}

/** Wraps the shared hotspot markup (createHotspotElement) in an absolutely positioned node. */
const Hotspot: React.FC<HotspotProps> = React.memo(
  ({ annotation, left, top, isSelected, onSelect, onNavigate, onOpenVideo }) => {
    const ref = useRef<HTMLDivElement>(null);

    // Parents often pass inline callbacks; keep them in refs so panning does not rebuild markup
    const callbacks = useRef({ onSelect, onNavigate, onOpenVideo });
    callbacks.current = { onSelect, onNavigate, onOpenVideo };
    const hasSelect = !!onSelect;
    const hasNavigate = !!onNavigate;
    const hasOpenVideo = !!onOpenVideo;

    useLayoutEffect(() => {
      if (!ref.current) return;
      createHotspotElement(
        ref.current,
        annotation,
        hasSelect ? (a) => callbacks.current.onSelect?.(a) : undefined,
        hasNavigate ? (id) => callbacks.current.onNavigate?.(id) : undefined,
        isSelected,
        hasOpenVideo ? (a) => callbacks.current.onOpenVideo?.(a) : undefined
      );
    }, [annotation, isSelected, hasSelect, hasNavigate, hasOpenVideo]);

    return (
      <div
        ref={ref}
        data-annotation-id={annotation.id}
        className="absolute"
        style={{ left, top }}
        onPointerDown={(e) => e.stopPropagation()}
      />
    );
  }
);
