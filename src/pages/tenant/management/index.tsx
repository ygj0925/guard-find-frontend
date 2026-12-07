import {
  DeleteOutlined,
  EditOutlined,
  KeyOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import {
  type ActionType,
  PageContainer,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import { Button, message, Popconfirm, Tag } from 'antd';
import React, { useRef } from 'react';
import AccessControl from '@/components/AccessControl';
import DialogHost, { useDialog } from '@/components/DialogHost';
import TableActions from '@/components/TableActions';
import { deleteTenant, queryTenants } from '@/services/web/tenant/management';
import type { TenantVo } from '@/services/web/tenant/typings';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import ResetPassword from './components/ResetPassword';
import TenantForm from './components/TenantForm';

const statusMap: Record<number, { text: string; color: string }> = {
  0: { text: '禁用', color: 'red' },
  1: { text: '正常', color: 'green' },
};

const TenantPage: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const formDialog = useDialog<TenantVo | null>();
  const resetDialog = useDialog<number>();

  const columns: ProColumns<TenantVo>[] = [
    {
      title: '租户名称',
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
    },
    {
      title: '域名',
      dataIndex: 'domain',
      width: 180,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '管理员账号',
      dataIndex: 'adminUsername',
      width: 140,
      hideInSearch: true,
    },
    {
      title: '套餐名称',
      dataIndex: 'packageName',
      width: 140,
      hideInSearch: true,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      valueType: 'select',
      valueEnum: {
        0: { text: '禁用', status: 'Error' },
        1: { text: '正常', status: 'Success' },
      },
      render: (_, record) => {
        const item = statusMap[record.status];
        return item ? <Tag color={item.color}>{item.text}</Tag> : '-';
      },
    },
    {
      title: '过期时间',
      dataIndex: 'expireTime',
      width: 180,
      hideInSearch: true,
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      width: 180,
      hideInSearch: true,
    },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      className: 'table-action-column',
      width: actionColumnWidth.longLabels,
      render: (_, record) => (
        <TableActions>
          <AccessControl permission="tenant:management:update">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            >
              编辑
            </Button>
          </AccessControl>
          <AccessControl permission="tenant:management:updateAdminUserPwd">
            <Button
              type="link"
              icon={<KeyOutlined />}
              onClick={() => handleResetPassword(record)}
            >
              重置密码
            </Button>
          </AccessControl>
          <AccessControl permission="tenant:management:delete">
            <Popconfirm
              title="确定要删除此租户吗？"
              onConfirm={() => handleDelete(record)}
            >
              <Button type="link" danger icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          </AccessControl>
        </TableActions>
      ),
    },
  ];

  const handleAdd = () => {
    formDialog.open(null);
  };

  const handleEdit = (record: TenantVo) => {
    formDialog.open(record);
  };

  const handleDelete = async (record: TenantVo) => {
    try {
      await deleteTenant(record.id);
      message.success('删除成功');
      actionRef.current?.reload();
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handleResetPassword = (record: TenantVo) => {
    resetDialog.open(record.id);
  };

  const handleFormSuccess = () => {
    formDialog.close();
    actionRef.current?.reload();
  };

  const handleResetSuccess = () => {
    resetDialog.close();
  };

  return (
    <PageContainer>
      <ProTable<TenantVo>
        headerTitle="租户管理"
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        scroll={{ x: getTableScrollX(columns) }}
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const response = await queryTenants({
            page: current as number,
            size: pageSize as number,
            ...rest,
          });
          return {
            data: response.data?.list || [],
            total: response.data?.total || 0,
            success: true,
          };
        }}
        toolBarRender={() => [
          <AccessControl key="add" permission="tenant:management:create">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              新增
            </Button>
          </AccessControl>,
        ]}
      />

      <DialogHost dialog={formDialog}>
        {({ visible, data }) => (
          <TenantForm
            visible={visible}
            record={data}
            onCancel={() => formDialog.close()}
            onSuccess={handleFormSuccess}
          />
        )}
      </DialogHost>

      <DialogHost dialog={resetDialog}>
        {({ visible, data }) => (
          <ResetPassword
            visible={visible}
            tenantId={data}
            onCancel={() => resetDialog.close()}
            onSuccess={handleResetSuccess}
          />
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default TenantPage;
