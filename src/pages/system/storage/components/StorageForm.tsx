import {
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  message,
  Row,
  Select,
  Switch,
} from 'antd';
import { useState } from 'react';
import { createStorage, updateStorage } from '@/services/web/storage';
import type { StorageDto, StorageVo } from '@/services/web/storage/typings';

interface StorageFormProps {
  visible: boolean;
  record: StorageVo | null;
  onCancel: () => void;
  onSuccess: () => void;
}

const required = { required: true, whitespace: true, message: '请填写此项' };
const httpUrl = {
  pattern: /^https?:\/\/[^\s/?#]+(?:\/[^\s?#]*)?$/i,
  message: '请输入带 http:// 或 https:// 的完整地址，不含查询参数和锚点',
};

export default function StorageForm({
  visible,
  record,
  onCancel,
  onSuccess,
}: StorageFormProps) {
  const [form] = Form.useForm<StorageDto>();
  const [saving, setSaving] = useState(false);
  const type = Form.useWatch('type', form) ?? record?.type ?? 2;
  const recycle =
    Form.useWatch('recycleBinEnabled', form) ?? record?.recycleBinEnabled;
  const oss = type === 2;
  const accessKey = Form.useWatch('accessKey', form);
  const secretRequired =
    !record || (accessKey !== undefined && accessKey !== record.accessKey);

  const handleSubmit = async (values: StorageDto) => {
    if (saving) return;
    setSaving(true);
    try {
      if (record) {
        // 修改状态走单独的权限和接口，回收站设置创建后不可变。
        await updateStorage(record.id, {
          ...values,
          status: record.status,
          recycleBinEnabled: record.recycleBinEnabled,
          recycleBinPath: record.recycleBinPath,
        });
      } else {
        await createStorage({ ...values, status: 1 });
      }
      message.success(
        record ? '编辑成功' : '新增成功，请在列表中按需设为默认存储',
      );
      onSuccess();
    } catch {
      message.error('保存失败，请检查存储配置及密钥');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={record ? '编辑存储' : '新增存储'}
      open={visible}
      onCancel={onCancel}
      onOk={() => form.submit()}
      okText="保存配置"
      confirmLoading={saving}
      closable={!saving}
      maskClosable={!saving}
      keyboard={!saving}
      cancelButtonProps={{ disabled: saving }}
      destroyOnHidden
      width={640}
    >
      <Form<StorageDto>
        form={form}
        layout="vertical"
        disabled={saving}
        initialValues={{
          type: 2,
          recycleBinEnabled: false,
          sort: 0,
          ...record,
          secretKey: undefined,
        }}
        onFinish={handleSubmit}
      >
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="name" label="名称" rules={[required]}>
              <Input maxLength={100} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="code"
              label="编码"
              rules={[
                required,
                {
                  pattern: /^[a-zA-Z][a-zA-Z0-9_]{1,29}$/,
                  message: '以字母开头，限 2 至 30 个字母、数字或下划线',
                },
              ]}
            >
              <Input
                disabled={!!record}
                maxLength={30}
                placeholder="例如 aliyun_oss"
              />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="type" label="存储类型" rules={[{ required: true }]}>
          <Select
            disabled={!!record}
            options={[
              { label: '本地存储', value: 1 },
              { label: '对象存储（阿里云 OSS 等 S3 兼容服务）', value: 2 },
            ]}
          />
        </Form.Item>
        {oss && (
          <>
            <Form.Item
              name="endpoint"
              label="Endpoint"
              rules={[required, httpUrl]}
              extra="填写 S3 兼容的地域服务地址，不含 Bucket 名称。"
              preserve={false}
            >
              <Input
                placeholder="https://oss-cn-shanghai.aliyuncs.com"
                maxLength={255}
              />
            </Form.Item>
            <Row gutter={16}>
              <Col span={12}>
                <Form.Item
                  name="accessKey"
                  label="AccessKey ID"
                  rules={[required]}
                  preserve={false}
                >
                  <Input maxLength={255} autoComplete="off" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item
                  name="secretKey"
                  label="AccessKey Secret"
                  dependencies={['accessKey']}
                  rules={
                    secretRequired
                      ? [
                          {
                            ...required,
                            message: record
                              ? '更换 AccessKey ID 时请填写配套密钥'
                              : required.message,
                          },
                        ]
                      : []
                  }
                  preserve={false}
                >
                  <Input.Password
                    maxLength={255}
                    autoComplete="new-password"
                    placeholder={
                      secretRequired ? '请输入密钥' : '留空保留原密钥'
                    }
                    visibilityToggle={false}
                  />
                </Form.Item>
              </Col>
            </Row>
          </>
        )}
        <Form.Item
          key={type}
          name="bucketName"
          label={oss ? 'Bucket 名称' : '存储路径'}
          rules={[required]}
        >
          <Input
            maxLength={255}
            placeholder={
              oss ? '填写 Bucket 名称，不含域名' : '填写服务器上的存储目录'
            }
          />
        </Form.Item>
        <Form.Item
          name="domain"
          label={oss ? '访问域名（选填）' : '访问地址'}
          rules={oss ? [httpUrl] : [required, httpUrl]}
          extra={
            oss
              ? '留空时根据 Bucket 和 Endpoint 生成图片地址。小程序需使用可公开访问的 HTTPS 地址。'
              : '填写可公开访问的完整文件地址，小程序请使用 HTTPS。'
          }
        >
          <Input maxLength={255} placeholder="https://images.example.com/" />
        </Form.Item>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item
              name="recycleBinEnabled"
              label="启用回收站"
              valuePropName="checked"
            >
              <Switch disabled={!!record} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="sort" label="排序">
              <InputNumber min={0} precision={0} />
            </Form.Item>
          </Col>
        </Row>
        {recycle && (
          <Form.Item
            name="recycleBinPath"
            label="回收站路径"
            rules={[required]}
            preserve={false}
          >
            <Input
              disabled={!!record}
              maxLength={255}
              placeholder=".RECYCLE.BIN/"
            />
          </Form.Item>
        )}
        <Form.Item name="description" label="描述">
          <Input.TextArea rows={2} maxLength={200} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
