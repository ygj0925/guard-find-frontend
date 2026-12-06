export type StorageId = string | number;
export type StorageStatus = 1 | 2;
export type StorageType = 1 | 2;

export interface StorageQuery {
  name?: string;
  type?: StorageType;
  status?: StorageStatus;
}

export interface StorageDto {
  name: string;
  code: string;
  type: StorageType;
  accessKey?: string;
  secretKey?: string;
  endpoint?: string;
  bucketName: string;
  domain?: string;
  recycleBinEnabled: boolean;
  recycleBinPath?: string | null;
  description?: string;
  sort?: number;
  status: StorageStatus;
}

export interface StorageVo extends Omit<StorageDto, 'secretKey'> {
  id: StorageId;
  isDefault: boolean;
  createTime: string;
}
