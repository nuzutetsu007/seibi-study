# 单元场景目录（自动注册）

放第 2–8 章每个单元的 3D 场景，一个单元一个文件，文件名 = 单元 id：

```
src/three/scenes/units/fuel-01.ts
src/three/scenes/units/drive-02.ts
src/three/scenes/units/mat-05.ts
...
```

```ts
// src/three/scenes/units/fuel-01.ts
import type { SceneDefinition } from '../../core/types';
import { ... } from '../../kit';   // 可选：共享 3D kit

const scene: SceneDefinition = {
  id: 'fuel-01',                       // 必须 === 文件名（= 单元 id）
  titleJa: '<单元 titleJa>',
  titleZh: '<单元 titleZh>',
  ...
};

export default scene;                  // 必须是 default 导出
```

- `src/three/scenes/registry.ts` 用 `import.meta.glob('./units/*.ts', { eager: true })` 自动收集，
  **不需要改任何共享文件**。
- `id` 与文件名不一致 / 重复 id / 缺 default → 开发环境 console.error 并跳过该文件（不会崩）。
- 本目录可以为空（只留这个 README.md），构建照常通过。
- 完整最小模板见 `src/three/kit/SCENE_TEMPLATE.ts`，使用指南见 `src/three/kit/KIT.md`。
