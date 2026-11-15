export async function ejecutar({ prompt, settings, root, buscarEjecutable, ejecutarProceso }) {
  const exe = await buscarEjecutable();
  return ejecutarProceso(exe, ['exec', '--skip-git-repo-check', '-C', root, '-s', 'workspace-write', '-m', settings.modelo || 'gpt-6.1-terra', '-c', 'model_reasoning_effort=' + (settings.esfuerzo || 'medium'), '-'], prompt);
}
