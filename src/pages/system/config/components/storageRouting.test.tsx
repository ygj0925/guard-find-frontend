import { fireEvent, render, screen } from '@testing-library/react';
import { useAccess } from '@/hooks/useAccess';
import { canAccessRoute } from '@/utils/routeAccess';
import ConfigPage from '../index';
import StorageConfigRedirect from '../storage';

type AccessHook = typeof import('@/hooks/useAccess')['useAccess'];
type Router = import('@/typings').GLOBAL.Router;

let mockQuery: URLSearchParams;
const mockSetSearchParams = jest.fn();
const mockReplace = jest.fn();
jest.mock('@umijs/max', () => ({
  useIntl: () => ({ formatMessage: ({ id }: { id: string }) => id }),
  useSearchParams: () => [mockQuery, mockSetSearchParams],
  history: { replace: (url: string) => mockReplace(url) },
}));
jest.mock('@/hooks/useAccess', () => ({ useAccess: jest.fn() }));
jest.mock('@/services/web/system', () => ({ config: {} }));
jest.mock('@ant-design/pro-components', () => ({
  PageContainer: ({ children }: { children: React.ReactNode }) => (
    <main>{children}</main>
  ),
  ProTable: () => <div>参数列表</div>,
}));
jest.mock('../../storage', () => ({
  StorageManager: () => <div>存储管理</div>,
}));
jest.mock('./ClientConfig', () => () => null);
jest.mock('./ConfigForm', () => () => null);
jest.mock('./LoginConfig', () => () => null);
jest.mock('./MailConfig', () => () => null);
jest.mock('./SecurityConfig', () => () => null);
jest.mock('./SiteConfig', () => () => null);

function permissions(...grants: string[]) {
  jest.mocked(useAccess).mockReturnValue({
    hasPermission: (key: string) => grants.includes(key),
    hasAnyPermission: (keys: string[]) =>
      keys.some((key) => grants.includes(key)),
  } as unknown as ReturnType<AccessHook>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockQuery = new URLSearchParams('tab=storage');
});

test('隐藏菜单授权的是系统配置及其子路径，旧入口跳转到可访问的存储标签', () => {
  const menus = [
    {
      type: 2,
      path: '/system/config?tab=storage',
      component: 'system/config/storage/index',
    },
  ] as Router[];
  expect(canAccessRoute('/system/config', menus)).toBe(true);
  expect(canAccessRoute('/system/config/storage', menus)).toBe(true);
  expect(canAccessRoute('/system/storage', menus)).toBe(false);
  render(<StorageConfigRedirect />);
  expect(mockReplace).toHaveBeenCalledWith('/system/config?tab=storage');
});

test('持有列表权限即可从系统配置直接访问存储，不会加载其他配置', () => {
  permissions('system:storage:list');
  render(<ConfigPage />);
  expect(screen.getAllByRole('tab')).toHaveLength(1);
  expect(screen.getByText('存储管理')).toBeTruthy();
  expect(screen.queryByText('参数列表')).toBeNull();
});

test('无列表权限的用户即使带有 tab=storage 也不会加载存储', () => {
  permissions('system:siteConfig:get');
  render(<ConfigPage />);
  expect(screen.queryByText('存储配置')).toBeNull();
  expect(screen.queryByText('存储管理')).toBeNull();
  expect(screen.getByText('参数列表')).toBeTruthy();
});

test('切换到存储配置保留其他 URL 参数，刷新后直接显示存储', () => {
  permissions('system:siteConfig:get', 'system:storage:list');
  mockQuery = new URLSearchParams('tab=params&other=kept');
  const view = render(<ConfigPage />);
  fireEvent.click(screen.getByRole('tab', { name: '存储配置' }));
  expect(mockSetSearchParams).toHaveBeenCalledWith(
    new URLSearchParams('tab=storage&other=kept'),
    { replace: true },
  );
  mockQuery = mockSetSearchParams.mock.calls[0][0];
  view.rerender(<ConfigPage />);
  expect(screen.getByText('存储管理')).toBeTruthy();
});
