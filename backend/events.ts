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

export function recordReadFile(filename: string) {
  if (!activeRunSummary) return;
  // Check if we already logged this file as explored to keep it simple
  const baseName = filename.split('/').pop() || filename;
  const isDup = activeRunSummary.activities.some(
    a => a.type === 'explore' && a.meta?.filename === filename
  );
  if (!isDup) {
    activeRunSummary.activities.push({
      type: 'explore',
      label: `Explored file: ${baseName}`,
      meta: { filename }
    });
    // Emit dynamic activity log
    emitStatus(activeRunSummary.agentName, `Explored ${baseName}`, 'agent_activity_explore', { filename });
  }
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
