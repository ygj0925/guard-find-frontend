import {
  DownloadOutlined,
  EyeOutlined,
  SettingOutlined,
} from '@ant-design/icons';
import {
  type ActionType,
  PageContainer,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import { Button, message } from 'antd';
import React, { useRef, useState } from 'react';
import AccessControl from '@/components/AccessControl';
import DialogHost, { useDialog } from '@/components/DialogHost';
import TableActions from '@/components/TableActions';
import {
  batchGenerate,
  downloadCode,
  queryTables,
} from '@/services/web/code/generator';
import type { GeneratorTableVo } from '@/services/web/code/typings';
import { saveBlob } from '@/utils/download';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import CodePreview from './components/CodePreview';
import FieldConfig from './components/FieldConfig';
import TableConfig from './components/TableConfig';

const GeneratorPage: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const tableConfigDialog = useDialog<string>();
  const fieldConfigDialog = useDialog<string>();
  const previewDialog = useDialog<string>();
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);

  const columns: ProColumns<GeneratorTableVo>[] = [
    {
      title: '表名',
      dataIndex: 'tableName',
      width: 180,
      ellipsis: true,
    },
    {
      title: '表注释',
      dataIndex: 'comment',
      width: 220,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '类名前缀',
      dataIndex: 'classNamePrefix',
      width: 140,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '模块名',
      dataIndex: 'moduleName',
      width: 140,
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
      width: actionColumnWidth.icons,
      render: (_, record) => (
        <TableActions>
          <AccessControl permission="code:generator:config">
            <Button
              type="link"
              icon={<SettingOutlined />}
              onClick={() => handleConfigure(record)}
            >
              配置
            </Button>
          </AccessControl>
          <AccessControl permission="code:generator:preview">
            <Button
              type="link"
              icon={<EyeOutlined />}
              onClick={() => handlePreview(record)}
            >
              预览
            </Button>
          </AccessControl>
          <AccessControl permission="code:generator:generate">
            <Button
              type="link"
              icon={<DownloadOutlined />}
              onClick={() => handleDownload(record)}
            >
              下载
            </Button>
          </AccessControl>
        </TableActions>
      ),
    },
  ];

  const handleConfigure = (record: GeneratorTableVo) => {
    tableConfigDialog.open(record.tableName);
  };

  const handlePreview = (record: GeneratorTableVo) => {
    previewDialog.open(record.tableName);
  };

  const handleDownload = async (record: GeneratorTableVo) => {
    try {
      const blob = await downloadCode(record.tableName);
      saveBlob(blob as Blob, `${record.tableName}.zip`);
      message.success('下载成功');
    } catch (error) {
      console.error('Download failed:', error);
    }
  };

  const handleBatchGenerate = async () => {
    if (selectedRowKeys.length === 0) {
      message.warning('请选择要生成的表');
      return;
    }
    try {
      const blob = await batchGenerate(selectedRowKeys as string[]);
      saveBlob(blob as Blob, 'batch-code.zip');
      message.success('批量生成成功');
      setSelectedRowKeys([]);
    } catch (error) {
      console.error('Batch generate failed:', error);
    }
  };

  const handleTableConfigSuccess = () => {
    tableConfigDialog.close();
    actionRef.current?.reload();
  };

  const handleFieldConfigSuccess = () => {
    fieldConfigDialog.close();
    actionRef.current?.reload();
  };

  return (
    <PageContainer>
      <ProTable<GeneratorTableVo>
        headerTitle="代码生成"
        actionRef={actionRef}
        rowKey="tableName"
        columns={columns}
        scroll={{ x: getTableScrollX(columns, 64) }}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => setSelectedRowKeys(keys),
        }}
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const response = await queryTables({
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
          <AccessControl key="batch" permission="code:generator:generate">
            <Button
              type="primary"
              icon={<DownloadOutlined />}
              disabled={selectedRowKeys.length === 0}
              onClick={handleBatchGenerate}
            >
              批量生成
            </Button>
          </AccessControl>,
        ]}
      />

      <DialogHost dialog={tableConfigDialog}>
        {({ visible, data }) => (
          <TableConfig
            visible={visible}
            tableName={data}
            onCancel={() => {
              tableConfigDialog.close();
            }}
            onSuccess={handleTableConfigSuccess}
          />
        )}
      </DialogHost>

      <DialogHost dialog={fieldConfigDialog}>
        {({ visible, data }) => (
          <FieldConfig
            visible={visible}
            tableName={data}
            onCancel={() => {
              fieldConfigDialog.close();
            }}
            onSuccess={handleFieldConfigSuccess}
          />
        )}
      </DialogHost>

      <DialogHost dialog={previewDialog}>
        {({ visible, data }) => (
          <CodePreview
            visible={visible}
            tableName={data}
            onCancel={() => {
              previewDialog.close();
            }}
          />
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default GeneratorPage;
