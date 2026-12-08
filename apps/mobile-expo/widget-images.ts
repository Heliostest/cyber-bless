import { Asset } from 'expo-asset';
import { Directory, File } from 'expo-file-system';
import { widgetPreviewAssets } from './widget-preview-assets';
import manifest from '../../assets/widgets/today/manifest.json';

export type WidgetCoverPaths = Record<string, { small: string; medium: string; large: string }>;
const pending = new Map<string, { selection: string; result: Promise<WidgetCoverPaths> }>();
/** Images must exist in the App Group before any timeline can reference them. */
export function prepareWidgetImages(group: string, ids: Iterable<string> = Object.keys(widgetPreviewAssets)): Promise<WidgetCoverPaths> {
  const requested = [...new Set([...ids, 'generic'])].sort();
  const selection = JSON.stringify([manifest.revision, requested]);
  const previous = pending.get(group);
  if (previous?.selection === selection) return previous.result;
  const result: Promise<WidgetCoverPaths> = (async () => {
    if (previous) await previous.result.catch(() => {});
    const directory = new Directory(group, 'covers');
    directory.create({ intermediates: true, idempotent: true });
    const paths: WidgetCoverPaths = {};
    const scenes = new Map(manifest.scenes.map(scene => [scene.id, scene]));
    for (const id of requested) {
      const sizes = widgetPreviewAssets[id];
      const record = scenes.get(id === 'generic' ? 'woodfish' : id);
      if (!record) throw Error(`Missing widget cover manifest entry: ${id}`);
      paths[id] = { small: '', medium: '', large: '' };
      for (const size of ['small', 'medium', 'large'] as const) {
        // Keep existing timeline URLs valid. Unchanged covers keep the same URL across releases.
        const filename = `${record[size].sha256}-${record.id}-${size}`;
        const destination = new File(directory, `${filename}.png`);
        if (!destination.exists || !destination.size) {
          const asset = await Asset.fromModule(sizes[size]).downloadAsync();
          if (!asset.localUri) throw Error('Bundled widget cover unavailable');
          const temporary = new File(directory, `${filename}.tmp`);
          try {
            if (temporary.exists) temporary.delete();
            await new File(asset.localUri).copy(temporary);
            if (!temporary.size) throw Error('Empty widget cover');
            await temporary.move(destination, { overwrite: true });
          } catch (error) {
            try { if (temporary.exists) temporary.delete(); } catch { /* Next refresh retries. */ }
            throw error;
          }
        }
        paths[id][size] = destination.uri;
      }
    }
    return paths;
  })().catch(error => {
    if (pending.get(group)?.result === result) pending.delete(group);
    throw error;
  });
  pending.set(group, { selection, result });
  return result;
}
