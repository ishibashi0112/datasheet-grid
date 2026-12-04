// わざと: サーバーコンポーネントから localeTextEn を渡す(ドキュメントでは 500 になる)
import { localeTextEn } from '@ishibashi0112/spreadsheet-grid/locales/en';
import { db } from '@/lib/db';
import { TrapGrid } from './grid';

export const dynamic = 'force-dynamic';

export default function Page() {
  return <TrapGrid rows={db().december.slice(0, 20)} localeText={localeTextEn} />;
}
