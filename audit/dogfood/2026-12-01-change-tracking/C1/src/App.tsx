import { useEffect, useRef, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Container,
  Group,
  Modal,
  Tabs,
  Text,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import type { SpreadsheetGridHandle } from '@ishibashi0112/spreadsheet-grid';
import { buildProducts, suppliers, type Product } from './data';
import * as server from './fakeServer';
import { ProductMaster } from './ProductMaster';

// サーバーから読んだ商品(この画面のキャッシュ)。タブを移っても保つ。
const initialProducts = buildProducts(3000);
server.seedServer(initialProducts);
(window as unknown as Record<string, unknown>).__server = server;

export function App() {
  const [tab, setTab] = useState<string>('products');
  const [pendingTab, setPendingTab] = useState<string | null>(null);
  const [rows, setRows] = useState<Product[]>(initialProducts);
  const [unsavedRows, setUnsavedRows] = useState(0);
  const gridRef = useRef<SpreadsheetGridHandle<Product>>(null);
  const { setColorScheme } = useMantineColorScheme();
  const computed = useComputedColorScheme('light');

  // 点検用: ハンドルと擬似サーバーをコンソールから触れるようにする
  useEffect(() => {
    (window as unknown as Record<string, unknown>).__grid = gridRef;
    (window as unknown as Record<string, unknown>).__app = { setRows, getRows: () => rowsRef.current };
  });
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  // 未保存があるときはページを閉じる前に確かめる
  useEffect(() => {
    if (unsavedRows === 0) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unsavedRows]);

  const requestTab = (next: string | null) => {
    if (!next || next === tab) return;
    if (tab === 'products' && unsavedRows > 0) {
      setPendingTab(next);
      return;
    }
    setTab(next);
  };

  const leaveWithoutSaving = () => {
    // 直した値を捨ててから離れる
    gridRef.current?.revertChanges();
    setUnsavedRows(0);
    if (pendingTab) setTab(pendingTab);
    setPendingTab(null);
  };

  return (
    <Container fluid py="md">
      <Group justify="space-between" mb="sm">
        <Title order={3}>商品マスタの一括編集</Title>
        <Group gap="xs">
          <Text size="sm" c="dimmed">
            表示
          </Text>
          <ActionIcon
            variant="default"
            aria-label="ライト / ダークの切り替え"
            data-testid="scheme-toggle"
            onClick={() => setColorScheme(computed === 'dark' ? 'light' : 'dark')}
          >
            {computed === 'dark' ? '☀' : '☾'}
          </ActionIcon>
        </Group>
      </Group>
      <Tabs value={tab} onChange={requestTab} keepMounted={new URLSearchParams(location.search).get("keep") === "1"}>
        <Tabs.List>
          <Tabs.Tab value="products" rightSection={unsavedRows > 0 ? <Badge size="xs">{unsavedRows}</Badge> : null}>
            商品
          </Tabs.Tab>
          <Tabs.Tab value="suppliers">仕入先</Tabs.Tab>
          <Tabs.Tab value="settings">設定</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="products" pt="sm">
          <ProductMaster gridRef={gridRef} rows={rows} setRows={setRows} onUnsavedRowsChange={setUnsavedRows} />
        </Tabs.Panel>
        <Tabs.Panel value="suppliers" pt="sm">
          <Text>仕入先 {suppliers.length} 社</Text>
          <ul>
            {suppliers.slice(0, 10).map((s) => (
              <li key={s.id}>
                {s.code} {s.name}({s.currency})
              </li>
            ))}
          </ul>
        </Tabs.Panel>
        <Tabs.Panel value="settings" pt="sm">
          <Text>設定はまだありません。</Text>
        </Tabs.Panel>
      </Tabs>

      <Modal opened={pendingTab !== null} onClose={() => setPendingTab(null)} title="保存せずに離れますか" centered>
        <Text size="sm" mb="md">
          未保存の変更が {unsavedRows} 行あります。離れると変更は失われます。
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setPendingTab(null)} data-testid="modal-stay">
            このページに留まる
          </Button>
          <Button
            variant="light"
            onClick={() => {
              // 直した値は画面のキャッシュに残したまま移る(戻ったら続きから)
              if (pendingTab) setTab(pendingTab);
              setPendingTab(null);
            }}
            data-testid="modal-keep"
          >
            変更を残して移動
          </Button>
          <Button color="red" onClick={leaveWithoutSaving} data-testid="modal-leave">
            保存せずに離れる
          </Button>
        </Group>
      </Modal>
    </Container>
  );
}
