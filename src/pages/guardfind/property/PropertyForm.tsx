import { PlusOutlined } from '@ant-design/icons';
import type { UploadFile, UploadProps } from 'antd';
import {
  Button,
  Col,
  DatePicker,
  Form,
  Image,
  Input,
  InputNumber,
  Modal,
  message,
  Row,
  Select,
  Tabs,
  Upload,
} from 'antd';
import dayjs from 'dayjs';
import { useRef, useState } from 'react';
import './property-form.css';
import type {
  PropertyInput,
  PropertyVo,
} from '@/services/web/guardfind/property';
import {
  saveProperty,
  uploadPropertyImage,
} from '@/services/web/guardfind/property';
import CustomerSelect from '../components/CustomerSelect';
import {
  FacilityField,
  type FloorChoice,
  floorText,
  HousingFields,
} from './HousingFields';
import LocationFields from './LocationFields';
import { getPriceUnit, RENTAL_MODE_LABELS } from './propertyPricing';

type ImageFile = UploadFile<{ url: string }>;
type PropertyFormValues = Omit<PropertyInput, 'images' | 'floorInfo'> & {
  floorInfo?: FloorChoice;
  ownerId?: string;
  imageFiles: ImageFile[];
};

export default function PropertyForm({
  open,
  record,
  onClose,
  onSaved,
}: {
  open: boolean;
  record?: PropertyVo;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form] = Form.useForm<PropertyFormValues>();
  const [section, setSection] = useState('basic');
  const editor = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState({ open: false, url: '' });
  const imageFiles: ImageFile[] = Form.useWatch('imageFiles', form) || [];
  const uploading = imageFiles.some((file) => file.status === 'uploading');
  const priceType = Form.useWatch('priceType', form);
  const rentalMode = Form.useWatch('rentalMode', form);
  const dailyRent = getPriceUnit(priceType, rentalMode) === 'day';
  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    if (!['image/jpeg', 'image/png'].includes(file.type)) {
      message.warning('请上传 JPG 或 PNG 格式的图片');
      return Upload.LIST_IGNORE;
    }
    if (imageFiles.length >= 9 || file.size > 5 * 1024 * 1024) {
      message.warning('最多9张图片，每张不超过5MB');
      return Upload.LIST_IGNORE;
    }
    return true;
  };
  const upload: UploadProps['customRequest'] = async ({
    file,
    onSuccess,
    onError,
  }) => {
    try {
      const response = await uploadPropertyImage(file as File);
      if (!response.data?.url) throw new Error('图片上传未返回地址');
      onSuccess?.(response.data);
    } catch (error) {
      onError?.(error instanceof Error ? error : new Error('图片上传失败'));
      message.error('图片上传失败，请重试');
    }
  };
  const submit = async (values: PropertyFormValues) => {
    if (uploading || saving) return;
    setSaving(true);
    try {
      const { imageFiles: files, ownerId, ...rest } = values;
      await saveProperty(record?.id, {
        ...rest,
        floorInfo: floorText(values.floorInfo),
        ownerId: record ? undefined : ownerId?.trim() || undefined,
        images: files.map((file) => file.url || file.response?.url || ''),
        availableFrom: values.availableFrom || null,
        rentalMode:
          values.priceType === 'rent' ? values.rentalMode || null : null,
        priceUnit: getPriceUnit(values.priceType, values.rentalMode),
        facilities: values.facilities || [],
      });
      message.success('房源已保存');
      onSaved();
      onClose();
    } catch {
      message.error('房源保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal
      title={record ? '编辑房源' : '新增房源'}
      open={open}
      width={880}
      centered
      className="property-editor-modal"
      afterClose={() => setSection('basic')}
      onCancel={onClose}
      footer={
        <>
          <Button onClick={onClose}>取消</Button>
          <Button
            type="primary"
            loading={saving}
            disabled={uploading}
            onClick={() => form.submit()}
          >
            保存
          </Button>
        </>
      }
      destroyOnHidden
    >
      <div ref={editor} className="property-editor">
        <Form
          form={form}
          name="property-editor"
          layout="vertical"
          onFinish={submit}
          onFinishFailed={({ errorFields }) => {
            const first = errorFields[0];
            if (!first) return;
            requestAnimationFrame(() => {
              const field =
                document.getElementById(
                  `property-editor_${first.name.join('_')}`,
                ) ?? editor.current?.querySelector('.ant-form-item-has-error');
              const panel = field?.closest<HTMLElement>('[data-form-section]');
              if (panel?.dataset.formSection)
                setSection(panel.dataset.formSection);
              requestAnimationFrame(() =>
                form.scrollToField(first.name, {
                  focus: true,
                  block: 'nearest',
                }),
              );
            });
          }}
          onValuesChange={(changed, values) => {
            if ('priceType' in changed || 'rentalMode' in changed) {
              form.setFieldsValue({
                rentalMode:
                  values.priceType === 'rent' ? values.rentalMode : null,
                priceUnit: getPriceUnit(values.priceType, values.rentalMode),
              });
            }
          }}
          clearOnDestroy
          initialValues={
            record
              ? {
                  ...record,
                  rentalMode:
                    record.priceType === 'rent' ? record.rentalMode : null,
                  priceUnit: getPriceUnit(record.priceType, record.rentalMode),
                  imageFiles: record.images.map(
                    (url, index): ImageFile => ({
                      uid: `saved-${index}`,
                      name: `房源图片 ${index + 1}`,
                      status: 'done',
                      url,
                    }),
                  ),
                }
              : {
                  propertyType: 'house',
                  priceType: 'rent',
                  priceUnit: 'month',
                  rentalMode: null,
                  status: 1,
                  facilities: [],
                  imageFiles: [],
                }
          }
        >
          <Form.Item name="priceUnit" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="city" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="district" hidden>
            <Input />
          </Form.Item>
          <Tabs
            activeKey={section}
            onChange={setSection}
            animated={false}
            items={[
              {
                key: 'basic',
                label: '基本信息',
                forceRender: true,
                children: (
                  <div
                    className="property-editor-section"
                    data-form-section="basic"
                  >
                    <Form.Item
                      name="title"
                      label="房源标题"
                      rules={[{ required: true, whitespace: true }]}
                    >
                      <Input
                        maxLength={100}
                        placeholder="请输入房源标题，如：泊之湾公寓·精装一室户"
                      />
                    </Form.Item>
                    <Row gutter={20}>
                      <Col xs={24} sm={8}>
                        <Form.Item
                          name="propertyType"
                          label="房源类型"
                          rules={[{ required: true }]}
                        >
                          <Select
                            placeholder="请选择房源类型"
                            options={Object.entries({
                              house: '住宅',
                              apartment: '公寓',
                              villa: '别墅',
                              shop: '商铺',
                            }).map(([value, label]) => ({ value, label }))}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={8}>
                        <Form.Item
                          name="priceType"
                          label="租售"
                          rules={[{ required: true }]}
                        >
                          <Select
                            placeholder="请选择出租或出售"
                            options={[
                              { value: 'rent', label: '出租' },
                              { value: 'sale', label: '出售' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      {priceType === 'rent' && (
                        <Col xs={24} sm={8}>
                          <Form.Item name="rentalMode" label="租赁方式">
                            <Select
                              placeholder="请选择租赁方式（选填）"
                              allowClear
                              options={Object.entries(RENTAL_MODE_LABELS).map(
                                ([value, label]) => ({ value, label }),
                              )}
                            />
                          </Form.Item>
                        </Col>
                      )}
                      <Col xs={24} sm={8}>
                        <Form.Item
                          name="status"
                          label="状态"
                          rules={[{ required: true }]}
                        >
                          <Select
                            placeholder="请选择房源状态"
                            options={[
                              { value: 1, label: '草稿' },
                              { value: 2, label: '已上架' },
                              { value: 3, label: '已下架' },
                            ]}
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={8}>
                        <Form.Item
                          name="price"
                          label={
                            priceType === 'rent'
                              ? dailyRent
                                ? '日租（元）'
                                : '月租（元）'
                              : '总价（元）'
                          }
                          rules={[{ required: true }]}
                        >
                          <InputNumber
                            placeholder={
                              priceType === 'rent'
                                ? dailyRent
                                  ? '请输入每日租金'
                                  : '请输入每月租金'
                                : '请输入出售总价'
                            }
                            suffix={
                              priceType === 'rent'
                                ? dailyRent
                                  ? '元/天'
                                  : '元/月'
                                : '元'
                            }
                            min={1}
                            max={9999999999.99}
                            precision={2}
                            style={{ width: '100%' }}
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                  </div>
                ),
              },
              {
                key: 'housing',
                label: '户型配套',
                forceRender: true,
                children: (
                  <div
                    className="property-editor-section"
                    data-form-section="housing"
                  >
                    <Row gutter={20}>
                      <HousingFields />
                      <Col xs={24} sm={8}>
                        <Form.Item name="areaSqm" label="面积（㎡）">
                          <InputNumber
                            placeholder="请输入房屋面积，如：45"
                            min={1}
                            max={999999.99}
                            precision={2}
                            style={{ width: '100%' }}
                          />
                        </Form.Item>
                      </Col>

                      <Col xs={24} sm={8}>
                        <Form.Item
                          name="availableFrom"
                          label="可入住日期"
                          getValueProps={(value: string | null) => ({
                            value: value ? dayjs(value) : null,
                          })}
                          normalize={(value: dayjs.Dayjs | null) =>
                            value?.format('YYYY-MM-DD') || null
                          }
                        >
                          <DatePicker
                            format="YYYY-MM-DD"
                            placeholder="选择最早可入住日期"
                            presets={[0, 10, 30, 60].map((days) => ({
                              label: days ? `${days}天后` : '随时入住',
                              value: () => dayjs().add(days, 'day'),
                            }))}
                            style={{ width: '100%' }}
                          />
                        </Form.Item>
                      </Col>
                    </Row>
                    <FacilityField />
                  </div>
                ),
              },
              {
                key: 'location',
                label: '房源位置',
                forceRender: true,
                children: (
                  <div
                    className="property-editor-section"
                    data-form-section="location"
                  >
                    <LocationFields>
                      <Row gutter={20}>
                        <Col xs={24} sm={8}>
                          <Form.Item name="community" label="小区">
                            <Input
                              maxLength={100}
                              placeholder="小区或公寓名称"
                            />
                          </Form.Item>
                        </Col>
                        <Col xs={24} sm={16}>
                          <Form.Item
                            name="address"
                            label="详细地址"
                            rules={[{ required: true, whitespace: true }]}
                          >
                            <Input
                              maxLength={200}
                              placeholder="请输入详细地址，包括街道、门牌号及房间号"
                            />
                          </Form.Item>
                        </Col>
                      </Row>
                    </LocationFields>
                  </div>
                ),
              },
              {
                key: 'display',
                label: '联系与展示',
                forceRender: true,
                children: (
                  <div
                    className="property-editor-section"
                    data-form-section="display"
                  >
                    {!record && (
                      <Form.Item
                        name="ownerId"
                        label="房东的小程序用户 ID"
                        extra="选填。留空时由后台管理，可单独配置服务管家。"
                        rules={[
                          {
                            pattern: /^[1-9]\d*$/,
                            message: '请输入有效用户 ID',
                          },
                        ]}
                      >
                        <CustomerSelect />
                      </Form.Item>
                    )}
                    <Row gutter={20}>
                      <Col xs={24} sm={12}>
                        <Form.Item name="contactName" label="联系人">
                          <Input
                            maxLength={50}
                            placeholder="请输入联系人姓名"
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} sm={12}>
                        <Form.Item name="contactPhone" label="联系电话">
                          <Input maxLength={20} placeholder="请输入联系电话" />
                        </Form.Item>
                      </Col>
                    </Row>
                    <Form.Item name="description" label="房源描述">
                      <Input.TextArea
                        rows={3}
                        maxLength={2000}
                        showCount
                        placeholder="请介绍房源亮点、周边交通、配套设施及入住要求等"
                      />
                    </Form.Item>
                    <Form.Item
                      name="imageFiles"
                      label="房源图片"
                      extra="支持 JPG、PNG，最多 9 张，每张不超过 5MB；点击缩略图可预览，首张图片用作封面。"
                      valuePropName="fileList"
                      getValueFromEvent={({
                        fileList,
                      }: {
                        fileList: ImageFile[];
                      }) =>
                        fileList.map((file) => ({
                          ...file,
                          url: file.url || file.response?.url,
                        }))
                      }
                      rules={[
                        {
                          validator: async (_, files: ImageFile[] = []) => {
                            if (
                              files.some((file) => file.status === 'uploading')
                            )
                              throw new Error('请等待图片上传完成');
                            if (files.some((file) => file.status === 'error'))
                              throw new Error('请移除上传失败的图片并重新上传');
                            if (
                              files.length > 9 ||
                              files.some(
                                (file) =>
                                  !file.url ||
                                  !/^https?:\/\/[^\s]+$/.test(file.url) ||
                                  file.url.length > 1000,
                              )
                            )
                              throw new Error('图片无效，请移除后重新上传');
                          },
                        },
                      ]}
                    >
                      <Upload<{ url: string }>
                        accept="image/jpeg,image/png"
                        listType="picture-card"
                        maxCount={9}
                        disabled={saving}
                        beforeUpload={beforeUpload}
                        customRequest={upload}
                        showUploadList={{ showRemoveIcon: !saving }}
                        onPreview={(file) => {
                          const url = file.url || file.thumbUrl;
                          if (url) setPreview({ open: true, url });
                        }}
                      >
                        {imageFiles.length < 9 && (
                          <Button
                            type="text"
                            disabled={uploading || saving}
                            style={{
                              height: 'auto',
                              display: 'block',
                              padding: 8,
                            }}
                          >
                            <PlusOutlined />
                            <div style={{ marginTop: 8 }}>上传图片</div>
                          </Button>
                        )}
                      </Upload>
                    </Form.Item>
                  </div>
                ),
              },
            ]}
          />
        </Form>
      </div>
      {preview.url && (
        <Image
          src={preview.url}
          style={{ display: 'none' }}
          preview={{
            visible: preview.open,
            onVisibleChange: (visible) =>
              setPreview((current) => ({ ...current, open: visible })),
          }}
        />
      )}
    </Modal>
  );
}
