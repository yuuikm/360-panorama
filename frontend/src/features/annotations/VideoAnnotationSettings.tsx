import React, { useRef, useState } from 'react';
import { Annotation } from '../../shared/types';
import {
  uploadAnnotationVideoApi,
  deleteAnnotationVideoApi,
  MAX_VIDEO_SIZE_BYTES,
} from '../../shared/api/annotations';
import { Upload, Trash2, Video, Loader2, PlayCircle } from 'lucide-react';

interface VideoAnnotationSettingsProps {
  annotation: Annotation;
  onVideoChanged: (updated: Annotation) => void;
  onPreview?: (annotation: Annotation) => void;
}

function formatSize(bytes?: number | null): string {
  if (!bytes) return '';
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function isMp4(file: File): boolean {
  return file.type === 'video/mp4' || (file.type === '' && file.name.toLowerCase().endsWith('.mp4'));
}

export const VideoAnnotationSettings: React.FC<VideoAnnotationSettingsProps> = ({
  annotation,
  onVideoChanged,
  onPreview,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isUploading = progress !== null;

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);

    if (!isMp4(file)) {
      setError('Допускается только формат MP4.');
      return;
    }
    if (file.size > MAX_VIDEO_SIZE_BYTES) {
      setError('Размер видео не должен превышать 100 МБ.');
      return;
    }

    try {
      setProgress(0);
      const res = await uploadAnnotationVideoApi(annotation.id, file, setProgress);
      onVideoChanged(res.data);
    } catch (err: any) {
      setError(err?.message || 'Не удалось загрузить видео');
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleDelete = async () => {
    if (!confirm('Удалить прикреплённое видео?')) return;
    try {
      setIsDeleting(true);
      setError(null);
      const res = await deleteAnnotationVideoApi(annotation.id);
      onVideoChanged(res.data);
    } catch (err: any) {
      setError(err?.message || 'Не удалось удалить видео');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="p-3 bg-rose-50/70 border border-rose-100 rounded-xl text-xs text-rose-900 space-y-1">
        <p className="font-bold flex items-center gap-1.5">
          <Video className="w-3.5 h-3.5 text-rose-600" /> Видео-точка
        </p>
        <p className="text-rose-700/80">
          Зритель нажимает на иконку видео, и ролик открывается во всплывающем плеере со звуком и перемоткой.
          Формат — только MP4, до 100 МБ.
        </p>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="video/mp4,.mp4"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {annotation.video_url ? (
        <div className="space-y-2">
          <video
            key={annotation.video_url}
            src={annotation.video_url}
            controls
            preload="metadata"
            playsInline
            className="w-full rounded-lg bg-black aspect-video"
          />
          <p className="text-[11px] text-slate-500">
            MP4{annotation.video_size ? ` · ${formatSize(annotation.video_size)}` : ''}
          </p>
          <div className="grid grid-cols-3 gap-1.5">
            {onPreview && (
              <button
                type="button"
                onClick={() => onPreview(annotation)}
                className="py-1.5 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1"
              >
                <PlayCircle className="w-3.5 h-3.5" /> Попап
              </button>
            )}
            <button
              type="button"
              disabled={isUploading || isDeleting}
              onClick={() => inputRef.current?.click()}
              className="py-1.5 px-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 flex items-center justify-center gap-1 disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5" /> Заменить
            </button>
            <button
              type="button"
              disabled={isUploading || isDeleting}
              onClick={handleDelete}
              className="py-1.5 px-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-[11px] font-semibold text-red-600 flex items-center justify-center gap-1 disabled:opacity-50"
            >
              {isDeleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
              Удалить
            </button>
          </div>
        </div>
      ) : (
        !isUploading && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
            className="w-full p-5 rounded-xl border-2 border-dashed border-slate-300 hover:border-rose-400 hover:bg-rose-50/40 text-slate-600 flex flex-col items-center gap-1.5 transition-colors"
          >
            <Upload className="w-5 h-5 text-rose-500" />
            <span className="text-xs font-bold">Загрузить видео (MP4)</span>
            <span className="text-[11px] text-slate-400">Нажмите или перетащите файл сюда</span>
          </button>
        )
      )}

      {isUploading && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
            <span className="flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" /> Загрузка видео...
            </span>
            <span>{progress}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full bg-rose-500 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {error && <p className="text-xs text-red-600 font-medium">{error}</p>}

      {!annotation.video_url && !isUploading && (
        <p className="text-[11px] text-amber-600">
          Пока видео не загружено, точка не будет открываться у зрителей.
        </p>
      )}
    </div>
  );
};
