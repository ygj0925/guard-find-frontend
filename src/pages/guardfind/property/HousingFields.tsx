import { Col, Form, Row, Select } from 'antd';
import { useDict } from '@/components/Dict/useDict';

const highlights = [
  '近地铁',
  '拎包入住',
  '允许养宠',
  '独立卫浴',
  '带阳台',
  '家具齐全',
  '地暖',
  '有车位',
];
const defaults = {
  layout: [
    '1室0厅1卫',
    '1室1厅1卫',
    '1室2厅1卫',
    '2室0厅1卫',
    '2室1厅1卫',
    '2室1厅2卫',
    '2室2厅1卫',
    '2室2厅2卫',
    '3室1厅1卫',
    '3室1厅2卫',
    '3室2厅1卫',
    '3室2厅2卫',
    '3室2厅3卫',
    '4室1厅1卫',
    '4室2厅2卫',
    '4室2厅3卫',
    '5室2厅2卫',
    '5室2厅3卫',
    '6室2厅3卫',
  ],
  floor: ['低楼层', '中楼层', '高楼层'],
  orientation: ['东', '南', '西', '北', '南北', '东南', '西南', '东北', '西北'],
  decoration: ['毛坯', '简装', '精装', '豪装'],
  facility: [
    ...highlights,
    '空调',
    '冰箱',
    '洗衣机',
    '热水器',
    '电视',
    '微波炉',
    '燃气灶',
    '宽带',
    '电梯',
    '床',
    '衣柜',
    '沙发',
    '书桌',
    '近公交',
  ],
};
type Field = keyof typeof defaults;

// 字典标签可以改名，保存的值须符合小程序的查询口径。
function compatible(field: Field, value: string) {
  if (field === 'orientation' || field === 'floor')
    return defaults[field].includes(value);
  if (field === 'layout')
    return value.length <= 30 && /^[1-9]\d*[室房居卧]/.test(value);
  return value.length > 0 && value.length <= 20;
}

function usePropertyOptions(field: Field) {
  const { dictItems, loading } = useDict(`property_${field}`);
  const configured = dictItems
    .filter((item) => compatible(field, item.value))
    .map((item) => ({ label: item.name, value: item.value }));
  const options = configured.length
    ? configured
    : defaults[field].map((value) => ({ label: value, value }));
  return {
    options,
    loading,
    showSearch: true,
    allowClear: true,
    optionFilterProp: 'label',
  };
}

export function FacilityField() {
  const { options, ...props } = usePropertyOptions('facility');
  return (
    <Form.Item
      name="facilities"
      label="房源亮点与配套设施"
      extra="可多选，最多 20 项。小程序可按亮点筛选房源。"
      rules={[{ type: 'array', max: 20, message: '最多选择 20 项' }]}
    >
      <Select
        {...props}
        mode="multiple"
        maxCount={20}
        placeholder="搜索或选择亮点、家具及家电"
        options={[
          {
            label: '小程序筛选亮点',
            options: options.filter((item) => highlights.includes(item.value)),
          },
          {
            label: '配套设施',
            options: options.filter((item) => !highlights.includes(item.value)),
          },
        ].filter((group) => group.options.length)}
      />
    </Form.Item>
  );
}

export type FloorChoice = string | null | { current?: number; total?: number };
export function floorText(value?: FloorChoice) {
  if (!value || typeof value === 'string') return value || null;
  if (!value.current || !value.total || value.current > value.total)
    return null;
  return `${value.current}层/共${value.total}层`;
}

const floors = Array.from({ length: 999 }, (_, index) => ({
  label: `${index + 1}层`,
  value: index + 1,
}));
const exact = '指定楼层';
function FloorSelect({
  id,
  value,
  onChange,
}: {
  id?: string;
  value?: FloorChoice;
  onChange?: (v: FloorChoice) => void;
}) {
  const { options, ...props } = usePropertyOptions('floor');
  const detail = value && typeof value === 'object' ? value : null;
  return (
    <Row gutter={[8, 8]}>
      <Col span={24}>
        <Select
          {...props}
          id={id}
          placeholder="选择楼层区间或指定楼层"
          options={[...options, { label: exact, value: exact }]}
          value={detail ? exact : typeof value === 'string' ? value : undefined}
          onChange={(next) => onChange?.(next === exact ? {} : next || null)}
        />
      </Col>
      {detail && (
        <>
          <Col span={12}>
            <Select
              showSearch
              optionFilterProp="label"
              aria-label="所在楼层"
              placeholder="所在层"
              options={floors.slice(0, detail.total)}
              value={detail.current}
              onChange={(current) => onChange?.({ ...detail, current })}
            />
          </Col>
          <Col span={12}>
            <Select
              showSearch
              optionFilterProp="label"
              aria-label="总楼层"
              placeholder="共几层"
              options={floors}
              value={detail.total}
              onChange={(total) =>
                onChange?.({
                  total,
                  current:
                    detail.current && detail.current <= total
                      ? detail.current
                      : undefined,
                })
              }
            />
          </Col>
        </>
      )}
    </Row>
  );
}

export function HousingFields() {
  const layout = usePropertyOptions('layout');
  const orientation = usePropertyOptions('orientation');
  const decoration = usePropertyOptions('decoration');
  return (
    <>
      <Col xs={24} sm={8}>
        <Form.Item name="layout" label="户型">
          <Select {...layout} placeholder="搜索或选择几室几厅几卫" />
        </Form.Item>
      </Col>
      <Col xs={24} sm={8}>
        <Form.Item name="orientation" label="朝向">
          <Select {...orientation} placeholder="请选择朝向" />
        </Form.Item>
      </Col>
      <Col xs={24} sm={8}>
        <Form.Item
          name="floorInfo"
          label="楼层"
          rules={[
            {
              validator: async (_, value: FloorChoice) => {
                if (value && !floorText(value))
                  throw new Error('请选择所在楼层和总楼层');
              },
            },
          ]}
        >
          <FloorSelect />
        </Form.Item>
      </Col>
      <Col xs={24} sm={8}>
        <Form.Item name="decoration" label="装修">
          <Select {...decoration} placeholder="请选择装修情况" />
        </Form.Item>
      </Col>
    </>
  );
}
