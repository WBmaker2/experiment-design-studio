import fs from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const generated = path.join(root, 'functions', 'src', 'generated');
const serverTarget = path.join(generated, 'server');
const srcTarget = path.join(generated, 'src');
const promptTarget = path.join(root, 'functions', 'shared', 'prompts');

async function copy(source, target) {
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.copyFile(source, target);
}

async function main() {
  await fs.rm(generated, { recursive: true, force: true });
  await fs.rm(path.join(root, 'functions', 'shared'), { recursive: true, force: true });
  await fs.mkdir(serverTarget, { recursive: true });
  await fs.mkdir(srcTarget, { recursive: true });

  for (const file of ['auth.ts', 'aiKeys.ts', 'store.ts', 'ai.ts', 'prompts.ts', 'studioApi.ts']) {
    await copy(path.join(root, 'server', file), path.join(serverTarget, file));
  }

  await copy(path.join(root, 'src', 'types.ts'), path.join(srcTarget, 'types.ts'));
  await copy(path.join(root, 'src', 'data', 'studio.ts'), path.join(srcTarget, 'data', 'studio.ts'));

  const libFiles = [
    'design.ts',
    'simulation.ts',
    'analysis.ts',
    'report.ts',
    'pilot.ts',
    'utils.ts',
    'template.ts',
    'actual.ts',
  ];
  for (const file of libFiles) {
    await copy(path.join(root, 'src', 'lib', file), path.join(srcTarget, 'lib', file));
  }

  await fs.mkdir(promptTarget, { recursive: true });
  const prompts = await fs.readdir(path.join(root, 'shared', 'prompts'));
  for (const file of prompts) {
    if (!file.endsWith('.md')) continue;
    await copy(path.join(root, 'shared', 'prompts', file), path.join(promptTarget, file));
  }

  console.log(`[sync-functions] copied server + shared code into ${path.relative(root, generated)}`);
  console.log(`[sync-functions] copied prompts into ${path.relative(root, promptTarget)}`);
}

main().catch((error) => {
  console.error('[sync-functions] failed', error);
  process.exitCode = 1;
});
