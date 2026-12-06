import { request } from 'umi';
import type { R } from '@/typings';
import { encryptByRsa } from '@/utils/Encrypt';
import type { StorageDto, StorageId, StorageQuery, StorageStatus, StorageVo } from './typings';

export async function queryStorages(params: StorageQuery) {
  return request<R<StorageVo[]>>('system/storage/list', {
    method: 'GET',
    params,
  });
}

function storagePayload({ secretKey, accessKey, endpoint, ...config }: StorageDto) {
  if (config.type === 1) return config;
  const credentials = { accessKey, endpoint };
  if (!secretKey?.trim()) return { ...config, ...credentials };
  const encrypted = encryptByRsa(secretKey);
  if (!encrypted) throw new Error('密钥加密失败');
  return { ...config, ...credentials, secretKey: encrypted };
}

export async function createStorage(body: StorageDto) {
  return request<R<StorageId>>('system/storage', {
    method: 'POST',
    data: storagePayload(body),
  });
}

export async function updateStorage(id: StorageId, body: StorageDto) {
  return request<R<void>>(`system/storage/${id}`, {
    method: 'PUT',
    data: storagePayload(body),
  });
}

export async function deleteStorage(id: StorageId | StorageId[]) {
  return request<R<void>>('system/storage', {
    method: 'DELETE',
    data: { ids: Array.isArray(id) ? id : [id] },
  });
}

export async function setDefault(id: StorageId) {
  return request<R<void>>(`system/storage/${id}/default`, {
    method: 'PUT',
  });
}

export async function toggleStatus(id: StorageId, status: StorageStatus) {
  return request<R<void>>(`system/storage/${id}/status`, {
    method: 'PUT',
    data: { status },
  });
}
