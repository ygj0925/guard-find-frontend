import {
  CrownOutlined,
  DeleteOutlined,
  DownOutlined,
  UpOutlined,
} from '@ant-design/icons';
import {
  type ActionType,
  PageContainer,
  type ProColumns,
  ProTable,
} from '@ant-design/pro-components';
import { Button, message, Popconfirm, Space, Tag } from 'antd';
import React, { lazy, Suspense, useRef, useState } from 'react';
import AccessControl from '@/components/AccessControl';
import DialogHost, { useDialog } from '@/components/DialogHost';
import TableActions from '@/components/TableActions';
import {
  deleteProperty,
  type PropertyVo,
  queryPropertyPage,
  setManager,
  updatePropertyRecommended,
  updatePropertyStatus,
} from '@/services/web/guardfind/property';
import { actionColumnWidth, getTableScrollX } from '@/utils/tableLayout';
import { formatPropertyPrice } from './propertyPricing';
import ReceptionModal from './ReceptionModal';

const PropertyDetails = lazy(() => import('./PropertyDetails'));
const PropertyForm = lazy(() => import('./PropertyForm'));
const HomeOperations = lazy(() => import('./HomeOperations'));

const STATUS_META: Record<number, { text: string; color: string }> = {
  1: { text: '草稿', color: 'default' },
  2: { text: '已上架', color: 'green' },
  3: { text: '已下架', color: 'red' },
};

const TYPE_LABEL: Record<string, string> = {
  house: '住宅',
  apartment: '公寓',
  villa: '别墅',
  shop: '商铺',
};

const PropertyPage: React.FC = () => {
  const details = useDialog<PropertyVo>();
  const [receptionId, setReceptionId] = useState<string>();
  const editor = useDialog<PropertyVo | undefined>();
  const operations = useDialog();
  const actionRef = useRef<ActionType>(null);
  const pendingRecommended = useRef(new Set<string>());
  const [recommendedLoading, setRecommendedLoading] = useState(
    new Set<string>(),
  );

  const handleRecommended = async (record: PropertyVo) => {
    const key = String(record.id);
    if (pendingRecommended.current.has(key)) return;
    pendingRecommended.current.add(key);
    setRecommendedLoading(new Set(pendingRecommended.current));
    try {
      await updatePropertyRecommended(record.id, !record.recommended);
      message.success(record.recommended ? '已取消推荐' : '已设为首页推荐');
      actionRef.current?.reload();
    } catch {
      message.error('推荐设置失败，请重试');
    } finally {
      pendingRecommended.current.delete(key);
      setRecommendedLoading(new Set(pendingRecommended.current));
    }
  };

  const handleStatus = async (record: PropertyVo, status: number) => {
    await updatePropertyStatus(record.id, status);
    message.success(
      status === 2 ? '已上架' : status === 3 ? '已下架' : '已转为草稿',
    );
    actionRef.current?.reload();
  };

  const handleDelete = async (record: PropertyVo) => {
    await deleteProperty(record.id);
    message.success('已删除');
    actionRef.current?.reload();
  };

  const columns: ProColumns<PropertyVo>[] = [
    {
      title: '接待运营',
      valueType: 'option',
      width: 110,
      render: (_, row) => (
        <Button type="link" onClick={() => setReceptionId(String(row.id))}>
          管家与接待
        </Button>
      ),
    },
    {
      title: 'ID',
      dataIndex: 'id',
      width: 104,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '标题',
      dataIndex: 'title',
      width: 200,
      ellipsis: true,
      hideInSearch: true,
    },
    {
      title: '推荐',
      dataIndex: 'recommended',
      width: 90,
      hideInSearch: true,
      render: (_, record) =>
        record.recommended ? <Tag color="gold">推荐</Tag> : '—',
    },
    {
      title: '房东',
      dataIndex: 'ownerNickname',
      width: 120,
      ellipsis: true,
      hideInSearch: true,
      render: (_, record) =>
        record.ownerIsManager ? (
          <Space size={4}>
            <span>{record.ownerNickname}</span>
            <Tag color="blue">管家</Tag>
          </Space>
        ) : (
          record.ownerNickname || (record.userId == null ? '后台管理' : '—')
        ),
    },
    {
      title: '类型',
      dataIndex: 'propertyType',
      width: 90,
      hideInSearch: true,
      render: (_, record) =>
        TYPE_LABEL[record.propertyType] || record.propertyType,
    },
    {
      title: '价格',
      dataIndex: 'price',
      width: 120,
      hideInSearch: true,
      render: (_, record) => formatPropertyPrice(record),
    },
    {
      title: '城市',
      dataIndex: 'city',
      width: 110,
      ellipsis: true,
    },
    {
      title: '租售',
      dataIndex: 'priceType',
      width: 80,
      valueType: 'select',
      valueEnum: { rent: '出租', sale: '出售' },
      render: (_, record) => (record.priceType === 'rent' ? '出租' : '出售'),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      valueType: 'select',
      valueEnum: {
        1: { text: '草稿' },
        2: { text: '已上架' },
        3: { text: '已下架' },
      },
      render: (_, record) => {
        const meta = STATUS_META[record.status] || {
          text: '未知',
          color: 'default',
        };
        return <Tag color={meta.color}>{meta.text}</Tag>;
      },
    },
    { title: '浏览', dataIndex: 'viewCount', width: 70, hideInSearch: true },
    {
      title: '发布时间',
      dataIndex: 'createTime',
      width: 170,
      hideInSearch: true,
    },
    {
      title: '操作',
      valueType: 'option',
      fixed: 'right',
      className: 'table-action-column',
      width: actionColumnWidth.text,
      render: (_, record) => (
        <TableActions>
          <Button type="link" onClick={() => details.open(record)}>
            详情
          </Button>
          <AccessControl permission="system:property:update">
            <Button type="link" onClick={() => editor.open(record)}>
              编辑
            </Button>
          </AccessControl>
          <AccessControl permission="system:property:status">
            <Button
              type="link"
              size="small"
              loading={recommendedLoading.has(String(record.id))}
              onClick={() => void handleRecommended(record)}
            >
              {record.recommended ? '取消推荐' : '设为推荐'}
            </Button>
          </AccessControl>
          {record.status !== 2 ? (
            <AccessControl permission="system:property:status">
              <Button
                type="link"
                size="small"
                icon={<UpOutlined />}
                onClick={() => void handleStatus(record, 2)}
              >
                上架
              </Button>
            </AccessControl>
          ) : (
            <AccessControl permission="system:property:status">
              <Button
                type="link"
                size="small"
                icon={<DownOutlined />}
                onClick={() => void handleStatus(record, 3)}
              >
                下架
              </Button>
            </AccessControl>
          )}
          <AccessControl permission="system:property:manager:set">
            <Button
              type="link"
              size="small"
              icon={<CrownOutlined />}
              disabled={record.userId == null}
              onClick={() => void handleToggleManager(record)}
            >
              {record.ownerIsManager ? '取消管家' : '设为管家'}
            </Button>
          </AccessControl>
          <AccessControl permission="system:property:delete">
            <Popconfirm
              title="确定删除该房源?"
              onConfirm={() => void handleDelete(record)}
            >
              <Button type="link" size="small" danger icon={<DeleteOutlined />}>
                删除
              </Button>
            </Popconfirm>
          </AccessControl>
        </TableActions>
      ),
    },
  ];

  const handleToggleManager = async (record: PropertyVo) => {
    if (record.userId == null) return;
    await setManager(record.userId, !record.ownerIsManager);
    message.success(record.ownerIsManager ? '已取消管家' : '已设为认证管家');
    actionRef.current?.reload();
  };

  return (
    <PageContainer>
      <ProTable<PropertyVo>
        headerTitle="房源管理"
        actionRef={actionRef}
        rowKey="id"
        columns={columns}
        scroll={{ x: getTableScrollX(columns) }}
        request={async (params) => {
          const { current, pageSize, ...rest } = params;
          const response = await queryPropertyPage({
            page: (current as number) || 1,
            size: (pageSize as number) || 10,
            status: rest.status ? Number(rest.status) : undefined,
            city: rest.city || undefined,
            priceType: rest.priceType || undefined,
          });
          return {
            data: response.data?.list || [],
            success: true,
            total: response.data?.total || 0,
          };
        }}
        toolBarRender={() => [
          <AccessControl key="home" permission="system:property:list">
            <Button onClick={() => operations.open(undefined)}>首页运营</Button>
          </AccessControl>,
          <AccessControl key="create" permission="system:property:create">
            <Button type="primary" onClick={() => editor.open(undefined)}>
              新增房源
            </Button>
          </AccessControl>,
        ]}
      />

      {receptionId && (
        <ReceptionModal
          id={receptionId}
          onClose={() => setReceptionId(undefined)}
        />
      )}
      <DialogHost dialog={operations}>
        {({ visible }) => (
          <Suspense fallback={null}>
            <HomeOperations open={visible} onClose={operations.close} />
          </Suspense>
        )}
      </DialogHost>
      <DialogHost dialog={details}>
        {({ visible, data }) => (
          <Suspense fallback={null}>
            <PropertyDetails
              record={data}
              open={visible}
              onClose={details.close}
            />
          </Suspense>
        )}
      </DialogHost>
      <DialogHost dialog={editor}>
        {({ visible, data }) => (
          <Suspense fallback={null}>
            <PropertyForm
              open={visible}
              record={data}
              onClose={editor.close}
              onSaved={() => actionRef.current?.reload()}
            />
          </Suspense>
        )}
      </DialogHost>
    </PageContainer>
  );
};

export default PropertyPage;
