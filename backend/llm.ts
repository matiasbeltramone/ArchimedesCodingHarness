import { Gemini, LLMRegistry } from '@google/adk';
import { getSystemSetting } from './db.ts';

// Configure environment variables before instantiating any LLM or Agent
process.env.OPENAI_API_BASE = 'http://localhost:1234/v1';
process.env.OPENAI_API_KEY = 'lm-studio';
process.env.GOOGLE_GENAI_API_KEY = 'lm-studio';
process.env.GEMINI_API_KEY = 'lm-studio';

// Override supportedModels of Gemini so the TS SDK accepts local LM Studio model names
(Gemini as any).supportedModels = [/.*/];

export const activeAbortControllers = new Set<AbortController>();

export function getShouldAbortExecution(): boolean {
  return (globalThis as any).shouldAbortExecution === true;
}

export function setShouldAbortExecution(val: boolean) {
  (globalThis as any).shouldAbortExecution = val;
}

function cleanSchema(schema: any): any {
  if (!schema || typeof schema !== 'object') return schema;
  const clean: any = Array.isArray(schema) ? [] : {};
  for (const key of Object.keys(schema)) {
    let val = schema[key];
    if (key === 'type' && typeof val === 'string') {
      val = val.toLowerCase();
    } else if (typeof val === 'object') {
      val = cleanSchema(val);
    }
    clean[key] = val;
  }
  return clean;
}

// Local Gemini wrapper to redirect API calls to local OpenAI compatibility layer in LM Studio
export class LocalGeminiLlm extends Gemini {
  private toolCallIdMap = new Map<string, string>();

  constructor({ model }: { model: string }) {
    super({
      model: model || 'google/gemma-4-e2b',
      apiKey: 'lm-studio'
    });
  }

  override async *generateContentAsync(llmRequest: any, stream?: boolean, abortSignal?: AbortSignal): AsyncGenerator<any, void, any> {
    if (getShouldAbortExecution()) {
      throw new Error('LLM execution aborted due to loop detection or manual cancellation.');
    }
    const messages: any[] = [];

    // Add system instruction if available
    if (llmRequest.config?.systemInstruction) {
      let sysInst = llmRequest.config.systemInstruction;
      if (typeof sysInst === 'object') {
        if (sysInst.parts && sysInst.parts[0] && sysInst.parts[0].text) {
          sysInst = sysInst.parts[0].text;
        } else if (sysInst.text) {
          sysInst = sysInst.text;
        }
      }
      if (typeof sysInst === 'string') {
        messages.push({ role: 'system', content: sysInst });
      }
    }

    // Convert Gemini history format to OpenAI format
    if (llmRequest.contents) {
      for (const content of llmRequest.contents) {
        const role = content.role === 'model' ? 'assistant' : content.role;
        const textParts = content.parts
          ? content.parts.filter((p: any) => p.text).map((p: any) => p.text).join('\n')
          : '';
        const inlineParts = content.parts
          ? content.parts.filter((p: any) => p.inlineData)
          : [];
        const fcParts = content.parts
          ? content.parts.filter((p: any) => p.functionCall)
          : [];

        let msgContent: any;
        if (inlineParts.length > 0) {
          msgContent = [];
          if (textParts) {
            msgContent.push({ type: 'text', text: textParts });
          }
          for (const ip of inlineParts) {
            msgContent.push({
              type: 'image_url',
              image_url: {
                url: `data:${ip.inlineData.mimeType};base64,${ip.inlineData.data}`
              }
            });
          }
        } else {
          msgContent = textParts;
        }

        if (fcParts.length > 0) {
          const toolCalls = fcParts.map((p: any) => {
            const callId = this.toolCallIdMap.get(p.functionCall.name) || `call_${p.functionCall.name}_${Math.random().toString(36).substring(2, 9)}`;
            this.toolCallIdMap.set(p.functionCall.name, callId);
            return {
              id: callId,
              type: 'function',
              function: {
                name: p.functionCall.name,
                arguments: JSON.stringify(p.functionCall.args)
              }
            };
          });
          messages.push({
            role: 'assistant',
            content: textParts || null,
            tool_calls: toolCalls
          });
        } else if (content.parts && content.parts.some((p: any) => p.functionResponse)) {
          for (const part of content.parts) {
            if (part.functionResponse) {
              const name = part.functionResponse.name;
              const callId = this.toolCallIdMap.get(name) || `call_${name}_fallback`;
              const resVal = part.functionResponse.response;
              const contentStr = typeof resVal === 'string' ? resVal : JSON.stringify(resVal);
              messages.push({
                role: 'tool',
                tool_call_id: callId,
                name: name,
                content: contentStr
              });
            }
          }
        } else {
          messages.push({
            role: role,
            content: msgContent
          });
        }
      }
    }

    // Convert Gemini tools to OpenAI tools schema format
    const openAiTools: any[] = [];
    if (llmRequest.config?.tools) {
      for (const t of llmRequest.config.tools) {
        if (t.functionDeclarations) {
          for (const fd of t.functionDeclarations) {
            openAiTools.push({
              type: 'function',
              function: {
                name: fd.name,
                description: fd.description,
                parameters: cleanSchema(fd.parameters)
              }
            });
          }
        }
      }
    }

    const selectedModel = await getSystemSetting('llm_model', 'google/gemma-4-e2b');
    const payload: any = {
      model: selectedModel,
      messages: messages
    };

    if (openAiTools.length > 0) {
      payload.tools = openAiTools;
    }

    const controller = new AbortController();
    activeAbortControllers.add(controller);

    if (abortSignal) {
      abortSignal.addEventListener('abort', () => controller.abort());
    }

    let response: Response;
    try {
      response = await fetch('http://127.0.0.1:1234/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });
    } catch (e: any) {
      if (e.name === 'AbortError') {
        throw new Error('LLM call was aborted by the user.');
      }
      throw e;
    } finally {
      activeAbortControllers.delete(controller);
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Error in LM Studio: ${response.status} ${response.statusText} - ${errText}`);
    }

    const data: any = await response.json();
    if (!data.choices || data.choices.length === 0) {
      throw new Error(`LM Studio returned no choices: ${JSON.stringify(data)}`);
    }

    const choice = data.choices[0];
    const msg = choice.message;
    const parts: any[] = [];

    if (msg.content) {
      parts.push({ text: msg.content });
    }

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      for (const tc of msg.tool_calls) {
        let args = {};
        try {
          args = typeof tc.function.arguments === 'string' ? JSON.parse(tc.function.arguments) : tc.function.arguments;
        } catch (e) {
          args = tc.function.arguments;
        }
        this.toolCallIdMap.set(tc.function.name, tc.id);
        parts.push({
          functionCall: {
            name: tc.function.name,
            args: args
          }
        });
      }
    }

    const llmResponse = {
      content: {
        role: 'model',
        parts: parts
      },
      finishReason: choice.finish_reason
    };

    yield llmResponse;
  }
}

// Register class within ADK Registry
LLMRegistry.register(LocalGeminiLlm);
