import { Annotation, AnnotationType, AnnotationPosition } from '../../shared/types';

export function createHotspotElement(
  hotspotDiv: HTMLElement,
  annotation: Annotation,
  onSelect?: (annotation: Annotation) => void,
  onNavigate?: (targetPanoramaId: number) => void,
  isSelected?: boolean,
  onOpenVideo?: (annotation: Annotation) => void
) {
  hotspotDiv.classList.add('custom-panorama-hotspot');
  hotspotDiv.style.cursor = 'pointer';

  const type = annotation.type;
  const content = annotation.content || {};
  const style = annotation.style || {};
  const bg =
    style.backgroundColor ||
    (type === 'nav' ? '#4f46e5' : type === 'measurement' ? '#059669' : type === 'video' ? '#e11d48' : '#1e293b');
  const textCol = style.color || '#ffffff';

  if (type === 'nav') {
    // Navigation arrow hotspot for walking between panoramas (Virtual Room Tour)
    const dir = content.direction || 'forward';
    let dirSvg = `
      <svg class="w-6 h-6 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 10l7-7m0 0l7 7m-7-7v18" />
      </svg>
    `;
    if (dir === 'backward') {
      dirSvg = `
        <svg class="w-6 h-6 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
        </svg>
      `;
    } else if (dir === 'left') {
      dirSvg = `
        <svg class="w-6 h-6 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
        </svg>
      `;
    } else if (dir === 'right') {
      dirSvg = `
        <svg class="w-6 h-6 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3" />
        </svg>
      `;
    }

    const defaultTitle = dir === 'backward' ? 'Назад' : 'Вперед';
    const displayTitle = content.title || defaultTitle;

    hotspotDiv.innerHTML = `
      <div class="custom-nav-arrow group relative flex flex-col items-center select-none" style="transform: translate(-50%, -50%);">
        <div class="relative flex items-center justify-center">
          <span class="absolute w-14 h-14 rounded-full animate-ping opacity-30" style="background-color: ${bg};"></span>
          <span class="absolute w-12 h-12 rounded-full opacity-40" style="background-color: ${bg};"></span>
          <div class="relative w-11 h-11 rounded-full flex items-center justify-center shadow-2xl border-2 border-white transition-all duration-300 group-hover:scale-125 group-hover:shadow-[0_0_20px_rgba(79,70,229,0.8)] ${
            isSelected ? 'ring-4 ring-indigo-400 ring-offset-2' : ''
          }" style="background-color: ${bg}; color: ${textCol};">
            ${dirSvg}
          </div>
        </div>
        <div class="mt-2.5 px-3 py-1.5 rounded-xl bg-slate-900/95 text-white text-xs font-bold border border-slate-700 shadow-2xl whitespace-nowrap backdrop-blur-md transition-all duration-200 group-hover:scale-110 flex items-center gap-1.5 pointer-events-auto">
          <span>${displayTitle}</span>
          <svg class="w-3.5 h-3.5 text-indigo-400 group-hover:translate-x-0.5 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7" />
          </svg>
        </div>
      </div>
    `;

    hotspotDiv.onclick = (e) => {
      e.stopPropagation();
      if (onSelect) {
        onSelect(annotation);
      } else if (onNavigate && content.target_panorama_id) {
        onNavigate(Number(content.target_panorama_id));
      }
    };
    return;
  }

  if (type === 'video') {
    // Video camera hotspot: opens MP4 player popup
    const hasVideo = !!annotation.video_url;
    const displayTitle = escapeHtml(content.title || 'Видео');

    hotspotDiv.innerHTML = `
      <div class="group relative flex flex-col items-center select-none" style="transform: translate(-50%, -50%);">
        <div class="relative flex items-center justify-center">
          <span class="absolute w-12 h-12 rounded-full animate-ping opacity-30" style="background-color: ${bg};"></span>
          <div class="relative w-11 h-11 rounded-full flex items-center justify-center shadow-2xl border-2 border-white transition-transform duration-200 group-hover:scale-125 ${
            isSelected ? 'ring-4 ring-indigo-400 ring-offset-2' : ''
          } ${hasVideo ? '' : 'opacity-60'}" style="background-color: ${bg}; color: ${textCol};">
            <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
              <rect x="2" y="6" width="14" height="12" rx="2" />
            </svg>
          </div>
        </div>
        <div class="mt-2 px-2.5 py-1 rounded-lg bg-slate-900/90 text-white text-[11px] font-bold border border-slate-700 shadow-xl whitespace-nowrap backdrop-blur-md transition-transform group-hover:scale-105 flex items-center gap-1.5">
          <svg class="w-3 h-3" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          <span>${displayTitle}</span>
        </div>
      </div>
    `;

    hotspotDiv.onclick = (e) => {
      e.stopPropagation();
      if (onSelect) {
        onSelect(annotation);
      } else if (onOpenVideo && hasVideo) {
        onOpenVideo(annotation);
      }
    };
    return;
  }

  if (type === 'measurement') {
    // Architectural dimension / ruler badge
    hotspotDiv.innerHTML = `
      <div class="group relative select-none" style="transform: translate(-50%, -50%);">
        <div class="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full shadow-2xl font-bold text-xs border backdrop-blur-md transition-transform group-hover:scale-110 ${
          isSelected ? 'ring-4 ring-emerald-400 ring-offset-2' : ''
        }"
             style="background-color: ${bg}; color: ${textCol}; border-color: rgba(255, 255, 255, 0.4);">
          <svg class="w-3.5 h-3.5 opacity-90" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 10h16M4 14h16M4 18h16" />
          </svg>
          ${content.title ? `<span class="opacity-80 font-normal">${content.title}:</span>` : ''}
          <span class="font-mono text-xs font-bold">${content.value || '2.40'} ${content.unit || 'м'}</span>
        </div>
      </div>
    `;

    hotspotDiv.onclick = (e) => {
      e.stopPropagation();
      if (onSelect) onSelect(annotation);
    };
    return;
  }

  if (type === 'callout') {
    // Callout with expandable description card
    hotspotDiv.innerHTML = `
      <div class="group relative select-none" style="transform: translate(-50%, -50%);">
        <div class="relative flex items-center justify-center">
          <span class="absolute w-8 h-8 rounded-full animate-ping opacity-50" style="background-color: ${bg};"></span>
          <div class="relative w-8 h-8 rounded-full flex items-center justify-center shadow-xl border-2 border-white transition-transform group-hover:scale-110 ${
            isSelected ? 'ring-4 ring-indigo-400 ring-offset-2' : ''
          }" style="background-color: ${bg}; color: ${textCol};">
            <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
        </div>
        <div class="hotspot-popup absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-72 rounded-2xl bg-slate-900/95 text-white p-3.5 shadow-2xl backdrop-blur-md border border-slate-700 transition-all ${
          isSelected ? 'opacity-100 scale-100 pointer-events-auto block' : 'opacity-0 scale-95 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
        } z-50">
          <div class="flex items-center gap-2 mb-1">
            <div class="w-2.5 h-2.5 rounded-full" style="background-color: ${bg};"></div>
            <h4 class="font-bold text-xs text-indigo-300 tracking-wide uppercase">${content.title || 'Выноска'}</h4>
          </div>
          ${content.text ? `<p class="text-xs text-slate-200 leading-relaxed">${content.text}</p>` : ''}
        </div>
      </div>
    `;

    hotspotDiv.onclick = (e) => {
      e.stopPropagation();
      if (onSelect) onSelect(annotation);
      const popup = hotspotDiv.querySelector('.hotspot-popup') as HTMLElement | null;
      if (popup) {
        popup.classList.toggle('opacity-100');
        popup.classList.toggle('scale-100');
        popup.classList.toggle('pointer-events-auto');
        popup.classList.toggle('opacity-0');
        popup.classList.toggle('scale-95');
        popup.classList.toggle('pointer-events-none');
      }
    };
    return;
  }

  if (type === 'label') {
    // Floating label pill
    hotspotDiv.innerHTML = `
      <div class="group select-none" style="transform: translate(-50%, -50%);">
        <div class="flex items-center gap-2 px-3 py-1.5 rounded-xl shadow-xl border font-semibold text-xs transition-transform group-hover:scale-105 backdrop-blur-md ${
          isSelected ? 'ring-4 ring-indigo-400 ring-offset-2' : ''
        }"
             style="background-color: ${bg}; color: ${textCol}; border-color: rgba(255, 255, 255, 0.3);">
          <div class="w-2 h-2 rounded-full bg-white shadow-sm"></div>
          <span>${content.title || 'Метка'}</span>
        </div>
      </div>
    `;

    hotspotDiv.onclick = (e) => {
      e.stopPropagation();
      if (onSelect) onSelect(annotation);
    };
    return;
  }

  // Default / Marker
  hotspotDiv.innerHTML = `
    <div class="group relative select-none" style="transform: translate(-50%, -50%);">
      <div class="relative flex items-center justify-center">
        <span class="absolute w-7 h-7 rounded-full animate-ping opacity-50" style="background-color: ${bg};"></span>
        <div class="relative w-6 h-6 rounded-full flex items-center justify-center shadow-lg border-2 border-white transition-transform group-hover:scale-110 ${
          isSelected ? 'ring-4 ring-amber-400 ring-offset-2' : ''
        }" style="background-color: ${bg}; color: ${textCol};">
          <div class="w-2 h-2 rounded-full bg-white"></div>
        </div>
      </div>
      ${(content.title || content.text) ? `
        <div class="hotspot-popup absolute bottom-full mb-2 left-1/2 -translate-x-1/2 w-64 rounded-xl bg-slate-900/95 text-white p-3 shadow-2xl backdrop-blur-md border border-slate-700 transition-all ${
          isSelected ? 'opacity-100 scale-100 pointer-events-auto block' : 'opacity-0 scale-95 pointer-events-none group-hover:opacity-100 group-hover:scale-100 group-hover:pointer-events-auto'
        } z-50">
          ${content.title ? `<p class="font-bold text-xs mb-1 text-amber-300">${content.title}</p>` : ''}
          ${content.text ? `<p class="text-xs text-slate-300 leading-relaxed">${content.text}</p>` : ''}
        </div>
      ` : ''}
    </div>
  `;

  hotspotDiv.onclick = (e) => {
    e.stopPropagation();
    if (onSelect) onSelect(annotation);
    const popup = hotspotDiv.querySelector('.hotspot-popup') as HTMLElement | null;
    if (popup) {
      popup.classList.toggle('opacity-100');
      popup.classList.toggle('scale-100');
      popup.classList.toggle('pointer-events-auto');
      popup.classList.toggle('opacity-0');
      popup.classList.toggle('scale-95');
      popup.classList.toggle('pointer-events-none');
    }
  };
}

function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface TemplateDefinition {
  type: AnnotationType;
  key: string;
  name: string;
  description: string;
  defaultContent: Record<string, any>;
  defaultStyle: Record<string, any>;
}

export const ANNOTATION_TEMPLATES: TemplateDefinition[] = [
  {
    type: 'nav',
    key: 'nav-portal',
    name: 'Стрелка перехода (Румтур)',
    description: 'Интерактивная стрелка для свободного перемещения между панорамами (вперед, назад, в соседнюю комнату)',
    defaultContent: {
      title: 'Вперед',
      direction: 'forward',
      target_panorama_id: undefined,
    },
    defaultStyle: {
      backgroundColor: '#4f46e5',
      color: '#ffffff',
    },
  },
  {
    type: 'measurement',
    key: 'measurement',
    name: 'Линейка / Размер',
    description: 'Архитектурный размер с числовым значением (например: 2.4 м, 15 м²)',
    defaultContent: {
      title: 'Размер',
      value: '2.40',
      unit: 'м',
    },
    defaultStyle: {
      backgroundColor: '#059669',
      color: '#ffffff',
    },
  },
  {
    type: 'callout',
    key: 'callout',
    name: 'Выноска с описанием',
    description: 'Интерактивная точка с подробной карточкой описания',
    defaultContent: {
      title: 'Премиальная отделка',
      text: 'Итальянский керамогранит, подогрев пола, панорамное остекление',
    },
    defaultStyle: {
      backgroundColor: '#0284c7',
      color: '#ffffff',
    },
  },
  {
    type: 'label',
    key: 'simple-label',
    name: 'Текстовая плашка',
    description: 'Компактная дизайнерская плашка с названием зоны или элемента',
    defaultContent: {
      title: 'Зона отдыха',
    },
    defaultStyle: {
      backgroundColor: '#1e293b',
      color: '#ffffff',
    },
  },
  {
    type: 'marker',
    key: 'marker',
    name: 'Маркер внимания',
    description: 'Пульсирующий маячок с открываемой информацией',
    defaultContent: {
      title: 'Информация',
      text: 'Нажмите для просмотра подробностей',
    },
    defaultStyle: {
      backgroundColor: '#ea580c',
      color: '#ffffff',
    },
  },
  {
    type: 'video',
    key: 'video',
    name: 'Видео',
    description: 'Иконка видео: по клику открывается плеер с MP4-роликом (звук, перемотка)',
    defaultContent: {
      title: 'Видео',
    },
    defaultStyle: {
      backgroundColor: '#e11d48',
      color: '#ffffff',
    },
  },
];

export function getTemplate(typeOrKey: string): TemplateDefinition {
  const match = ANNOTATION_TEMPLATES.find(
    (t) => t.key === typeOrKey || t.type === typeOrKey
  );
  return match || ANNOTATION_TEMPLATES[0];
}

/**
 * Normalizes coordinate position to percentage (0..100%).
 * Supports both {x, y} and spherical {yaw, pitch}.
 */
export function normalizePosition(pos: AnnotationPosition): {
  x: number;
  y: number;
  x2: number;
  y2: number;
} {
  let x = pos.x;
  let y = pos.y;

  if (x === undefined || y === undefined) {
    x = (((pos.yaw ?? 0) + 180) / 360) * 100;
    y = (((pos.pitch ?? 0) + 90) / 180) * 100;
  }

  // Bound to 0..100
  x = Math.max(0, Math.min(100, x));
  y = Math.max(0, Math.min(100, y));

  let x2 = pos.x2 !== undefined ? Math.max(0, Math.min(100, pos.x2)) : Math.min(100, x + 12);
  let y2 = pos.y2 !== undefined ? Math.max(0, Math.min(100, pos.y2)) : y;

  return { x, y, x2, y2 };
}
