import React, { useState } from 'react';
import { Modal } from '../../shared/components/Modal';
import { Input } from '../../shared/components/Input';
import { Button } from '../../shared/components/Button';
import { uploadPanoramaApi } from '../../shared/api/panoramas';
import { UploadCloud, X, Compass } from 'lucide-react';

interface UploadPanoramaModalProps {
  isOpen: boolean;
  objectId: number;
  onClose: () => void;
  onUploaded: () => void;
}

export const UploadPanoramaModal: React.FC<UploadPanoramaModalProps> = ({
  isOpen,
  objectId,
  onClose,
  onUploaded,
}) => {
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (selectedFile: File | null) => {
    if (!selectedFile) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(selectedFile.type)) {
      setError('Поддерживаются форматы JPEG, PNG, WebP');
      return;
    }

    if (selectedFile.size > 50 * 1024 * 1024) {
      setError('Размер файла не должен превышать 50 МБ');
      return;
    }

    setError(null);
    setFile(selectedFile);
    setPreviewUrl(URL.createObjectURL(selectedFile));

    if (!title) {
      // Auto-fill title from filename
      const nameWithoutExt = selectedFile.name.replace(/\.[^/.]+$/, '');
      setTitle(nameWithoutExt);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Укажите название панорамы');
      return;
    }
    if (!file) {
      setError('Выберите панорамное изображение');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('viewer_type', 'flat');
      formData.append('image', file);

      await uploadPanoramaApi(objectId, formData);

      setTitle('');
      setFile(null);
      setPreviewUrl(null);
      onUploaded();
    } catch (err: any) {
      setError(err?.message || 'Ошибка загрузки панорамы');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Добавить панораму в румтур">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-200">
            {error}
          </div>
        )}

        <Input
          label="Название точки тура"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Например: Гостиная, Спальня, Вид на террасу"
          required
        />

        <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-900 flex items-center gap-2.5">
          <Compass className="w-4 h-4 text-indigo-600 shrink-0" />
          <span>Широкие панорамные фото: зритель листает их влево-вправо и приближает.</span>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Панорамное изображение
          </label>

          {previewUrl ? (
            <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-900 aspect-[3/1] group">
              <img
                src={previewUrl}
                alt="Предпросмотр"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => {
                  setFile(null);
                  setPreviewUrl(null);
                }}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 text-white hover:bg-black/80 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="border-2 border-dashed border-slate-300 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer hover:border-indigo-500 hover:bg-slate-50 transition-colors">
              <UploadCloud className="w-10 h-10 text-slate-400 mb-2" />
              <span className="text-sm font-medium text-slate-700 mb-1">
                Нажмите для выбора панорамы
              </span>
              <span className="text-xs text-slate-400 text-center">
                Панорамное фото (JPEG, PNG, WebP) до 50 МБ
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
              />
            </label>
          )}
        </div>

        <div className="pt-2 flex justify-end gap-3 border-t border-slate-100">
          <Button variant="ghost" type="button" onClick={onClose} disabled={isLoading}>
            Отмена
          </Button>
          <Button variant="primary" type="submit" isLoading={isLoading}>
            Загрузить в тур
          </Button>
        </div>
      </form>
    </Modal>
  );
};
