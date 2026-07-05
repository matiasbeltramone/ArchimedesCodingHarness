import { createAgentRun, logAgentEvent, updateAgentRun, getTelemetryData } from './db.js';

async function test() {
  console.log('Testing DB telemetry insertion...');
  const runId = await createAgentRun({
    workspace_path: '/Users/nicolas/Code/gemma_sdk_ag',
    agent_name: 'TestAgent',
    prompt: 'This is a test prompt'
  });
  console.log('Created run with ID:', runId);

  if (runId > 0) {
    await logAgentEvent(runId, {
      event_type: 'thought',
      message: 'Test thinking event'
    });
    console.log('Logged event.');

    await updateAgentRun(runId, {
      response: 'Test response content',
      status: 'success',
      turns_count: 1
    });
    console.log('Updated run status.');
  }

  const data = await getTelemetryData();
  console.log('Fetched telemetry data count:', data.runs.length);
  console.log('Fetched telemetry events count:', data.events.length);
  process.exit(0);
}

test().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
