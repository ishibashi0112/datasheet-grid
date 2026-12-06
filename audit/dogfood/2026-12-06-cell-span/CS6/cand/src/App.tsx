import { MainScene } from './scenes/MainScene';
import { DragScene, GroupScene, LabelScene, PerfScene, SsrmScene, TreeScene } from './scenes/OtherScenes';

const scenes = {
  main: MainScene,
  group: GroupScene,
  label: LabelScene,
  tree: TreeScene,
  ssrm: SsrmScene,
  drag: DragScene,
  perf: PerfScene,
} as const;

export function App() {
  const name = (new URLSearchParams(location.search).get('scene') ?? 'main') as keyof typeof scenes;
  const Scene = scenes[name] ?? MainScene;
  return (
    <main>
      <nav className="scenes">
        {Object.keys(scenes).map((key) => (
          <a key={key} href={`?scene=${key}`} aria-current={key === name ? 'page' : undefined}>
            {key}
          </a>
        ))}
      </nav>
      <Scene />
    </main>
  );
}
