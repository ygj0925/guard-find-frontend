import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { message } from 'antd';
import { request } from 'umi';
import { useAccess } from '@/hooks/useAccess';

import { encryptByRsa } from '@/utils/Encrypt';
import StoragePage from '../index';
import StorageForm from './StorageForm';

type StorageVo = import('@/services/web/storage/typings').StorageVo;
type AccessHook = typeof import('@/hooks/useAccess')['useAccess'];

jest.mock('umi', () => ({ request: jest.fn(async () => ({ data: [] })) }));
jest.mock('@/utils/Encrypt', () => ({
  encryptByRsa: jest.fn(() => 'rsa-result'),
}));
jest.mock('@/hooks/useAccess', () => ({ useAccess: jest.fn() }));

const record = {
  id: '1234567891234567891',
  code: 'aliyun_oss',
  name: '房源图片',
  type: 2,
  status: 1,
  accessKey: 'test-id',
  endpoint: 'https://oss-cn-shanghai.aliyuncs.com',
  bucketName: 'test-bucket',
  isDefault: false,
  recycleBinEnabled: true,
  recycleBinPath: 'recycle/',
  createTime: '',
} satisfies StorageVo;
let mockRow: StorageVo;
const mockReload = jest.fn();
jest.mock('@ant-design/pro-components', () => ({
  PageContainer: ({ children }: { children: React.ReactNode }) => (
    <div>{children}</div>
  ),
  ProTable: ({
    columns,
    actionRef,
    toolBarRender,
  }: {
    columns: {
      title: string;
      render?: (value: unknown, row: StorageVo) => React.ReactNode;
    }[];
    actionRef: React.RefObject<{ reload: () => void }>;
    toolBarRender: () => React.ReactNode;
  }) => {
    actionRef.current = { reload: mockReload };
    return (
      <>
        {toolBarRender()}
        {columns.map((c) => (
          <div key={c.title}>{c.render?.(null, mockRow)}</div>
        ))}
      </>
    );
  },
}));

const getComputedStyle = window.getComputedStyle;
beforeAll(() => {
  jest
    .spyOn(window, 'getComputedStyle')
    .mockImplementation((el) => getComputedStyle(el));
  jest.spyOn(message, 'success').mockImplementation(jest.fn());
  jest.spyOn(message, 'error').mockImplementation(jest.fn());
});
afterAll(() => jest.restoreAllMocks());
beforeEach(() => {
  jest.clearAllMocks();
  mockRow = { ...record };
  jest.mocked(useAccess).mockReturnValue({
    hasAnyPermission: () => true,
  } as unknown as ReturnType<AccessHook>);
});

function openForm(row: StorageVo | null = null) {
  render(
    <StorageForm
      visible
      record={row}
      onCancel={jest.fn()}
      onSuccess={jest.fn()}
    />,
  );
}
function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function save() {
  fireEvent.click(screen.getByText('保存配置'));
}

test('新增 OSS 通过 RSA 提交密钥，默认启用、回收站关闭，允许不填域名', async () => {
  openForm();
  fill('名称', record.name);
  fill('编码', record.code);
  fill('Endpoint', record.endpoint);
  fill('AccessKey ID', record.accessKey);
  fill('Bucket 名称', record.bucketName);
  save();
  expect(await screen.findByText('请填写此项')).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
  fill('AccessKey Secret', 'test-input');
  save();
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith('system/storage', {
      method: 'POST',
      data: expect.objectContaining({
        type: 2,
        code: record.code,
        status: 1,
        recycleBinEnabled: false,
        endpoint: record.endpoint,
        secretKey: 'rsa-result',
        bucketName: record.bucketName,
      }),
    }),
  );
  expect(encryptByRsa).toHaveBeenCalledWith('test-input');
});

test('编辑不回显密钥，不改状态、编码、类型或回收站，留空时不传密钥', async () => {
  const row = { ...record, status: 2 as const, secretKey: 'must-not-be-used' };
  openForm(row);
  expect(
    (screen.getByLabelText('AccessKey Secret') as HTMLInputElement).value,
  ).toBe('');
  for (const label of ['编码', '存储类型', '启用回收站', '回收站路径']) {
    expect((screen.getByLabelText(label) as HTMLInputElement).disabled).toBe(
      true,
    );
  }
  save();
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(`system/storage/${row.id}`, {
      method: 'PUT',
      data: expect.objectContaining({
        recycleBinEnabled: true,
        recycleBinPath: 'recycle/',
        status: 2,
      }),
    }),
  );
  expect((request as jest.Mock).mock.calls[0][1].data).not.toHaveProperty(
    'secretKey',
  );
  expect(encryptByRsa).not.toHaveBeenCalled();
});

test('更换 AccessKey ID 后必须填写配套密钥', async () => {
  openForm(record);
  fill('AccessKey ID', 'changed-id');
  save();
  expect(
    await screen.findByText('更换 AccessKey ID 时请填写配套密钥'),
  ).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
  fill('AccessKey Secret', 'new-test-input');
  save();
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith(`system/storage/${record.id}`, {
      method: 'PUT',
      data: expect.objectContaining({
        accessKey: 'changed-id',
        secretKey: 'rsa-result',
      }),
    }),
  );
});

test('编辑密钥加密失败时不发起请求', async () => {
  openForm(record);
  jest.mocked(encryptByRsa).mockReturnValueOnce('');
  fill('AccessKey Secret', 'test-input');
  save();
  await waitFor(() => expect(message.error).toHaveBeenCalled());
  expect(request).not.toHaveBeenCalled();
});

test('切回本地存储后不提交凭据，启用回收站需要填写目录', async () => {
  openForm();
  fill('名称', '测试本地');
  fill('编码', 'local');
  fill('AccessKey Secret', 'test-input');
  fireEvent.mouseDown(screen.getByLabelText('存储类型'));
  fireEvent.click(await screen.findByText('本地存储'));
  fill('访问地址', 'https://files.example.com/local/');
  fill('存储路径', '/data/files/');
  fireEvent.click(screen.getByLabelText('启用回收站'));
  save();
  expect(await screen.findByText('请填写此项')).toBeTruthy();
  expect(request).not.toHaveBeenCalled();
  fill('回收站路径', 'trash/');
  save();
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith('system/storage', {
      method: 'POST',
      data: expect.objectContaining({
        type: 1,
        recycleBinEnabled: true,
        recycleBinPath: 'trash/',
      }),
    }),
  );
  expect((request as jest.Mock).mock.calls[0][1].data).not.toHaveProperty(
    'secretKey',
  );
  expect(encryptByRsa).not.toHaveBeenCalled();
});

test('默认存储不允许禁用或删除，禁用存储不允许设为默认', () => {
  mockRow.isDefault = true;
  const page = render(<StoragePage />);
  expect((screen.getByRole('switch') as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByText(/删\s*除/)).toBeNull();
  expect(screen.queryByText('设为默认')).toBeNull();
  mockRow = { ...record, status: 2 };
  page.rerender(<StoragePage />);
  expect(screen.queryByText('设为默认')).toBeNull();
  fireEvent.click(screen.getByRole('switch'));
  expect(request).toHaveBeenCalledWith(`system/storage/${record.id}/status`, {
    method: 'PUT',
    data: { status: 1 },
  });
});

test('设为默认须确认并保留长 ID，切换后刷新列表', async () => {
  render(<StoragePage />);
  fireEvent.click(screen.getByText('设为默认'));
  expect(request).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByRole('button', { name: /OK|确\s*定/ }));
  await waitFor(() => expect(mockReload).toHaveBeenCalled());
  expect(request).toHaveBeenCalledWith(`system/storage/${record.id}/default`, {
    method: 'PUT',
  });
});

test('没有管理权限时不允许操作存储', () => {
  jest.mocked(useAccess).mockReturnValue({
    hasAnyPermission: (permissions: string[]) =>
      permissions.includes('system:storage:list'),
  } as unknown as ReturnType<AccessHook>);
  render(<StoragePage />);
  expect((screen.getByRole('switch') as HTMLButtonElement).disabled).toBe(true);
  expect(screen.queryByText(/设为默认|编\s*辑|新\s*增|删\s*除/)).toBeNull();
});
