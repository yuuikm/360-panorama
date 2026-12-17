import { apiClient, ApiError, API_BASE_URL } from './client';
import { Annotation, ApiResponse } from '../types';

export async function getAnnotationsApi(panoramaId: number): Promise<ApiResponse<Annotation[]>> {
  return apiClient<ApiResponse<Annotation[]>>(`/api/admin/panoramas/${panoramaId}/annotations`);
}

export async function createAnnotationApi(
  panoramaId: number,
  data: Partial<Annotation>
): Promise<ApiResponse<Annotation>> {
  return apiClient<ApiResponse<Annotation>>(`/api/admin/panoramas/${panoramaId}/annotations`, {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateAnnotationApi(
  id: number,
  data: Partial<Annotation>
): Promise<ApiResponse<Annotation>> {
  return apiClient<ApiResponse<Annotation>>(`/api/admin/annotations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
}

export async function deleteAnnotationApi(id: number): Promise<{ message: string }> {
  return apiClient<{ message: string }>(`/api/admin/annotations/${id}`, {
    method: 'DELETE',
  });
}

export async function reorderAnnotationsApi(
  panoramaId: number,
  orders: { id: number; sort_order: number }[]
): Promise<{ message: string }> {
  return apiClient<{ message: string }>(`/api/admin/panoramas/${panoramaId}/annotations/reorder`, {
    method: 'POST',
    body: JSON.stringify({ orders }),
  });
}


/** Maximum MP4 size accepted by the backend (100 MB). */
export const MAX_VIDEO_SIZE_BYTES = 100 * 1024 * 1024;

/**
 * Uploads an MP4 video to a video annotation.
 * Uses XMLHttpRequest instead of fetch so upload progress can be reported.
 */
export function uploadAnnotationVideoApi(
  id: number,
  file: File,
  onProgress?: (percent: number) => void
): Promise<ApiResponse<Annotation>> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('video', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/api/admin/annotations/${id}/video`);
    xhr.setRequestHeader('Accept', 'application/json');
    const token = localStorage.getItem('admin_token');
    if (token) {
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    }

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100));
      }
    };

    xhr.onload = () => {
      let data: any = null;
      try {
        data = JSON.parse(xhr.responseText);
      } catch {
        data = null;
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data as ApiResponse<Annotation>);
        return;
      }

      let message = data?.errors?.video?.[0] || data?.message || `HTTP error ${xhr.status}`;
      if (xhr.status === 413) {
        message = 'Файл слишком большой для загрузки (максимум 100 МБ).';
      }
      reject(new ApiError(xhr.status, message, data?.errors));
    };

    xhr.onerror = () => reject(new ApiError(0, 'Сетевая ошибка при загрузке видео'));
    xhr.send(formData);
  });
}

export async function deleteAnnotationVideoApi(id: number): Promise<ApiResponse<Annotation>> {
  return apiClient<ApiResponse<Annotation>>(`/api/admin/annotations/${id}/video`, {
    method: 'DELETE',
  });
}
