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
import { Button, message, Popconfirm, Tag } from 'antd';
import React, { useRef } from 'react';
import AccessControl from '@/components/AccessControl';
import DialogHost, { useDialog } from '@/components/DialogHost';
import TableActions from '@/components/TableActions';
import {
  deleteSmsConfig,
  querySmsConfigs,
  setDefaultSms,
} from '@/services/web/sms/config';
import type { SmsConfigVo } from '@/services/web/sms/typings';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import SmsConfigForm from './components/SmsConfigForm';

const SmsConfigPage: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const formDialog = useDialog<SmsConfigVo | null>();

  const handleAdd = () => {
    formDialog.open(null);
  };

  const handleEdit = (record: SmsConfigVo) => {
    formDialog.open(record);
  };

  const handleDelete = async (record: SmsConfigVo) => {
    try {
      await deleteSmsConfig(record.id);
      message.success('删除成功');
      actionRef.current?.reload();
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handleSetDefault = async (record: SmsConfigVo) => {
    try {
      await setDefaultSms(record.id);
      message.success('设置默认成功');
      actionRef.current?.reload();
    } catch (error) {
      console.error('Set default failed:', error);
    }
  };

  const handleFormSuccess = () => {
    formDialog.close();
    actionRef.current?.reload();
  };

  const columns: ProColumns<SmsConfigVo>[] = [
    {
      title: '名称',
      dataIndex: 'name',
      width: 180,
      ellipsis: true,
    },
    {
      title: '厂商',
      dataIndex: 'supplier',
      width: 140,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '签名',
      dataIndex: 'signature',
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
      hideInSearch: true,
      render: (_, record) =>
        record.status === 1 ? (
          <Tag color="green">启用</Tag>
        ) : (
          <Tag color="red">禁用</Tag>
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
          <AccessControl permission="system:smsConfig:update">
            <Button
              type="link"
              icon={<EditOutlined />}
              onClick={() => handleEdit(record)}
            >
              编辑
            </Button>
          </AccessControl>
          {!record.isDefault && (
            <AccessControl permission="system:smsConfig:setDefault">
              <Popconfirm
                title="确定设为默认短信配置吗？"
                onConfirm={() => handleSetDefault(record)}
              >
                <Button type="link" icon={<StarOutlined />}>
                  默认
                </Button>
              </Popconfirm>
            </AccessControl>
          )}
          <AccessControl permission="system:smsConfig:delete">
            <Popconfirm
              title="确定要删除吗？"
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

  return (
    <PageContainer>
      <ProTable<SmsConfigVo>
        headerTitle="短信配置"
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        scroll={{ x: getTableScrollX(columns) }}
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const response = await querySmsConfigs({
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
          <AccessControl key="add" permission="system:smsConfig:create">
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
              新增
            </Button>
          </AccessControl>,
        ]}
      />

      <DialogHost dialog={formDialog}>
        {({ visible, data }) => (
          <SmsConfigForm
            visible={visible}
            record={data}
            onCancel={() => formDialog.close()}
            onSuccess={handleFormSuccess}
          />
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default SmsConfigPage;
