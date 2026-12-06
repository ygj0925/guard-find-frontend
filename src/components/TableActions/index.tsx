import { DownOutlined } from '@ant-design/icons';
import {
  Button,
  Dropdown,
  Popconfirm,
  type PopconfirmProps,
  Space,
} from 'antd';
import React, { useState } from 'react';
import AccessControl, {
  type AccessControlProps,
  resolveAccessContent,
} from '@/components/AccessControl';
import { useAccess } from '@/hooks/useAccess';

// 先展开权限和条件分支，再按本行实际显示的操作分组。
function visibleActions(
  children: React.ReactNode,
  access: ReturnType<typeof useAccess>,
): React.ReactNode[] {
  return (
    React.Children.map(children, (child): React.ReactNode => {
      if (
        React.isValidElement<AccessControlProps>(child) &&
        child.type === AccessControl
      ) {
        return visibleActions(
          resolveAccessContent(child.props, access),
          access,
        );
      }
      if (
        React.isValidElement<React.PropsWithChildren>(child) &&
        child.type === React.Fragment
      ) {
        return visibleActions(child.props.children, access);
      }
      return child === '' ? null : child;
    }) ?? []
  );
}

function MoreActions({ actions }: { actions: React.ReactNode[] }) {
  const [open, setOpen] = useState(false);
  const items = actions.map((action, index) => {
    const confirm =
      React.isValidElement<PopconfirmProps>(action) &&
      action.type === Popconfirm;
    // 保留原来的确认框和异步回调，确认或取消后再收起菜单。
    const label = confirm
      ? React.cloneElement(action, {
          onOpenChange(next, event) {
            action.props.onOpenChange?.(next, event);
            if (!next) setOpen(false);
          },
        })
      : action;
    const disabled =
      React.isValidElement<{ disabled?: boolean; loading?: boolean }>(action) &&
      Boolean(action.props.disabled || action.props.loading);
    return { key: index, label, disabled };
  });

  return (
    <Dropdown
      trigger={['click']}
      placement="bottomRight"
      overlayClassName="table-actions-menu"
      open={open}
      onOpenChange={(next, info) => {
        if (info.source === 'trigger') setOpen(next);
      }}
      menu={{
        items,
        onClick: ({ key, domEvent }) => {
          // 键盘激活菜单项时也触发原按钮，保留它的禁用和确认逻辑。
          if (
            domEvent.type === 'keydown' &&
            domEvent.target === domEvent.currentTarget
          ) {
            domEvent.preventDefault();
            domEvent.currentTarget.querySelector('button')?.click();
            return;
          }
          if (domEvent.type === 'keydown') return;
          const action = actions[Number(key)];
          if (!React.isValidElement(action) || action.type !== Popconfirm)
            setOpen(false);
        },
      }}
    >
      <Button
        type="link"
        size="small"
        aria-expanded={open}
        aria-haspopup="menu"
      >
        更多 <DownOutlined aria-hidden style={{ fontSize: 10 }} />
      </Button>
    </Dropdown>
  );
}

export default function TableActions({ children }: React.PropsWithChildren) {
  const actions = visibleActions(children, useAccess());
  if (!actions.length) return null;
  return (
    <Space size={4} className="table-actions" wrap>
      {actions.slice(0, 2)}
      {actions.length > 2 && <MoreActions actions={actions.slice(2)} />}
    </Space>
  );
}
