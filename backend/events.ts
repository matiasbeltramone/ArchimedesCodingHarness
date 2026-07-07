export interface EventLog {
  agent: string;
  message: string;
  type: string;
  meta?: any;
}

export interface Activity {
  type: 'thought' | 'explore' | 'edit';
  label: string;
  meta?: any;
}

export interface RunSummary {
  agentName: string;
  startTime: number;
  durationMs: number;
  thoughtTimeMs: number;
  activities: Activity[];
}

export let updatesQueue: EventLog[] = [];
export const pendingResolvers = new Map<string, (approved: boolean, feedback?: string) => void>();

/**
 * Resolves (rejects) all orphaned pendingResolvers.
 * This should be called when an agent run finishes or errors out,
 * to prevent stale approval promises from blocking future tool executions.
 */
export function resolveAllPending() {
  for (const [actionId, resolve] of pendingResolvers.entries()) {
    console.log(`[Events] Auto-rejecting orphaned pending action: ${actionId}`);
    resolve(false);
  }
  pendingResolvers.clear();
}

// State for the active agent execution
let activeRunSummary: RunSummary | null = null;

export function clearUpdatesQueue(): EventLog[] {
  const q = updatesQueue;
  updatesQueue = [];
  return q;
}

export function emitStatus(agentName: string, message: string, stepType: string = 'info', meta?: any) {
  updatesQueue.push({ agent: agentName, message, type: stepType, meta });
  console.log(`[${agentName}] (${stepType}): ${message}`);
}

export function startTrackingRun(agentName: string) {
  activeRunSummary = {
    agentName,
    startTime: Date.now(),
    durationMs: 0,
    thoughtTimeMs: 0,
    activities: []
  };
}

export function recordReadFile(filename: string, start?: number, end?: number) {
  if (!activeRunSummary) return;
  const baseName = filename.split('/').pop() || filename;
  const rangeStr = (start !== undefined && end !== undefined) ? ` #L${start}-${end}` : '';
  const isDup = activeRunSummary.activities.some(
    a => a.type === 'explore' && a.meta?.filename === filename && a.meta?.start === start && a.meta?.end === end
  );
  if (!isDup) {
    activeRunSummary.activities.push({
      type: 'explore',
      label: `Analyzed ⚛️ ${baseName}${rangeStr}`,
      meta: { filename, start, end }
    });
    // Emit dynamic activity log
    emitStatus(activeRunSummary.agentName, `Analyzed ⚛️ ${baseName}${rangeStr}`, 'agent_activity_explore', { filename, start, end });
  }
}

export function recordSearch(filename: string, query: string) {
  if (!activeRunSummary) return;
  const baseName = filename.split('/').pop() || filename;
  activeRunSummary.activities.push({
    type: 'explore',
    label: `Searched ${query}`,
    meta: { filename, query, isSearch: true }
  });
  emitStatus(activeRunSummary.agentName, `Searched ${query}`, 'agent_activity_explore', { filename, query, isSearch: true });
}

export function recordReasoning(reasoning: string) {
  if (!activeRunSummary) return;
  activeRunSummary.activities.push({
    type: 'thought',
    label: `Thought: ${reasoning}`,
    meta: { reasoning }
  });
  emitStatus(activeRunSummary.agentName, `Thought: ${reasoning}`, 'agent_activity_thought', { reasoning });
}

export function recordWriteFile(filename: string, added: number, deleted: number) {
  if (!activeRunSummary) return;
  const baseName = filename.split('/').pop() || filename;
  const ext = filename.split('.').pop()?.toUpperCase() || 'FILE';
  
  activeRunSummary.activities.push({
    type: 'edit',
    label: `Edited ${ext} ${baseName} +${added} -${deleted}`,
    meta: { filename, added, deleted, ext }
  });
  // Emit dynamic activity log
  emitStatus(activeRunSummary.agentName, `Edited ${ext} ${baseName} +${added} -${deleted}`, 'agent_activity_edit', {
    filename,
    added,
    deleted,
    ext
  });
}

export function recordThought(durationMs: number) {
  if (!activeRunSummary) return;
  const sec = (durationMs / 1000).toFixed(1);
  activeRunSummary.thoughtTimeMs = durationMs;
  activeRunSummary.activities.unshift({
    type: 'thought',
    label: `Thought for ${sec}s`,
    meta: { durationMs }
  });
  // Emit thought log
  emitStatus(activeRunSummary.agentName, `Thought for ${sec}s`, 'agent_activity_thought', { durationMs });
}

export function finishTrackingRun() {
  if (!activeRunSummary) return null;
  const durationMs = Date.now() - activeRunSummary.startTime;
  activeRunSummary.durationMs = durationMs;
  
  // If there wasn't a recorded thought time, let's estimate one based on duration minus actions, or simple 15% of duration
  if (activeRunSummary.thoughtTimeMs === 0) {
    const thoughtMs = Math.max(500, Math.floor(durationMs * 0.25));
    recordThought(thoughtMs);
  }
  
  const finalSummary = activeRunSummary;
  activeRunSummary = null;
  
  // Emit final execution block summary event
  const secTotal = (durationMs / 1000).toFixed(1);
  emitStatus(finalSummary.agentName, `Worked for ${secTotal}s`, 'agent_run_summary', finalSummary);
  return finalSummary;
}
