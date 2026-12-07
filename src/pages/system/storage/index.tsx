import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  StarOutlined,
} from '@ant-design/icons';
import {
  type ActionType,
  PageContainer,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import { Button, message, Popconfirm, Switch, Tag } from 'antd';
import React, { useRef } from 'react';
import AccessControl from '@/components/AccessControl';
import DialogHost, { useDialog } from '@/components/DialogHost';
import TableActions from '@/components/TableActions';
import {
  deleteStorage,
  queryStorages,
  setDefault,
  toggleStatus,
} from '@/services/web/storage';
import type { StorageQuery, StorageVo } from '@/services/web/storage/typings';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import StorageForm from './components/StorageForm';

const storageTypeMap: Record<number, string> = {
  1: '本地存储',
  2: '对象存储',
};

export const StorageManager: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const formDialog = useDialog<StorageVo | null>();

  const handleAdd = () => {
    formDialog.open(null);
  };

  const handleEdit = (record: StorageVo) => {
    formDialog.open(record);
  };

  const handleDelete = async (record: StorageVo) => {
    try {
      await deleteStorage(record.id);
      message.success('删除成功');
      actionRef.current?.reload();
    } catch {
      message.error('删除存储失败，请检查是否有关联文件');
    }
  };

  const handleSetDefault = async (record: StorageVo) => {
    try {
      await setDefault(record.id);
      message.success('设置默认成功');
      actionRef.current?.reload();
    } catch {
      message.error('设置默认存储失败');
    }
  };

  const handleStatusChange = async (record: StorageVo, checked: boolean) => {
    try {
      await toggleStatus(record.id, checked ? 1 : 2);
      message.success('状态更新成功');
      actionRef.current?.reload();
    } catch {
      message.error('更新存储状态失败');
    }
  };

  const handleFormSuccess = () => {
    formDialog.close();
    actionRef.current?.reload();
  };

  const columns: ProColumns<StorageVo>[] = [
    {
      title: '名称',
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
    },
    {
      title: '编码',
      dataIndex: 'code',
      width: 160,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 140,
      valueEnum: {
        1: { text: '本地存储' },
        2: { text: '对象存储' },
      },
      render: (_, record) => storageTypeMap[record.type] || '-',
    },
    {
      title: 'Endpoint',
      dataIndex: 'endpoint',
      width: 220,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: 'Bucket / 存储路径',
      dataIndex: 'bucketName',
      width: 180,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '默认',
      dataIndex: 'isDefault',
      width: 100,
      hideInSearch: true,
      render: (_, record) =>
        record.isDefault ? <Tag color="green">默认</Tag> : <Tag>否</Tag>,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      valueEnum: { 1: { text: '启用' }, 2: { text: '禁用' } },
      render: (_, record) => (
        <AccessControl permission="system:storage:updateStatus" mode="disable">
          <Switch
            disabled={record.isDefault}
            checked={record.status === 1}
            onChange={(checked) => handleStatusChange(record, checked)}
          />
        </AccessControl>
      ),
    },
    {
      title: '创建时间',
      dataIndex: 'createTime',
      hideInSearch: true,
      width: 180,
    },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      className: 'table-action-column',
      width: actionColumnWidth.longLabels,
      render: (_, record) => (
        <TableActions>
          <AccessControl permission="system:storage:update">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            >
              编辑
            </Button>
          </AccessControl>
          {!record.isDefault && record.status === 1 && (
            <AccessControl permission="system:storage:setDefault">
              <Popconfirm
                title="确定设为默认存储吗？"
                description="后续文件上传将使用该存储，已有文件不会迁移。"
                onConfirm={() => handleSetDefault(record)}
              >
                <Button type="link" icon={<StarOutlined />}>
                  设为默认
                </Button>
              </Popconfirm>
            </AccessControl>
          )}
          {!record.isDefault && (
            <AccessControl permission="system:storage:delete">
              <Popconfirm
                title="确定要删除吗？"
                onConfirm={() => handleDelete(record)}
              >
                <Button type="link" danger icon={<DeleteOutlined />}>
                  删除
                </Button>
              </Popconfirm>
            </AccessControl>
          )}
        </TableActions>
      ),
    },
  ];

  return (
    <>
      <ProTable<StorageVo>
        headerTitle="存储管理"
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        scroll={{ x: getTableScrollX(columns) }}
        pagination={false}
        request={async (params) => {
          const { name, type, status } = params as StorageQuery;
          const response = await queryStorages({ name, type, status });
          // 后端 `GET /system/storage/list` 不分页
          return {
            data: response.data || [],
            success: true,
          };
        }}
        toolBarRender={() => [
          <AccessControl key="add" permission="system:storage:create">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              新增
            </Button>
          </AccessControl>,
        ]}
      />

      <DialogHost dialog={formDialog}>
        {({ visible, data }) => (
          <StorageForm
            visible={visible}
            record={data}
            onCancel={() => formDialog.close()}
            onSuccess={handleFormSuccess}
          />
        )}
      </DialogHost>
    </>
  );
};

export default function StoragePage() {
  return (
    <PageContainer>
      <AccessControl
        permission="system:storage:list"
        fallback="暂无查看存储配置的权限"
      >
        <StorageManager />
      </AccessControl>
    </PageContainer>
  );
}
