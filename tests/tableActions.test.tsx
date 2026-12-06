import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Button, Popconfirm } from 'antd';
import React from 'react';
import AccessControl from '@/components/AccessControl';
import TableActions from '@/components/TableActions';

jest.mock('@/hooks/useAccess', () => ({
  useAccess: () => ({
    hasAnyPermission: (permissions: string[]) => permissions.includes('view'),
    hasRole: (role: string) => role === 'manager',
  }),
}));

test('只统计当前行有权限且符合状态的操作，第三项开始折叠', async () => {
  const edit = jest.fn();
  function row(active: boolean) {
    return (
      <TableActions>
        <AccessControl permission="delete">
          <Button>删除</Button>
        </AccessControl>
        <AccessControl permission="view">
          <Button>查看</Button>
        </AccessControl>
        <React.Fragment key="state">
          {active && <Button>停用</Button>}
          <AccessControl role={['manager']}>
            <Button onClick={edit}>修改信息</Button>
          </AccessControl>
        </React.Fragment>
      </TableActions>
    );
  }
  const view = render(row(false));
  expect(screen.getAllByRole('button')).toHaveLength(2);
  expect(screen.queryByText('更多')).toBeNull();
  view.rerender(row(true));
  expect(screen.queryByText('修改信息')).toBeNull();
  const trigger = screen.getByRole('button', { name: /更多/ });
  fireEvent.click(trigger);
  expect(await screen.findByText('修改信息')).toBeTruthy();
  expect(screen.queryByText(/删\s*除/)).toBeNull();
  fireEvent.keyDown(screen.getByRole('menuitem'), {
    key: 'Enter',
    which: 13,
    keyCode: 13,
  });
  expect(edit).toHaveBeenCalledTimes(1);
  expect(trigger.getAttribute('aria-expanded')).toBe('false');
});

test('更多菜单保留禁用态和二次确认，只有确认才执行操作', async () => {
  const remove = jest.fn();
  const disabled = jest.fn();
  render(
    <TableActions>
      <Button>查看</Button>
      <Button>编辑</Button>
      <Button disabled onClick={disabled}>
        设为默认
      </Button>
      <Popconfirm
        title="确认删除该项？"
        onConfirm={remove}
        okText="确认删除"
        cancelText="暂不删除"
      >
        <Button danger>删除记录</Button>
      </Popconfirm>
    </TableActions>,
  );
  const trigger = screen.getByRole('button', { name: /更多/ });
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByText('设为默认'));
  expect(disabled).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('删除记录'));
  expect(await screen.findByText('确认删除该项？')).toBeTruthy();
  expect(trigger.getAttribute('aria-expanded')).toBe('true');
  fireEvent.click(screen.getByText('暂不删除'));
  expect(remove).not.toHaveBeenCalled();
  await waitFor(() =>
    expect(trigger.getAttribute('aria-expanded')).toBe('false'),
  );
  fireEvent.click(trigger);
  fireEvent.click(await screen.findByText('删除记录'));
  fireEvent.click(await screen.findByText('确认删除'));
  expect(remove).toHaveBeenCalledTimes(1);
  await waitFor(() =>
    expect(trigger.getAttribute('aria-expanded')).toBe('false'),
  );
});
