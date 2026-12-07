import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  type ActionType,
  PageContainer,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import { useIntl, useModel } from '@umijs/max';
import { Button, message, Popconfirm, Tag } from 'antd';
import React, { useRef } from 'react';
import AccessControl from '@/components/AccessControl';
import DialogHost, { useDialog } from '@/components/DialogHost';
import Icon from '@/components/Icon/Icon';
import TableActions from '@/components/TableActions';
import type { SysMenuVo } from '@/services/web/system';
import { menu } from '@/services/web/system';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import MenuForm from './components/MenuForm';

const MenuPage: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const intl = useIntl();
  const { refreshAuthorization } = useModel('authorization');
  const formDialog = useDialog<{
    record: SysMenuVo | null;
    parent: SysMenuVo | null;
  }>();

  const typeMap: Record<number, { label: string; color: string }> = {
    1: {
      label: intl.formatMessage({ id: 'system.menu.type.directory' }),
      color: 'blue',
    },
    2: {
      label: intl.formatMessage({ id: 'system.menu.type.menu' }),
      color: 'green',
    },
    3: {
      label: intl.formatMessage({ id: 'system.menu.type.button' }),
      color: 'orange',
    },
  };

  const columns: ProColumns<SysMenuVo>[] = [
    {
      title: intl.formatMessage({ id: 'system.menu.name' }),
      dataIndex: 'title',
      width: 180,
      ellipsis: true,
    },
    {
      title: intl.formatMessage({ id: 'system.menu.type' }),
      dataIndex: 'type',
      width: 80,
      render: (_, record) => {
        const typeInfo = typeMap[record.type];
        return typeInfo ? (
          <Tag color={typeInfo.color}>{typeInfo.label}</Tag>
        ) : (
          '-'
        );
      },
    },
    {
      title: intl.formatMessage({ id: 'system.menu.icon' }),
      dataIndex: 'icon',
      width: 80,
      hideInSearch: true,
      render: (_, record) =>
        record.icon ? (
          <Icon
            type={record.icon}
            title={record.icon}
            style={{ fontSize: 18 }}
          />
        ) : (
          '-'
        ),
    },
    {
      title: intl.formatMessage({ id: 'system.menu.path' }),
      dataIndex: 'path',
      width: 220,
      ellipsis: true,
    },
    {
      title: intl.formatMessage({ id: 'system.menu.permission' }),
      dataIndex: 'permission',
      width: 220,
      ellipsis: true,
    },
    {
      title: intl.formatMessage({ id: 'system.menu.target.type' }),
      dataIndex: 'isExternal',
      width: 100,
      render: (_, record) =>
        record.isExternal
          ? intl.formatMessage({ id: 'common.operation.yes' })
          : intl.formatMessage({ id: 'common.operation.no' }),
      hideInSearch: true,
    },
    {
      title: intl.formatMessage({ id: 'common.field.sort' }),
      dataIndex: 'sort',
      width: 80,
      hideInSearch: true,
    },
    {
      title: intl.formatMessage({ id: 'common.table.actions' }),
      valueType: 'option',
      fixed: 'right',
      className: 'table-action-column',
      width: actionColumnWidth.longLabels,
      render: (_, record) => (
        <TableActions>
          {record.type !== 3 && (
            <AccessControl permission="system:menu:create">
              <Button
                type="link"
                icon={<PlusOutlined />}
                onClick={() => handleAddChild(record)}
              >
                {intl.formatMessage({ id: 'common.operation.add.child' })}
              </Button>
            </AccessControl>
          )}
          <AccessControl permission="system:menu:update">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            >
              {intl.formatMessage({ id: 'common.operation.edit' })}
            </Button>
          </AccessControl>
          <AccessControl permission="system:menu:delete">
            <Popconfirm
              title={intl.formatMessage({ id: 'common.delete.confirm' })}
              description={intl.formatMessage({
                id: 'system.menu.delete.children.confirm',
              })}
              onConfirm={() => handleDelete(record)}
            >
              <Button type="link" danger icon={<DeleteOutlined />}>
                {intl.formatMessage({ id: 'common.operation.delete' })}
              </Button>
            </Popconfirm>
          </AccessControl>
        </TableActions>
      ),
    },
  ];

  const handleAdd = () => {
    formDialog.open({ record: null, parent: null });
  };

  const handleAddChild = (record: SysMenuVo) => {
    formDialog.open({ record: null, parent: record });
  };

  const handleEdit = (record: SysMenuVo) => {
    formDialog.open({ record, parent: null });
  };

  const handleDelete = async (record: SysMenuVo) => {
    try {
      await menu.del(record);
      await refreshAuthorization();
      message.success(intl.formatMessage({ id: 'common.delete.success' }));
      actionRef.current?.reload();
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  /** 清理菜单缓存：`DELETE /system/menu/cache`（改完菜单后让动态路由生效） */
  const handleClearCache = async () => {
    try {
      await menu.clearCache();
      await refreshAuthorization();
      message.success('菜单与权限已刷新');
    } catch (error) {
      console.error('Clear cache failed:', error);
    }
  };

  const handleFormSuccess = async () => {
    await refreshAuthorization();
    formDialog.close();
    actionRef.current?.reload();
  };

  return (
    <PageContainer>
      <ProTable<SysMenuVo>
        headerTitle={intl.formatMessage({ id: 'system.menu.title' })}
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        virtual
        scroll={{ x: getTableScrollX(columns), y: 480 }}
        search={false}
        pagination={false}
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const response = await menu.query(rest as any);
          return {
            data: response.data || [],
            success: true,
          };
        }}
        toolBarRender={() => [
          <AccessControl key="add" permission="system:menu:create">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              {intl.formatMessage({ id: 'common.operation.add' })}
            </Button>
          </AccessControl>,
          <AccessControl key="clearCache" permission="system:menu:clearCache">
            <Button icon={<ReloadOutlined />} onClick={handleClearCache}>
              清理菜单缓存
            </Button>
          </AccessControl>,
        ]}
      />

      <DialogHost dialog={formDialog}>
        {({ visible, data }) => (
          <MenuForm
            visible={visible}
            menu={data.record}
            parentMenu={data.parent}
            onCancel={() => formDialog.close()}
            onSuccess={handleFormSuccess}
          />
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default MenuPage;
