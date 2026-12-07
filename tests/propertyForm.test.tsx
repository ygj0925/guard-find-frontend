import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { message } from 'antd';
import DictProvider from '@/components/Dict/DictProvider';
import PropertyForm from '@/pages/guardfind/property/PropertyForm';
import {
  saveProperty,
  uploadPropertyImage,
} from '@/services/web/guardfind/property';

type PropertyVo = import('@/services/web/guardfind/property').PropertyVo;
jest.mock('@/services/web/system', () => ({
  dict: {
    dictData: async ([code]: string[]) => ({
      data: [
        {
          dictCode: code,
          valueType: 2,
          dictItems:
            code === 'property_layout'
              ? [{ name: '两居带书房', value: '2室2厅1卫' }]
              : [],
        },
      ],
    }),
  },
}));
jest.mock('@/services/web/guardfind/propertyLocation', () => ({
  queryRegions: jest.fn(async () => ({ data: [] })),
  queryRegionSource: jest.fn(async () => ({ data: { version: '2024-12-31' } })),
}));

jest.mock('@/pages/guardfind/components/CustomerSelect', () => ({
  __esModule: true,
  default: ({
    id,
    value,
    onChange,
  }: {
    id?: string;
    value?: string;
    onChange: (value: string) => void;
  }) => (
    <select
      id={id}
      value={value || ''}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="">选择用户</option>
      <option value="123">测试房东</option>
    </select>
  ),
}));
jest.mock('@/services/web/guardfind/property', () => ({
  saveProperty: jest.fn(async () => ({ data: null })),
  uploadPropertyImage: jest.fn(),
}));

const record: PropertyVo = {
  id: '12',
  userId: '3',
  ownerNickname: '房东',
  ownerIsManager: false,
  title: '公寓房源',
  description: null,
  propertyType: 'apartment',
  layout: null,
  areaSqm: 45,
  floorInfo: null,
  orientation: null,
  decoration: null,
  price: 3000,
  priceType: 'rent',
  priceUnit: 'month',
  recommended: false,
  community: null,
  availableFrom: '2026-12-08',
  rentalMode: 'whole',
  address: '上海',
  district: null,
  city: '上海',
  facilities: [],
  contactName: null,
  contactPhone: null,
  status: 1,
  viewCount: 0,
  images: ['https://example.com/apartment.jpg'],
  createTime: '',
};

const getComputedStyle = window.getComputedStyle;
beforeAll(() => {
  jest
    .spyOn(window, 'getComputedStyle')
    .mockImplementation((element) => getComputedStyle(element));
});
afterAll(() => jest.restoreAllMocks());
beforeEach(() => jest.clearAllMocks());

function openForm(value = record) {
  return render(
    <PropertyForm
      open
      record={value}
      onClose={jest.fn()}
      onSaved={jest.fn()}
    />,
  );
}

function tab(name: string) {
  fireEvent.click(screen.getByRole('tab', { name }));
}

async function choose(label: string, option: string) {
  const input = screen.getByLabelText(label, { selector: 'input' });
  fireEvent.mouseDown(input);
  fireEvent.change(input, { target: { value: option } });
  const menu = await screen.findByText(option, {
    selector: '.ant-select-item-option-content',
  });
  fireEvent.click(menu);
  fireEvent.keyDown(input, { key: 'Escape', keyCode: 27 });
}

test('new property uses dictionary labels but submits searchable values, including grouped facilities', async () => {
  render(
    <DictProvider>
      <PropertyForm open onClose={jest.fn()} onSaved={jest.fn()} />
    </DictProvider>,
  );
  fireEvent.change(screen.getByLabelText('房源标题'), {
    target: { value: '两居室' },
  });
  fireEvent.change(screen.getByLabelText('月租（元）'), {
    target: { value: '3200' },
  });
  tab('房源位置');
  fireEvent.change(screen.getByLabelText('详细地址'), {
    target: { value: '测试路1号' },
  });
  tab('户型配套');
  await choose('户型', '两居带书房');
  await choose('朝向', '南北');
  await choose('楼层', '中楼层');
  await choose('装修', '精装');
  await choose('房源亮点与配套设施', '近地铁');
  await choose('房源亮点与配套设施', '洗衣机');
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({
        layout: '2室2厅1卫',
        orientation: '南北',
        floorInfo: '中楼层',
        decoration: '精装',
        facilities: ['近地铁', '洗衣机'],
      }),
    ),
  );
}, 30000);

test('exact floors must be complete and saved in the format used by the miniapp search', async () => {
  openForm();
  tab('户型配套');
  await choose('楼层', '指定楼层');
  await choose('总楼层', '18层');
  tab('基本信息');
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(
      screen
        .getByRole('tab', { name: '户型配套' })
        .getAttribute('aria-selected'),
    ).toBe('true'),
  );
  expect(
    await screen.findByText('请选择所在楼层和总楼层', {}, { timeout: 5000 }),
  ).toBeTruthy();
  expect(saveProperty).not.toHaveBeenCalled();
  await choose('所在楼层', '5层');
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      record.id,
      expect.objectContaining({ floorInfo: '5层/共18层' }),
    ),
  );
}, 30000);

test('editing preserves legacy options and original city without an official code', async () => {
  const original = {
    layout: '一室一厅',
    orientation: '朝南',
    floorInfo: '5/18',
    decoration: '全新装修',
    facilities: ['投影仪'],
    city: '上海',
    district: '浦东新区',
  };
  openForm({ ...record, ...original });
  tab('户型配套');
  expect(screen.getByText('一室一厅')).toBeTruthy();
  expect(screen.getByText('投影仪')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      record.id,
      expect.objectContaining(original),
    ),
  );
}, 30000);

test('editing shows the calendar date and image thumbnail, previews the image and preserves saved values', async () => {
  openForm();
  tab('户型配套');
  expect((screen.getByLabelText('可入住日期') as HTMLInputElement).value).toBe(
    '2026-12-08',
  );
  tab('联系与展示');
  expect(screen.queryByLabelText('图片链接')).toBeNull();
  expect(screen.queryByText(record.images[0])).toBeNull();
  expect(screen.getByAltText('房源图片 1').getAttribute('src')).toBe(
    record.images[0],
  );
  fireEvent.click(screen.getByTitle('Preview file'));
  await waitFor(() =>
    expect(
      document.querySelector('.ant-image-preview-img')?.getAttribute('src'),
    ).toBe(record.images[0]),
  );
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      record.id,
      expect.objectContaining({
        availableFrom: '2026-12-08',
        images: record.images,
      }),
    ),
  );
});

test('changing the calendar date sends a date string and removing all images sends an empty list', async () => {
  openForm();
  tab('户型配套');
  fireEvent.click(screen.getByLabelText('可入住日期'));
  const day = await screen.findByTitle('2026-12-15');
  fireEvent.click(day);
  tab('联系与展示');
  fireEvent.click(screen.getByTitle('Remove file'));
  await waitFor(() => expect(screen.queryByTitle('Remove file')).toBeNull());
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      record.id,
      expect.objectContaining({ availableFrom: '2026-12-15', images: [] }),
    ),
  );
});

test('new image uploads block saving until completion and save the returned URL', async () => {
  let finish!: (value: { data: { url: string } }) => void;
  jest.mocked(uploadPropertyImage).mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve as typeof finish;
      }),
  );
  const { container } = openForm();
  tab('联系与展示');
  const file = new File(['photo'], 'new.png', { type: 'image/png' });
  fireEvent.change(
    container.ownerDocument.querySelector(
      'input[type="file"]',
    ) as HTMLInputElement,
    { target: { files: [file] } },
  );
  await waitFor(() => expect(uploadPropertyImage).toHaveBeenCalledWith(file));
  expect(
    (screen.getByRole('button', { name: /^保\s*存$/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  await act(async () =>
    finish({ data: { url: 'https://example.com/new.png' } }),
  );
  await waitFor(() =>
    expect(
      (screen.getByRole('button', { name: /^保\s*存$/ }) as HTMLButtonElement)
        .disabled,
    ).toBe(false),
  );
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      record.id,
      expect.objectContaining({
        images: [...record.images, 'https://example.com/new.png'],
      }),
    ),
  );
});

test('oversized images are rejected before uploading', async () => {
  const warning = jest.spyOn(message, 'warning');
  openForm();
  const file = new File(['photo'], 'large.png', { type: 'image/png' });
  Object.defineProperty(file, 'size', { value: 6 * 1024 * 1024 });
  fireEvent.change(
    document.querySelector('input[type="file"]') as HTMLInputElement,
    {
      target: { files: [file] },
    },
  );
  await waitFor(() =>
    expect(warning).toHaveBeenCalledWith('最多9张图片，每张不超过5MB'),
  );
  expect(uploadPropertyImage).not.toHaveBeenCalled();
  warning.mockRestore();
});

function createForm() {
  render(<PropertyForm open onClose={jest.fn()} onSaved={jest.fn()} />);
  fireEvent.change(screen.getByLabelText('房源标题'), {
    target: { value: '泊之湾公寓' },
  });
  fireEvent.change(screen.getByLabelText('月租（元）'), {
    target: { value: '3000' },
  });
  tab('房源位置');
  fireEvent.change(screen.getByLabelText('详细地址'), {
    target: { value: '上海市浦东新区公寓101室' },
  });
}

test('admin can create a property without binding a miniapp owner', async () => {
  createForm();
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({
        title: '泊之湾公寓',
        ownerId: undefined,
        price: 3000,
        images: [],
      }),
    ),
  );
});

test('a searched owner is saved using the selected user ID', async () => {
  createForm();
  tab('联系与展示');
  fireEvent.change(
    screen.getByRole('combobox', { name: '房东的小程序用户 ID' }),
    { target: { value: '123' } },
  );
  fireEvent.click(screen.getByRole('button', { name: /^保\s*存$/ }));
  await waitFor(() =>
    expect(saveProperty).toHaveBeenCalledWith(
      undefined,
      expect.objectContaining({ ownerId: '123' }),
    ),
  );
});
