import {
  DeleteOutlined,
  EditOutlined,
  ExportOutlined,
  EyeOutlined,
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
import { deleteApp, exportApps, queryApps } from '@/services/web/open/app';
import type { AppVo } from '@/services/web/open/typings';
import { saveBlob } from '@/utils/download';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import AppForm from './components/AppForm';
import SecretModal from './components/SecretModal';

const AppPage: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const formDialog = useDialog<AppVo | null>();
  const secretDialog = useDialog<AppVo>();

  const columns: ProColumns<AppVo>[] = [
    {
      title: '应用名称',
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
    },
    {
      title: 'AccessKey',
      dataIndex: 'accessKey',
      width: 180,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 100,
      valueEnum: {
        1: { text: '启用', status: 'Success' },
        2: { text: '禁用', status: 'Default' },
      },
      render: (_, record) => (
        <Tag color={record.status === 1 ? 'green' : 'default'}>
          {record.status === 1 ? '启用' : '禁用'}
        </Tag>
      ),
    },
    {
      title: '描述',
      dataIndex: 'description',
      width: 220,
      ellipsis: true,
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
          <AccessControl permission="open:app:update">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            >
              编辑
            </Button>
          </AccessControl>
          <AccessControl permission="open:app:secret">
            <Button
              type="link"
              icon={<EyeOutlined />}
              onClick={() => handleViewSecret(record)}
            >
              查看密钥
            </Button>
          </AccessControl>
          <AccessControl permission="open:app:delete">
            <Popconfirm
              title="确认删除该应用吗？"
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

  const handleEdit = (record: AppVo) => {
    formDialog.open(record);
  };

  const handleViewSecret = (record: AppVo) => {
    secretDialog.open(record);
  };

  const handleDelete = async (record: AppVo) => {
    try {
      await deleteApp(record.id);
      message.success('删除成功');
      actionRef.current?.reload();
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handleExport = async () => {
    try {
      const blob = await exportApps();
      saveBlob(blob as Blob, 'apps.xlsx');
      message.success('导出成功');
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  const handleFormSuccess = () => {
    formDialog.close();
    actionRef.current?.reload();
  };

  return (
    <PageContainer>
      <ProTable<AppVo>
        headerTitle="开放平台应用"
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        scroll={{ x: getTableScrollX(columns) }}
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const response = await queryApps({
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
          <AccessControl key="add" permission="open:app:create">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              新增
            </Button>
          </AccessControl>,
          <AccessControl key="export" permission="open:app:export">
            <Button icon={<ExportOutlined />} onClick={handleExport}>
              导出
            </Button>
          </AccessControl>,
        ]}
      />

      <DialogHost dialog={formDialog}>
        {({ visible, data }) => (
          <AppForm
            visible={visible}
            record={data}
            onCancel={() => formDialog.close()}
            onSuccess={handleFormSuccess}
          />
        )}
      </DialogHost>

      <DialogHost dialog={secretDialog}>
        {({ visible, data }) => (
          <SecretModal
            visible={visible}
            app={data}
            onCancel={() => secretDialog.close()}
          />
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default AppPage;
