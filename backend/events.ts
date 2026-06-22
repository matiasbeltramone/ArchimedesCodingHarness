export interface EventLog {
  agent: string;
  message: string;
  type: string;
  meta?: any;
}

export let updatesQueue: EventLog[] = [];
export const pendingResolvers = new Map<string, (approved: boolean, feedback?: string) => void>();

export function clearUpdatesQueue(): EventLog[] {
  const q = updatesQueue;
  updatesQueue = [];
  return q;
}

export function emitStatus(agentName: string, message: string, stepType: string = 'info', meta?: any) {
  updatesQueue.push({ agent: agentName, message, type: stepType, meta });
  console.log(`[${agentName}] (${stepType}): ${message}`);
}
