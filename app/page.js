import { existsSync } from 'node:fs';
import { join } from 'node:path';
import Atlas from './Atlas';
import { assets } from './data';

export default function Page() {
  const availableModels = Object.keys(assets).filter(key =>
    existsSync(join(process.cwd(), 'public', 'models', assets[key].file))
  );

  return <Atlas availableModels={availableModels}/>;
}
