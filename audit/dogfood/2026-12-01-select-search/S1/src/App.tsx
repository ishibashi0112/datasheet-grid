import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Container,
  Group,
  Modal,
  Paper,
  SegmentedControl,
  Stack,
  Switch,
  Text,
  TextInput,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import {
  SpreadsheetGrid,
  type EditorEnterMove,
  type GridColumn,
  type SpreadsheetGridHandle,
  type SpreadsheetGridProps,
} from '@ishibashi0112/spreadsheet-grid';
import {
  CUSTOMER_OPTIONS,
  PRODUCT_OPTIONS,
  STAFF_OPTIONS,
  createDeliveryRow,
  createEmptyLine,
  customerName,
  type DeliveryRow,
  type OrderLine,
  type Product,
} from './data';

const yen = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? `¥${v.toLocaleString('ja-JP')}` : '');

// テスト用に外から見えるようにしておく(開発者がデバッグで置くイメージ)
declare global {
  interface Window {
    __s1: {
      rows: () => OrderLine[];
      changes: OrderLine[][];
      deliveries: () => DeliveryRow[];
      handle: () => SpreadsheetGridHandle<OrderLine> | null;
      modalHandle: () => SpreadsheetGridHandle<DeliveryRow> | null;
      fillRowCalls: { option: string; rowKey: unknown }[];
    };
  }
}
const fillRowCalls: { option: string; rowKey: unknown }[] = [];

// MantineProvider の内側でライト / ダークをグリッドへ渡す(ドキュメントの書き方)
function Grid<T extends object>(props: SpreadsheetGridProps<T>) {
  const scheme = useComputedColorScheme('light');
  return <SpreadsheetGrid {...props} theme={scheme} />;
}

// 確かめ用: ?label=1 で得意先の列を clipboard: 'label' にする
const useLabelClipboard = new URLSearchParams(location.search).get('label') === '1';

const columns: GridColumn<OrderLine>[] = [
  {
    key: 'customer',
    title: '得意先',
    width: 220,
    editable: true,
    editor: { type: 'select', options: CUSTOMER_OPTIONS, search: true, ...(useLabelClipboard ? { clipboard: 'label' as const } : {}) },
    valueFormatter: ({ value }) => customerName(value),
    filterType: 'set',
    filterOptions: CUSTOMER_OPTIONS,
  },
  {
    key: 'productCode',
    title: '品番',
    width: 150,
    editable: true,
    editor: {
      type: 'select',
      options: PRODUCT_OPTIONS,
      search: true,
      fillRow: (option, ctx) => {
        fillRowCalls.push({ option: option.value, rowKey: ctx.rowKey });
        const product = option.data as Product;
        return { productName: product.name, unit: product.unit, unitPrice: product.price };
      },
    },
  },
  { key: 'productName', title: '品名', width: 220, editable: false },
  { key: 'unit', title: '単位', width: 60, editable: false, align: 'center' },
  { key: 'unitPrice', title: '単価', width: 90, editable: false, align: 'right', valueFormatter: ({ value }) => yen(value) },
  {
    key: 'qty',
    title: '数量',
    width: 80,
    editable: true,
    align: 'right',
    editor: { type: 'number', min: 1, integer: true },
    validationMode: 'reject',
  },
  {
    key: 'amount',
    title: '金額',
    width: 110,
    editable: false,
    align: 'right',
    getValue: (row) => (row.qty != null && row.unitPrice != null ? row.qty * row.unitPrice : null),
    valueFormatter: ({ value }) => yen(value),
    aggFunc: 'sum',
  },
  { key: 'dueDate', title: '納期', width: 130, editable: true, editor: { type: 'date' } },
  {
    key: 'staff',
    title: '担当',
    width: 130,
    editable: true,
    editor: { type: 'select', options: STAFF_OPTIONS, allowFreeText: true },
  },
  { key: 'note', title: '備考', width: 200, editable: true },
];

const deliveryColumns: GridColumn<DeliveryRow>[] = [
  {
    key: 'customer',
    title: '得意先',
    width: 220,
    editable: true,
    editor: { type: 'select', options: CUSTOMER_OPTIONS, search: true },
    valueFormatter: ({ value }) => customerName(value),
  },
  { key: 'place', title: '納品先', width: 180, editable: true },
  { key: 'memo', title: 'メモ', width: 140, editable: true },
];

export function App() {
  const [rows, setRows] = useState<OrderLine[]>(() => Array.from({ length: 20 }, createEmptyLine));
  const [changes] = useState<OrderLine[][]>(() => []);
  const [deliveries, setDeliveries] = useState<DeliveryRow[]>(() => Array.from({ length: 5 }, createDeliveryRow));
  const [modalOpen, setModalOpen] = useState(false);
  const [enterMove, setEnterMove] = useState<EditorEnterMove>('down');
  const [orderNo, setOrderNo] = useState('');
  const [subject, setSubject] = useState('');
  const gridRef = useRef<SpreadsheetGridHandle<OrderLine>>(null);
  const modalGridRef = useRef<SpreadsheetGridHandle<DeliveryRow>>(null);
  const { setColorScheme } = useMantineColorScheme();
  const scheme = useComputedColorScheme('light');

  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  const deliveriesRef = useRef(deliveries);
  deliveriesRef.current = deliveries;
  window.__s1 = {
    rows: () => rowsRef.current,
    changes,
    deliveries: () => deliveriesRef.current,
    handle: () => gridRef.current,
    modalHandle: () => modalGridRef.current,
    fillRowCalls,
  };

  const onRowsChange = useCallback(
    (next: OrderLine[]) => {
      changes.push(next);
      setRows(next);
    },
    [changes],
  );

  const total = useMemo(
    () => rows.reduce((sum, r) => sum + (r.qty != null && r.unitPrice != null ? r.qty * r.unitPrice : 0), 0),
    [rows],
  );

  return (
    <Container size="xl" py="md">
      <Stack gap="sm">
        <Group justify="space-between">
          <Title order={3}>受注入力</Title>
          <Group>
            <Switch
              label="ダーク"
              checked={scheme === 'dark'}
              onChange={(e) => setColorScheme(e.currentTarget.checked ? 'dark' : 'light')}
              data-testid="dark-switch"
            />
          </Group>
        </Group>
        <Paper withBorder p="sm">
          <Group align="end">
            <TextInput label="受注番号" value={orderNo} onChange={(e) => setOrderNo(e.currentTarget.value)} data-testid="order-no" w={160} />
            <TextInput label="件名" value={subject} onChange={(e) => setSubject(e.currentTarget.value)} data-testid="subject" w={260} />
            <Stack gap={4}>
              <Text size="sm" fw={500}>Enter で移動</Text>
              <SegmentedControl
                size="xs"
                value={enterMove}
                onChange={(v) => setEnterMove(v as EditorEnterMove)}
                data={[
                  { label: '下', value: 'down' },
                  { label: '右', value: 'right' },
                ]}
                data-testid="enter-move"
              />
            </Stack>
            <Button onClick={() => setRows((prev) => [...prev, createEmptyLine()])} data-testid="add-row">
              行を追加
            </Button>
            <Button variant="light" onClick={() => setModalOpen(true)} data-testid="open-modal">
              納品先を登録
            </Button>
            <Badge size="lg" variant="light" data-testid="total">
              合計 {yen(total)}
            </Badge>
          </Group>
        </Paper>
        <Grid<OrderLine>
          ref={gridRef}
          ariaLabel="受注明細"
          rows={rows}
          onRowsChange={onRowsChange}
          columns={columns}
          rowKeyGetter={(row) => row.id}
          totalRow
          imeDirectInput
          fillHandle
          editorEnterMove={enterMove}
          height={560}
        />
        <Text size="xs" c="dimmed" data-testid="change-count">
          onRowsChange: {changes.length} 回
        </Text>
      </Stack>
      <Modal opened={modalOpen} onClose={() => setModalOpen(false)} title="納品先の登録" size="lg">
        <Stack>
          <Text size="sm">得意先ごとの納品先を入れてください。</Text>
          <Grid<DeliveryRow>
            ref={modalGridRef}
            ariaLabel="納品先"
            rows={deliveries}
            onRowsChange={setDeliveries}
            columns={deliveryColumns}
            rowKeyGetter={(row) => row.id}
            height={260}
          />
          <Group justify="flex-end">
            <Button onClick={() => setModalOpen(false)} data-testid="modal-close">
              閉じる
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Container>
  );
}
