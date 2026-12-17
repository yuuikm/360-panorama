import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { getObjectApi } from '../../shared/api/objects';
import { getPanoramaApi } from '../../shared/api/panoramas';
import {
  createAnnotationApi,
  updateAnnotationApi,
  deleteAnnotationApi,
} from '../../shared/api/annotations';
import { Panorama, PanoramaObject, Annotation } from '../../shared/types';
import { PanoramaViewer } from '../../features/panoramas/PanoramaViewer';
import { AnnotationSidebar } from '../../features/annotations/AnnotationSidebar';
import { getTemplate } from '../../features/annotations/annotationTemplates';
import { VideoModal } from '../../features/annotations/VideoModal';
import {
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Compass,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export const PanoramaEditorPage: React.FC = () => {
  const { id, panoramaId } = useParams<{ id: string; panoramaId: string }>();
  const objectId = Number(id);
  const currentPanoramaId = Number(panoramaId);
  const navigate = useNavigate();

  const [object, setObject] = useState<PanoramaObject | null>(null);
  const [panorama, setPanorama] = useState<Panorama | null>(null);
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [selectedAnnotation, setSelectedAnnotation] = useState<Annotation | null>(null);
  const [activeTemplateKey, setActiveTemplateKey] = useState<string | null>(null);
  const [isRepositioning, setIsRepositioning] = useState(false);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [videoAnnotation, setVideoAnnotation] = useState<Annotation | null>(null);
  const closeVideo = useCallback(() => setVideoAnnotation(null), []);

  // Cancel tool/repositioning on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveTemplateKey(null);
        setIsRepositioning(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Load object and current panorama
  useEffect(() => {
    const loadData = async () => {
      try {
        setIsLoading(true);
        const [objRes, panRes] = await Promise.all([
          getObjectApi(objectId),
          getPanoramaApi(currentPanoramaId),
        ]);
        setObject(objRes.data);
        setPanorama(panRes.data);
        setAnnotations(panRes.data.annotations || []);
      } catch (err) {
        console.error('Failed to load panorama:', err);
        navigate(`/admin/objects/${objectId}`);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [objectId, currentPanoramaId, navigate]);

  // Place new annotation by clicking on the panorama
  const handleCoordsClick = async (x: number, y: number) => {
    // 1. If currently repositioning an existing annotation
    if (isRepositioning && selectedAnnotation) {
      await handleUpdateAnnotation({ position: { x, y } });
      setIsRepositioning(false);
      return;
    }

    if (!activeTemplateKey || isPreviewMode) return;

    const template = getTemplate(activeTemplateKey);

    const position = { x, y };

    // If template is nav, pick the first other panorama as a smart default target
    const defaultContent = { ...template.defaultContent };
    if (template.type === 'nav' && object?.panoramas) {
      const other = object.panoramas.find((p) => p.id !== currentPanoramaId);
      if (other) {
        defaultContent.target_panorama_id = other.id;
        defaultContent.title = `В ${other.title}`;
      }
    }

    try {
      setIsSaving(true);
      const res = await createAnnotationApi(currentPanoramaId, {
        type: template.type,
        template_key: template.key,
        position,
        content: defaultContent,
        style: template.defaultStyle,
      });

      const newAnnotation = res.data;
      setAnnotations((prev) => [...prev, newAnnotation]);
      setSelectedAnnotation(newAnnotation);
      setActiveTemplateKey(null); // finished placing
    } catch (err: any) {
      alert(err?.message || 'Ошибка создания элемента');
    } finally {
      setIsSaving(false);
    }
  };

  // Batch rapid edits (typing, nudge clicks) into one PATCH per annotation
  const SAVE_DELAY_MS = 500;
  const pendingSaves = useRef(new Map<number, { fields: Partial<Annotation>; timer: number }>());

  const flushSave = useCallback(async (annotationId: number) => {
    const pending = pendingSaves.current.get(annotationId);
    if (!pending) return;
    window.clearTimeout(pending.timer);
    pendingSaves.current.delete(annotationId);
    try {
      setIsSaving(true);
      await updateAnnotationApi(annotationId, pending.fields);
    } catch (err: any) {
      console.error('Update failed:', err);
    } finally {
      setIsSaving(false);
    }
  }, []);

  const scheduleSave = (annotationId: number, fields: Partial<Annotation>) => {
    const existing = pendingSaves.current.get(annotationId);
    if (existing) window.clearTimeout(existing.timer);
    const timer = window.setTimeout(() => flushSave(annotationId), SAVE_DELAY_MS);
    pendingSaves.current.set(annotationId, { fields: { ...existing?.fields, ...fields }, timer });
  };

  // Send unsaved edits when leaving the editor or switching panoramas
  useEffect(() => {
    const pending = pendingSaves.current;
    return () => {
      Array.from(pending.keys()).forEach((id) => flushSave(id));
    };
  }, [currentPanoramaId, flushSave]);

  // Update annotation properties
  const handleUpdateAnnotation = async (updatedFields: Partial<Annotation>) => {
    if (!selectedAnnotation) return;

    const updatedAnnotation = { ...selectedAnnotation, ...updatedFields };
    setSelectedAnnotation(updatedAnnotation);
    setAnnotations((prev) =>
      prev.map((a) => (a.id === selectedAnnotation.id ? updatedAnnotation : a))
    );

    scheduleSave(selectedAnnotation.id, updatedFields);
  };

  // Replace annotation with fresh server data (e.g. after video upload/removal)
  const handleAnnotationReplaced = (updated: Annotation) => {
    setAnnotations((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    setSelectedAnnotation((prev) => (prev?.id === updated.id ? updated : prev));
  };

  // Delete annotation
  const handleDeleteAnnotation = async (annotationId: number) => {
    try {
      setIsSaving(true);
      const pending = pendingSaves.current.get(annotationId);
      if (pending) {
        window.clearTimeout(pending.timer);
        pendingSaves.current.delete(annotationId);
      }
      await deleteAnnotationApi(annotationId);
      setAnnotations((prev) => prev.filter((a) => a.id !== annotationId));
      if (selectedAnnotation?.id === annotationId) {
        setSelectedAnnotation(null);
      }
    } catch (err: any) {
      alert(err?.message || 'Ошибка удаления');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !panorama || !object) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-white">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-400 mx-auto" />
      </div>
    );
  }

  const tourPanoramas = object.panoramas || [];
  const currentTourIndex = tourPanoramas.findIndex((p) => p.id === currentPanoramaId);
  const otherPanoramas = tourPanoramas.filter((p) => p.id !== currentPanoramaId);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white">
      {/* Top Bar */}
      <header className="h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between z-30 shrink-0">
        <div className="flex items-center gap-3">
          <Link
            to={`/admin/objects/${objectId}`}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 hover:text-white transition-colors bg-slate-800/80 px-2.5 py-1.5 rounded-lg border border-slate-700"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">К объекту</span>
          </Link>

          <div className="h-4 w-px bg-slate-700 hidden sm:block" />

          {/* Tour Step Switcher */}
          <div className="flex items-center gap-1 bg-slate-800/90 rounded-lg p-0.5 border border-slate-700">
            <button
              disabled={currentTourIndex <= 0}
              onClick={() => {
                if (currentTourIndex > 0) {
                  navigate(`/admin/objects/${objectId}/panoramas/${tourPanoramas[currentTourIndex - 1].id}`);
                }
              }}
              className="p-1 rounded text-slate-300 hover:text-white disabled:opacity-20 transition-opacity"
              title="Предыдущая панорама тура"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              value={currentPanoramaId}
              onChange={(e) =>
                navigate(`/admin/objects/${objectId}/panoramas/${e.target.value}`)
              }
              className="bg-transparent text-white text-xs font-bold px-2 py-1 focus:outline-none cursor-pointer"
            >
              {tourPanoramas.map((p, idx) => (
                <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                  {idx + 1}. {p.title}
                </option>
              ))}
            </select>

            <button
              disabled={currentTourIndex >= tourPanoramas.length - 1}
              onClick={() => {
                if (currentTourIndex < tourPanoramas.length - 1) {
                  navigate(`/admin/objects/${objectId}/panoramas/${tourPanoramas[currentTourIndex + 1].id}`);
                }
              }}
              className="p-1 rounded text-slate-300 hover:text-white disabled:opacity-20 transition-opacity"
              title="Следующая панорама тура"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-indigo-400 bg-indigo-950/60 px-2.5 py-1 rounded-md border border-indigo-900/60">
            <Compass className="w-3.5 h-3.5" />
            <span>Румтур</span>
          </div>
        </div>

        {/* Right Actions: Preview Mode Button */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setIsPreviewMode(!isPreviewMode);
              if (!isPreviewMode) {
                setSelectedAnnotation(null);
                setActiveTemplateKey(null);
              }
            }}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md border ${
              isPreviewMode
                ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-500 ring-2 ring-emerald-400/40'
                : 'bg-white text-slate-900 border-white hover:bg-slate-100 hover:text-indigo-600'
            }`}
          >
            {isPreviewMode ? (
              <>
                <EyeOff className="w-4 h-4 text-white" />
                <span>Режим редактора</span>
              </>
            ) : (
              <>
                <Eye className="w-4 h-4 text-slate-900" />
                <span>Предпросмотр тура</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Active Mode Notification Banner */}
      {!isPreviewMode && (isRepositioning || activeTemplateKey) && (
        <div className="bg-indigo-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between shadow-lg z-40 animate-pulse">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-white animate-ping" />
            <span>
              {isRepositioning
                ? 'Кликните на панораму в новом месте, чтобы переместить выбранный элемент сюда'
                : 'Кликните на панораму, чтобы разместить выбранный элемент'}
            </span>
          </div>
          <button
            onClick={() => {
              setActiveTemplateKey(null);
              setIsRepositioning(false);
            }}
            className="px-2.5 py-1 bg-white/20 hover:bg-white/30 rounded text-xs font-bold transition-colors ml-4"
          >
            Отмена (Esc)
          </button>
        </div>
      )}

      {/* Main Workspace (Viewer + Sidebar) */}
      <div className="flex-1 flex relative overflow-hidden">
        {/* Panorama Viewport */}
        <div className="flex-1 h-full relative">
          <PanoramaViewer
            imageUrl={panorama.image_url}
            width={panorama.width}
            height={panorama.height}
            annotations={annotations}
            isEditMode={!isPreviewMode && (!!activeTemplateKey || isRepositioning)}
            onCoordsClick={handleCoordsClick}
            onAnnotationSelect={!isPreviewMode ? (ann) => setSelectedAnnotation(ann) : undefined}
            onNavigate={(targetId) => {
              navigate(`/admin/objects/${objectId}/panoramas/${targetId}`);
            }}
            onOpenVideo={setVideoAnnotation}
            selectedAnnotationId={selectedAnnotation?.id}
          />
        </div>

        {/* Properties / Annotation Sidebar (Hidden in Preview Mode) */}
        {!isPreviewMode && (
          <AnnotationSidebar
            annotations={annotations}
            selectedAnnotation={selectedAnnotation}
            onSelectAnnotation={setSelectedAnnotation}
            activeTemplateKey={activeTemplateKey}
            onSelectTemplate={(key) => {
              setActiveTemplateKey(key);
              setIsRepositioning(false);
            }}
            onUpdateAnnotation={handleUpdateAnnotation}
            onDeleteAnnotation={handleDeleteAnnotation}
            isSaving={isSaving}
            otherPanoramas={otherPanoramas}
            onNavigateToPanorama={(targetId) => {
              navigate(`/admin/objects/${objectId}/panoramas/${targetId}`);
            }}
            isRepositioning={isRepositioning}
            onStartReposition={() => setIsRepositioning(true)}
            onAnnotationReplaced={handleAnnotationReplaced}
            onPreviewVideo={setVideoAnnotation}
          />
        )}

        <VideoModal
          isOpen={!!videoAnnotation}
          onClose={closeVideo}
          videoUrl={videoAnnotation?.video_url}
          title={videoAnnotation?.content?.title}
        />
      </div>
    </div>
  );
};
