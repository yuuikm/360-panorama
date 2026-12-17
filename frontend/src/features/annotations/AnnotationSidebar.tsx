import React from 'react';
import { Annotation, AnnotationType, Panorama } from '../../shared/types';
import { ANNOTATION_TEMPLATES, getTemplate, normalizePosition } from './annotationTemplates';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { Textarea } from '../../shared/components/Textarea';
import { Trash2, MapPin, Ruler, MessageSquare, Tag, X, Navigation, ArrowRight, Video } from 'lucide-react';
import { VideoAnnotationSettings } from './VideoAnnotationSettings';

interface AnnotationSidebarProps {
  annotations: Annotation[];
  selectedAnnotation: Annotation | null;
  onSelectAnnotation: (annotation: Annotation | null) => void;
  activeTemplateKey: string | null;
  onSelectTemplate: (templateKey: string | null) => void;
  onUpdateAnnotation: (updated: Partial<Annotation>) => Promise<void>;
  onDeleteAnnotation: (id: number) => Promise<void>;
  isSaving?: boolean;
  otherPanoramas?: Panorama[];
  onNavigateToPanorama?: (targetPanoramaId: number) => void;
  isRepositioning?: boolean;
  onStartReposition?: () => void;
  onAnnotationReplaced?: (updated: Annotation) => void;
  onPreviewVideo?: (annotation: Annotation) => void;
}

export const AnnotationSidebar: React.FC<AnnotationSidebarProps> = ({
  annotations,
  selectedAnnotation,
  onSelectAnnotation,
  activeTemplateKey,
  onSelectTemplate,
  onUpdateAnnotation,
  onDeleteAnnotation,
  otherPanoramas = [],
  onNavigateToPanorama,
  isRepositioning = false,
  onStartReposition,
  onAnnotationReplaced,
  onPreviewVideo,
}) => {
  const COLOR_OPTIONS = [
    { label: 'Indigo', value: '#4f46e5' },
    { label: 'Emerald', value: '#059669' },
    { label: 'Amber', value: '#d97706' },
    { label: 'Rose', value: '#e11d48' },
    { label: 'Sky', value: '#0284c7' },
    { label: 'Slate', value: '#1e293b' },
  ];

  const getTemplateIcon = (type: AnnotationType) => {
    switch (type) {
      case 'nav':
        return <Navigation className="w-4 h-4 text-indigo-400" />;
      case 'measurement':
        return <Ruler className="w-4 h-4" />;
      case 'callout':
        return <MessageSquare className="w-4 h-4" />;
      case 'label':
        return <Tag className="w-4 h-4" />;
      case 'video':
        return <Video className="w-4 h-4 text-rose-500" />;
      default:
        return <MapPin className="w-4 h-4" />;
    }
  };

  const pos = selectedAnnotation ? normalizePosition(selectedAnnotation.position) : null;

  const nudge = (axis: 'x' | 'y', delta: number) => {
    if (!pos) return;
    const next = { x: pos.x, y: pos.y };
    next[axis] = Math.max(0, Math.min(100, Number((next[axis] + delta).toFixed(2))));
    onUpdateAnnotation({ position: next });
  };

  return (
    <aside className="w-80 md:w-96 bg-white border-l border-slate-200 flex flex-col h-full shadow-lg z-20 text-slate-900">
      {/* Sidebar Header */}
      <div className="p-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-900 text-sm">
            {selectedAnnotation ? 'Настройка элемента' : 'Элементы румтура'}
          </h3>
          <p className="text-xs text-slate-500">
            {selectedAnnotation
              ? getTemplate(selectedAnnotation.template_key).name
              : `Всего элементов: ${annotations.length}`}
          </p>
        </div>
        {selectedAnnotation && (
          <button
            onClick={() => onSelectAnnotation(null)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {selectedAnnotation ? (
          /* PROPERTIES FORM */
          <div className="space-y-4">
            {selectedAnnotation.type === 'nav' ? (
              <div className="space-y-4">
                <div className="p-3 bg-indigo-50/70 border border-indigo-100 rounded-xl text-xs text-indigo-900 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <Navigation className="w-3.5 h-3.5 text-indigo-600" /> Стрелка перехода румтура
                  </p>
                  <p className="text-indigo-700/80">
                    Укажите, куда ведет эта стрелка (например из комнаты А в комнату Б). При клике зритель перемещается в выбранную панораму.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Куда ведет стрелка (Панорама назначения):
                  </label>
                  <select
                    value={selectedAnnotation.content?.target_panorama_id || ''}
                    onChange={(e) => {
                      const targetId = e.target.value ? Number(e.target.value) : undefined;
                      const targetPan = otherPanoramas.find((p) => p.id === targetId);
                      onUpdateAnnotation({
                        content: {
                          ...selectedAnnotation.content,
                          target_panorama_id: targetId,
                          title: targetPan ? `В ${targetPan.title}` : selectedAnnotation.content?.title || 'Вперед',
                        },
                      });
                    }}
                    className="w-full bg-white text-slate-900 text-xs font-semibold rounded-lg px-3 py-2 border border-slate-300 focus:outline-none focus:border-indigo-500 shadow-sm"
                  >
                    <option value="">-- Выберите панораму тура --</option>
                    {otherPanoramas.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Направление стрелки:
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[
                      { id: 'forward', label: 'Вперед', symbol: '⬆️' },
                      { id: 'backward', label: 'Назад', symbol: '⬇️' },
                      { id: 'left', label: 'Влево', symbol: '⬅️' },
                      { id: 'right', label: 'Вправо', symbol: '➡️' },
                    ].map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          const currentTitle = selectedAnnotation.content?.title || '';
                          const isStandard = ['Вперед', 'Назад', 'Влево', 'Вправо'].includes(currentTitle) || !currentTitle;
                          onUpdateAnnotation({
                            content: {
                              ...selectedAnnotation.content,
                              direction: d.id,
                              title: isStandard ? d.label : currentTitle,
                            },
                          });
                        }}
                        className={`p-2 rounded-lg border text-xs font-bold flex flex-col items-center gap-1 transition-all ${
                          (selectedAnnotation.content?.direction || 'forward') === d.id
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-700 ring-1 ring-indigo-500 shadow-sm'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-sm">{d.symbol}</span>
                        <span className="text-[10px]">{d.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <Input
                  label="Текст на стрелке (подпись)"
                  value={selectedAnnotation.content?.title || ''}
                  onChange={(e) =>
                    onUpdateAnnotation({
                      content: { ...selectedAnnotation.content, title: e.target.value },
                    })
                  }
                  placeholder="Например: Вперед, На кухню, В спальню"
                />

                {selectedAnnotation.content?.target_panorama_id && onNavigateToPanorama && (
                  <button
                    type="button"
                    onClick={() => onNavigateToPanorama(Number(selectedAnnotation.content?.target_panorama_id))}
                    className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow transition-colors"
                    title="Перейти к выбранной панораме, чтобы поставить обратную стрелку назад"
                  >
                    <span>Перейти к этой панораме</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ) : selectedAnnotation.type === 'measurement' ? (
              <div className="space-y-4">
                <div className="p-3 bg-emerald-50/60 border border-emerald-100 rounded-xl text-xs text-emerald-900 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <Ruler className="w-3.5 h-3.5 text-emerald-600" /> Размер / Архитектурная отметка
                  </p>
                  <p className="text-emerald-700/80">
                    Отображается на панораме в виде бейджа с точным значением размера или площади.
                  </p>
                </div>

                <Input
                  label="Название размера (необязательно)"
                  value={selectedAnnotation.content?.title || ''}
                  onChange={(e) =>
                    onUpdateAnnotation({
                      content: { ...selectedAnnotation.content, title: e.target.value },
                    })
                  }
                  placeholder="Например: Ширина окна, Высота потолков"
                />

                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Длина / Значение"
                    value={selectedAnnotation.content?.value || ''}
                    onChange={(e) =>
                      onUpdateAnnotation({
                        content: { ...selectedAnnotation.content, value: e.target.value },
                      })
                    }
                    placeholder="2.40"
                  />
                  <Input
                    label="Ед. измерения"
                    value={selectedAnnotation.content?.unit || ''}
                    onChange={(e) =>
                      onUpdateAnnotation({
                        content: { ...selectedAnnotation.content, unit: e.target.value },
                      })
                    }
                    placeholder="м / см / мм / м²"
                  />
                </div>
              </div>
            ) : (
              <Input
                label="Заголовок"
                value={selectedAnnotation.content?.title || ''}
                onChange={(e) =>
                  onUpdateAnnotation({
                    content: { ...selectedAnnotation.content, title: e.target.value },
                  })
                }
                placeholder="Заголовок элемента..."
              />
            )}

            {selectedAnnotation.type === 'video' && onAnnotationReplaced && (
              <VideoAnnotationSettings
                annotation={selectedAnnotation}
                onVideoChanged={onAnnotationReplaced}
                onPreview={onPreviewVideo}
              />
            )}

            {(selectedAnnotation.type === 'callout' || selectedAnnotation.type === 'marker') && (
              <Textarea
                label="Текст описания"
                value={selectedAnnotation.content?.text || ''}
                onChange={(e) =>
                  onUpdateAnnotation({
                    content: { ...selectedAnnotation.content, text: e.target.value },
                  })
                }
                rows={3}
                placeholder="Подробная информация о материале, бренде, особенностях..."
              />
            )}

            {/* Color Palette */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-2">
                Цвет оформления
              </label>
              <div className="flex items-center gap-2.5">
                {COLOR_OPTIONS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() =>
                      onUpdateAnnotation({
                        style: {
                          ...selectedAnnotation.style,
                          backgroundColor: c.value,
                          lineColor: c.value,
                        },
                      })
                    }
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      (selectedAnnotation.style?.backgroundColor || '#4f46e5') === c.value
                        ? 'border-indigo-600 scale-125 shadow-md'
                        : 'border-transparent hover:scale-110'
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.label}
                  />
                ))}
              </div>
            </div>

            {/* Position on the image & Repositioning */}
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-2">
              <div className="flex items-center justify-between font-mono">
                <span className="font-sans font-semibold text-slate-700">Положение:</span>
                <span>
                  X: {pos?.x.toFixed(1)}%, Y: {pos?.y.toFixed(1)}%
                </span>
              </div>

              {/* Nudge Buttons */}
              <div className="grid grid-cols-4 gap-1 pt-1 font-sans">
                <button
                  type="button"
                  onClick={() => nudge('x', -0.5)}
                  className="py-1 px-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-semibold text-slate-700 transition-colors"
                  title="Сдвинуть влево"
                >
                  ⬅️ Влево
                </button>
                <button
                  type="button"
                  onClick={() => nudge('x', 0.5)}
                  className="py-1 px-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-semibold text-slate-700 transition-colors"
                  title="Сдвинуть вправо"
                >
                  ➡️ Вправо
                </button>
                <button
                  type="button"
                  onClick={() => nudge('y', -1)}
                  className="py-1 px-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-semibold text-slate-700 transition-colors"
                  title="Сдвинуть выше"
                >
                  ⬆️ Выше
                </button>
                <button
                  type="button"
                  onClick={() => nudge('y', 1)}
                  className="py-1 px-1.5 bg-white border border-slate-200 hover:bg-slate-100 rounded text-[11px] font-semibold text-slate-700 transition-colors"
                  title="Сдвинуть ниже"
                >
                  ⬇️ Ниже
                </button>
              </div>

              {/* Reposition Click Button */}
              {onStartReposition && (
                <button
                  type="button"
                  onClick={onStartReposition}
                  className={`w-full py-1.5 px-3 rounded-lg text-xs font-bold transition-all border ${
                    isRepositioning
                      ? 'bg-amber-500 text-white border-amber-600 animate-pulse'
                      : 'bg-white hover:bg-indigo-50 border-indigo-200 text-indigo-700'
                  }`}
                >
                  {isRepositioning ? 'Кликните на панораме...' : 'Переместить кликом на панораме'}
                </button>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onDeleteAnnotation(selectedAnnotation.id)}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
                leftIcon={<Trash2 className="w-4 h-4" />}
              >
                Удалить
              </Button>

              <Button
                variant="primary"
                size="sm"
                onClick={() => onSelectAnnotation(null)}
              >
                Готово
              </Button>
            </div>
          </div>
        ) : (
          /* TOOLBOX & ANNOTATIONS LIST */
          <div className="space-y-6">
            {/* Add Element Section */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Добавить элемент румтура
              </label>
              <p className="text-xs text-slate-500 mb-2">
                Выберите тип элемента и кликните в нужное место на панораме:
              </p>

              <div className="grid grid-cols-1 gap-2.5">
                {ANNOTATION_TEMPLATES.map((tmpl) => {
                  const isSelected = activeTemplateKey === tmpl.key;
                  return (
                    <button
                      key={tmpl.key}
                      onClick={() => onSelectTemplate(isSelected ? null : tmpl.key)}
                      className={`p-3.5 rounded-xl border text-left flex items-start gap-3 transition-all ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20 shadow-md'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/60'
                      }`}
                    >
                      <div
                        className={`p-2.5 rounded-lg shrink-0 ${
                          isSelected
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {getTemplateIcon(tmpl.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <p className="font-bold text-xs text-slate-900">{tmpl.name}</p>
                          {isSelected && (
                            <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider animate-pulse">
                              Выбрано
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                          {tmpl.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {activeTemplateKey && (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl text-indigo-900 text-xs flex items-center justify-between animate-pulse">
                  <span>Кликните на панораму для размещения!</span>
                  <button
                    onClick={() => onSelectTemplate(null)}
                    className="font-bold underline text-indigo-950 ml-2"
                  >
                    Отмена
                  </button>
                </div>
              )}
            </div>

            {/* List of Existing Annotations */}
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Размещенные элементы ({annotations.length})
              </label>

              {annotations.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  На этой панораме пока нет добавленных элементов.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {annotations.map((ann) => {
                    return (
                      <div
                        key={ann.id}
                        onClick={() => onSelectAnnotation(ann)}
                        className="p-3 rounded-xl border border-slate-200/80 hover:border-indigo-300 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-2 transition-all group"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="w-3 h-3 rounded-full shrink-0 shadow-sm"
                            style={{
                              backgroundColor: ann.style?.backgroundColor || '#4f46e5',
                            }}
                          />
                          <div className="truncate">
                            <span className="text-xs font-semibold text-slate-800 block truncate">
                              {ann.type === 'measurement'
                                ? `${ann.content?.title ? ann.content.title + ': ' : ''}${ann.content?.value || '2.40'} ${ann.content?.unit || 'м'}`
                                : ann.content?.title || ann.content?.text || getTemplate(ann.template_key).name}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {getTemplate(ann.template_key).name}
                            </span>
                          </div>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono shrink-0">
                          {`${normalizePosition(ann.position).x.toFixed(0)}%`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
