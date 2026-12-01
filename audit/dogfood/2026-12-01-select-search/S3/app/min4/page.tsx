import { searchManagersAction } from './actions';
import { ActionGrid } from './grid';

export default function Page() {
  return <ActionGrid search={searchManagersAction} />;
}
