import {
  CalculatorOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  FolderAddOutlined,
  ReloadOutlined,
} from '@ant-design/icons';
import {
  type ActionType,
  ModalForm,
  PageContainer,
  type ProColumns,
  ProFormText,
  ProTable,
} from '@ant-design/pro-components';
import { Button, message, Space, Tabs } from 'antd';
import React, { useRef } from 'react';
import AccessControl from '@/components/AccessControl';
import DialogHost, { useDialog } from '@/components/DialogHost';
import TableActions from '@/components/TableActions';
import { useAccess } from '@/hooks/useAccess';
import {
  calcDirSize,
  createDir,
  deleteFile,
  queryFiles,
  renameFile,
} from '@/services/web/file';
import type { FileQuery, FileReq, FileVo } from '@/services/web/file/typings';
import { formatFileSize } from '@/utils/format';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import FileUpload from './components/FileUpload';
import RecycleBin from './components/RecycleBin';
import StorageStats from './components/StorageStats';

/** 后端 `FileTypeEnum.DIR` */
const TYPE_DIR = 0;

/** 触发浏览器下载：后端 `FileResp.url` 是对象存储地址（公共读或带签名），不走本站鉴权 */
function openDownload(url: string, filename: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

const FilePage: React.FC = () => {
  const actionRef = useRef<ActionType>(null);
  const { hasAnyPermission } = useAccess();
  const dirDialog = useDialog();
  const renameDialog = useDialog<FileVo>();

  const reload = () => actionRef.current?.reload();

  const handleDelete = async (record: FileVo) => {
    await deleteFile(record.id);
    message.success('已移入回收站');
    reload();
  };

  const handleCalcSize = async (record: FileVo) => {
    const response = await calcDirSize(record.id);
    message.info({
      content: `${record.originalName || record.name}：${formatFileSize(
        Number(response.data?.size) || 0,
      )}`,
      duration: 4,
    });
  };

  const columns: ProColumns<FileVo>[] = [
    {
      title: '文件名',
      // 展示与筛选都用 originalName（后端 `FileQuery.originalName` 做 like）
      dataIndex: 'originalName',
      width: 240,
      ellipsis: true,
      render: (_, record) => (
        <Space size={4}>
          {record.type === TYPE_DIR && (
            <FolderAddOutlined style={{ color: '#faad14' }} />
          )}
          <span>{record.originalName || record.name}</span>
        </Space>
      ),
    },
    {
      title: '大小',
      dataIndex: 'size',
      width: 120,
      hideInSearch: true,
      render: (_, record) => formatFileSize(record.size),
    },
    {
      title: '类型',
      dataIndex: 'type',
      width: 100,
      valueEnum: {
        0: { text: '目录' },
        1: { text: '其他' },
        2: { text: '图片' },
        3: { text: '文档' },
        4: { text: '视频' },
        5: { text: '音频' },
      },
    },
    {
      title: '上级目录',
      dataIndex: 'parentPath',
      width: 140,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '存储',
      dataIndex: 'storageName',
      width: 100,
      hideInSearch: true,
    },
    {
      title: '上传者',
      dataIndex: 'createUserString',
      width: 120,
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
          <AccessControl permission="system:file:update">
            <Button
              type="link"
              size="small"
              icon={<EditOutlined />}
              onClick={() => renameDialog.open(record)}
            >
              重命名
            </Button>
          </AccessControl>
          {record.type !== TYPE_DIR && record.url && (
            <Button
              type="link"
              size="small"
              icon={<DownloadOutlined />}
              onClick={() =>
                openDownload(record.url, record.originalName || record.name)
              }
            >
              下载
            </Button>
          )}
          {record.type === TYPE_DIR && (
            <AccessControl permission="system:file:calcDirSize">
              <Button
                type="link"
                size="small"
                icon={<CalculatorOutlined />}
                onClick={() => handleCalcSize(record)}
              >
                计算大小
              </Button>
            </AccessControl>
          )}
          <AccessControl permission="system:file:delete">
            <Button
              type="link"
              size="small"
              danger
              icon={<DeleteOutlined />}
              onClick={() => handleDelete(record)}
            >
              移入回收站
            </Button>
          </AccessControl>
        </TableActions>
      ),
    },
  ];

  const fileList = (
    <ProTable<FileVo, FileQuery>
      headerTitle="文件列表"
      actionRef={actionRef}
      rowKey="id"
      columns={columns}
      scroll={{ x: getTableScrollX(columns) }}
      pagination={{ defaultPageSize: 10 }}
      request={async ({ current, pageSize, ...rest }) => {
        const response = await queryFiles({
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
        <AccessControl
          key="mkdir"
          permission="system:file:createDir"
          mode="disable"
          disabledTip="没有新建文件夹的权限"
        >
          <Button
            icon={<FolderAddOutlined />}
            onClick={() => dirDialog.open(undefined)}
          >
            新建文件夹
          </Button>
        </AccessControl>,
        <AccessControl
          key="upload"
          permission="system:file:upload"
          mode="disable"
          disabledTip="没有上传文件的权限"
        >
          <FileUpload onSuccess={reload} />
        </AccessControl>,
        <Button key="refresh" icon={<ReloadOutlined />} onClick={reload}>
          刷新
        </Button>,
      ]}
    />
  );

  return (
    <PageContainer>
      <StorageStats />
      <Tabs
        defaultActiveKey="files"
        items={[
          { key: 'files', label: '文件列表', children: fileList },
          ...(hasAnyPermission(['system:fileRecycle:list'])
            ? [{ key: 'recycle', label: '回收站', children: <RecycleBin /> }]
            : []),
        ]}
      />

      {/* 创建文件夹：后端 createDir 显式要求 parentPath 非空 */}
      <DialogHost dialog={dirDialog}>
        {({ visible }) => (
          <ModalForm
            title="新建文件夹"
            open={visible}
            width={480}
            modalProps={{
              destroyOnHidden: true,
              onCancel: () => dirDialog.close(),
            }}
            initialValues={{ parentPath: '/' }}
            onFinish={async (values) => {
              await createDir(values as FileReq);
              message.success('文件夹创建成功');
              dirDialog.close();
              reload();
              return true;
            }}
          >
            <ProFormText
              name="originalName"
              label="文件夹名称"
              placeholder="请输入文件夹名称"
              rules={[
                { required: true, message: '请输入文件夹名称' },
                {
                  pattern: /^[^/\\]{1,255}$/,
                  message: '不能包含 / \\，且长度不超过 255',
                },
              ]}
            />
            <ProFormText
              name="parentPath"
              label="上级目录"
              placeholder="例如 / 或 /2026/09"
              rules={[{ required: true, message: '上级目录不能为空' }]}
            />
          </ModalForm>
        )}
      </DialogHost>

      {/* 重命名：`PUT /system/file/{id}`，body 是 FileReq（originalName 必填） */}
      <DialogHost dialog={renameDialog}>
        {({ visible, data }) => (
          <ModalForm
            title="重命名"
            open={visible}
            width={480}
            modalProps={{
              destroyOnHidden: true,
              onCancel: () => renameDialog.close(),
            }}
            initialValues={{
              originalName: data?.originalName || data?.name || '',
              parentPath: data?.parentPath || '/',
            }}
            onFinish={async (values) => {
              if (!data) return false;
              await renameFile(data.id, values as FileReq);
              message.success('重命名成功');
              renameDialog.close();
              reload();
              return true;
            }}
          >
            <ProFormText
              name="originalName"
              label="名称"
              rules={[
                { required: true, message: '请输入名称' },
                { max: 255, message: '名称长度不能超过 255 个字符' },
              ]}
            />
            <ProFormText
              name="parentPath"
              label="上级目录"
              placeholder="留空表示不移动"
            />
          </ModalForm>
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default FilePage;
