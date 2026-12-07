import {
  DeleteOutlined,
  EditOutlined,
  MenuOutlined,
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
import { deletePackage, queryPackages } from '@/services/web/tenant/package';
import type { TenantPackageVo } from '@/services/web/tenant/typings';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import MenuAssign from './components/MenuAssign';
import PackageForm from './components/PackageForm';

const statusMap: Record<number, { text: string; color: string }> = {
  0: { text: '禁用', color: 'red' },
  1: { text: '正常', color: 'green' },
};

const PackagePage: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const formDialog = useDialog<TenantPackageVo | null>();
  const menuDialog = useDialog<number>();

  const columns: ProColumns<TenantPackageVo>[] = [
    {
      title: '套餐名称',
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
    },
    {
      title: '描述',
      dataIndex: 'description',
      width: 220,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      hideInSearch: true,
      render: (_, record) => {
        const item = statusMap[record.status];
        return item ? <Tag color={item.color}>{item.text}</Tag> : '-';
      },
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
          <AccessControl permission="tenant:package:update">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            >
              编辑
            </Button>
          </AccessControl>
          <AccessControl permission="tenant:package:update">
            <Button
              type="link"
              icon={<MenuOutlined />}
              onClick={() => handleMenuAssign(record)}
            >
              分配菜单
            </Button>
          </AccessControl>
          <AccessControl permission="tenant:package:delete">
            <Popconfirm
              title="确定要删除此套餐吗？"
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

  const handleEdit = (record: TenantPackageVo) => {
    formDialog.open(record);
  };

  const handleDelete = async (record: TenantPackageVo) => {
    try {
      await deletePackage(record.id);
      message.success('删除成功');
      actionRef.current?.reload();
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handleMenuAssign = (record: TenantPackageVo) => {
    menuDialog.open(record.id);
  };

  const handleFormSuccess = () => {
    formDialog.close();
    actionRef.current?.reload();
  };

  const handleMenuSuccess = () => {
    menuDialog.close();
    actionRef.current?.reload();
  };

  return (
    <PageContainer>
      <ProTable<TenantPackageVo>
        headerTitle="租户套餐"
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        scroll={{ x: getTableScrollX(columns) }}
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const response = await queryPackages({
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
          <AccessControl key="add" permission="tenant:package:create">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              新增
            </Button>
          </AccessControl>,
        ]}
      />

      <DialogHost dialog={formDialog}>
        {({ visible, data }) => (
          <PackageForm
            visible={visible}
            record={data}
            onCancel={() => formDialog.close()}
            onSuccess={handleFormSuccess}
          />
        )}
      </DialogHost>

      <DialogHost dialog={menuDialog}>
        {({ visible, data }) => (
          <MenuAssign
            visible={visible}
            packageId={data}
            onCancel={() => menuDialog.close()}
            onSuccess={handleMenuSuccess}
          />
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default PackagePage;
