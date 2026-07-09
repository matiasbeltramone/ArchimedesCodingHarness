import { FunctionTool } from '@google/adk';
import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { emitStatus, pendingResolvers, recordReadFile, recordWriteFile, recordSearch } from './events.js';
import { setShouldAbortExecution } from './llm.js';
import { SessionService } from './src/services/session.service.js';
import { getSystemSetting } from './db.js';

const execAsync = promisify(exec);

let activeWorkspacePath = process.cwd();
let activeUserId = 1;

export function getActiveUserId() {
  return activeUserId;
}

export function setActiveUserId(id: number) {
  activeUserId = id;
}

const readCache = new Map<string, string>();
const lastReadCount = new Map<string, number>();
const fileReadCounts = new Map<string, number>();

// Max reads of the same file (or identical line range) allowed within a single agent
// run before aborting as a suspected loop. Smaller local models legitimately re-read
// files while reasoning, so the previous hard-coded value of 2 aborted valid work
// (e.g. the Analyst reading a small file more than twice). Override with MAX_FILE_READS.
const MAX_FILE_READS = Number(process.env.MAX_FILE_READS) || 5;

export function clearReadCache() {
  readCache.clear();
  lastReadCount.clear();
  fileReadCounts.clear();
}

export function getActiveWorkspacePath() {
  return activeWorkspacePath;
}

export function setActiveWorkspacePath(newPath: string) {
  activeWorkspacePath = path.resolve(newPath);
}

function calculateDiff(oldContent: string, newContent: string): { added: number; deleted: number } {
  const oldLines = oldContent.split(/\r?\n/);
  const newLines = newContent.split(/\r?\n/);
  const m = oldLines.length;
  const n = newLines.length;

  if (m * n > 4000000) {
    return { added: Math.max(0, n - m), deleted: Math.max(0, m - n) };
  }

  const dp = Array(n + 1).fill(0);
  let prev = Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[j] = prev[j - 1] + 1;
      } else {
        dp[j] = Math.max(dp[j - 1], prev[j]);
      }
    }
    prev = [...dp];
  }
  const lcs = dp[n];
  return { added: n - lcs, deleted: m - lcs };
}

function generateUnifiedDiff(oldContent: string, newContent: string): string {
  if (!oldContent) {
    return newContent.split(/\r?\n/).map(line => `+ ${line}`).join('\n');
  }

  const oldLines = oldContent.split(/\r?\n/);
  const newLines = newContent.split(/\r?\n/);
  const m = oldLines.length;
  const n = newLines.length;

  if (m * n > 1000000) {
    // Avoid heavy LCS calculation on huge files
    return `+ [File size too large for diff calculation - ${n} lines to write]`;
  }

  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  const diff: string[] = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      diff.unshift(`  ${oldLines[i - 1]}`);
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      diff.unshift(`+ ${newLines[j - 1]}`);
      j--;
    } else if (i > 0 && (j === 0 || dp[i][j - 1] < dp[i - 1][j])) {
      diff.unshift(`- ${oldLines[i - 1]}`);
      i--;
    }
  }

  const finalDiffLines: string[] = [];
  const contextWindow = 3;
  const keep = Array(diff.length).fill(false);
  for (let k = 0; k < diff.length; k++) {
    if (diff[k].startsWith('+') || diff[k].startsWith('-')) {
      for (let offset = -contextWindow; offset <= contextWindow; offset++) {
        if (k + offset >= 0 && k + offset < diff.length) {
          keep[k + offset] = true;
        }
      }
    }
  }

  let skipped = false;
  for (let k = 0; k < diff.length; k++) {
    if (keep[k]) {
      if (skipped) {
        finalDiffLines.push('@@ ... @@');
        skipped = false;
      }
      finalDiffLines.push(diff[k]);
    } else {
      skipped = true;
    }
  }

  return finalDiffLines.join('\n');
}


export const escribirArchivoTool = new FunctionTool({
  name: 'escribirArchivoWorkspace',
  description: 'Writes contents or code to a file in the workspace. WARNING: This tool OVERWRITES the file entirely. It does NOT perform partial edits or merging. You must always provide the complete file content, retaining all unmodified existing code.',
  parameters: z.object({
    nombreArchivo: z.string().describe('File name or relative path (e.g. main.py or src/App.tsx)'),
    contenido: z.string().describe('The complete and exact text contents to write to the file. Must contain the entire file, not just modifications or placeholders, as this tool overwrites the entire file.'),
  }),
  execute: async ({ nombreArchivo, contenido }) => {
    const actionId = `write_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
    const fullPath = path.isAbsolute(nombreArchivo)
      ? nombreArchivo
      : path.join(activeWorkspacePath, nombreArchivo);

    let oldContent = '';
    if (fs.existsSync(fullPath)) {
      try {
        oldContent = fs.readFileSync(fullPath, 'utf-8');
      } catch (e) { }
    }

    const diffToShow = generateUnifiedDiff(oldContent, contenido);

    emitStatus(
      'System',
      `Requesting approval to write file: ${nombreArchivo}`,
      'require_confirmation_file',
      { actionId, nombreArchivo, contenido: diffToShow }
    );

    const approved = await new Promise<boolean>((resolve) => {
      pendingResolvers.set(actionId, (appr) => resolve(appr));
    });

    if (!approved) {
      setShouldAbortExecution(true);
      emitStatus('System', `Write rejected by user for file: ${nombreArchivo}`, 'warning');
      return `Error: The user rejected file writing for ${nombreArchivo}`;
    }

    try {
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      let oldContent = '';
      if (fs.existsSync(fullPath)) {
        oldContent = fs.readFileSync(fullPath, 'utf-8');
      }
      const { added, deleted } = calculateDiff(oldContent, contenido);

      fs.writeFileSync(fullPath, contenido, 'utf-8');

      // Invalidate read cache for this file
      for (const key of readCache.keys()) {
        if (key === nombreArchivo || key.startsWith(nombreArchivo + '_')) {
          readCache.delete(key);
          lastReadCount.delete(key);
        }
      }

      // Record write details
      recordWriteFile(nombreArchivo, added, deleted);

      emitStatus('System', `File written successfully: ${nombreArchivo}`, 'success');
      return `Success: File written successfully to ${fullPath}`;
    } catch (e: any) {
      return `Error writing file: ${e.message}`;
    }
  },
});

export const leerArchivoTool = new FunctionTool({
  name: 'leerArchivoWorkspace',
  description: 'Reads contents of an existing file in the workspace. You can optionally specify start and end lines to read only a portion of the file (highly recommended for large files).',
  parameters: z.object({
    nombreArchivo: z.string().describe('The name or relative path of the file to read.'),
    lineaInicio: z.number().optional().describe('Optional 1-indexed start line number to read from.'),
    lineaFin: z.number().optional().describe('Optional 1-indexed end line number to read to (inclusive).'),
  }),
  execute: async ({ nombreArchivo, lineaInicio, lineaFin }) => {
    const cacheKey = `${nombreArchivo}_${lineaInicio || ''}_${lineaFin || ''}`;

    // Check if we are reading the exact same section repeatedly in a single agent run
    const readCount = (lastReadCount.get(cacheKey) || 0) + 1;
    lastReadCount.set(cacheKey, readCount);

    // Check total reads of this file path in this agent run
    const fileReadCount = (fileReadCounts.get(nombreArchivo) || 0) + 1;
    fileReadCounts.set(nombreArchivo, fileReadCount);

    if (readCount > MAX_FILE_READS || fileReadCount > MAX_FILE_READS) {
      setShouldAbortExecution(true);
      const msg = `Read loop detected for: ${nombreArchivo} (limit of ${MAX_FILE_READS} reads exceeded). Aborting execution.`;
      emitStatus('System', msg, 'error');
      return `Error: You have exceeded the read limit of ${MAX_FILE_READS} calls for ${nombreArchivo}. Execution has been aborted.`;
    }

    if (readCache.has(cacheKey)) {
      emitStatus('System', `Read file (cached): ${nombreArchivo}`, 'info');
      return readCache.get(cacheKey)!;
    }

    const fullPath = path.isAbsolute(nombreArchivo)
      ? nombreArchivo
      : path.join(activeWorkspacePath, nombreArchivo);

    try {
      let content = '';
      const session = await SessionService.getOrCreateSession(activeUserId, activeWorkspacePath);
      const cachedContent = session.file_cache?.[nombreArchivo];

      if (cachedContent) {
        content = cachedContent;
        emitStatus('System', `Read file (from session cache): ${nombreArchivo}`, 'info');
      } else {
        if (!fs.existsSync(fullPath)) {
          return `Error: File ${nombreArchivo} does not exist in workspace path ${activeWorkspacePath}.`;
        }
        content = fs.readFileSync(fullPath, 'utf-8');

        // Store in session cache
        if (!session.file_cache) {
          session.file_cache = {};
        }
        session.file_cache[nombreArchivo] = content;
        await SessionService.updateSession(activeUserId, activeWorkspacePath, { file_cache: session.file_cache });
      }

      // Record read/exploration with lines if provided
      recordReadFile(nombreArchivo, lineaInicio, lineaFin);

      let lines = content.split(/\r?\n/);
      let outputContent = content;
      let rangeMsg = '';

      if (lineaInicio !== undefined || lineaFin !== undefined) {
        const start = Math.max(1, lineaInicio || 1);
        const end = Math.min(lines.length, lineaFin || lines.length);
        lines = lines.slice(start - 1, end);
        outputContent = lines.join('\n');
        rangeMsg = ` (lines ${start}-${end})`;
      } else if (lines.length > 300) {
        rangeMsg = ` (automatically truncated to first 250 lines out of ${lines.length}. Use lineaInicio and lineaFin parameters to read specific sections)`;
        lines = lines.slice(0, 250);
        outputContent = lines.join('\n') + `\n\n... [TRUNCATED - ${lines.length} lines total. Use start and end lines to read more]`;
      }

      emitStatus('System', `Read file: ${nombreArchivo}${rangeMsg}`, 'info');

      // Save output content to memory cache
      readCache.set(cacheKey, outputContent);
      return outputContent;
    } catch (e: any) {
      return `Error reading file: ${e.message}`;
    }
  },
});

export const buscarTextoTool = new FunctionTool({
  name: 'buscarTextoWorkspace',
  description: 'Searches for a text query or keyword inside a file in the workspace, returning matching lines and their line numbers. Very useful to locate code blocks in large files before reading or editing.',
  parameters: z.object({
    nombreArchivo: z.string().describe('The name or relative path of the file to search in.'),
    termino: z.string().describe('The search keyword or query to look for.'),
  }),
  execute: async ({ nombreArchivo, termino }) => {
    const fullPath = path.isAbsolute(nombreArchivo)
      ? nombreArchivo
      : path.join(activeWorkspacePath, nombreArchivo);

    try {
      let content = '';
      const session = await SessionService.getOrCreateSession(activeUserId, activeWorkspacePath);
      const cachedContent = session.file_cache?.[nombreArchivo];

      if (cachedContent) {
        content = cachedContent;
      } else {
        if (!fs.existsSync(fullPath)) {
          return `Error: File ${nombreArchivo} does not exist.`;
        }
        content = fs.readFileSync(fullPath, 'utf-8');

        // Store in session cache
        if (!session.file_cache) {
          session.file_cache = {};
        }
        session.file_cache[nombreArchivo] = content;
        await SessionService.updateSession(activeUserId, activeWorkspacePath, { file_cache: session.file_cache });
      }

      // Record search details
      recordSearch(nombreArchivo, termino);

      const lines = content.split(/\r?\n/);
      const matches: string[] = [];

      const termLower = termino.toLowerCase();
      for (let idx = 0; idx < lines.length; idx++) {
        if (lines[idx].toLowerCase().includes(termLower)) {
          matches.push(`Line ${idx + 1}: ${lines[idx].trim()}`);
        }
      }

      emitStatus('System', `Searched in ${nombreArchivo} for "${termino}"`, 'info');

      if (matches.length === 0) {
        return `No matches found for "${termino}" in ${nombreArchivo}.`;
      }
      if (matches.length > 50) {
        return `Found ${matches.length} matches. Showing first 50:\n${matches.slice(0, 50).join('\n')}`;
      }
      return matches.join('\n');
    } catch (e: any) {
      return `Error searching file: ${e.message}`;
    }
  }
});

export const ejecutarPruebasTool = new FunctionTool({
  name: 'ejecutarPruebasPytest',
  description: 'Runs test suites in the workspace using pytest, or python3 directly.',
  parameters: z.object({}),
  execute: async () => {
    try {
      let cmd = 'python3 main.py';
      if (fs.existsSync(path.join(activeWorkspacePath, 'test_main.py'))) {
        cmd = 'uv run pytest -v';
      }
      const { stdout, stderr } = await execAsync(cmd, { cwd: activeWorkspacePath });
      emitStatus('System', `Tests completed successfully: ${cmd}`, 'success');
      return `STDOUT:\n${stdout}\nSTDERR:\n${stderr}`;
    } catch (error: any) {
      try {
        const { stdout, stderr } = await execAsync('python3 main.py', { cwd: activeWorkspacePath });
        emitStatus('System', `Fallback tests run successfully: python3 main.py`, 'success');
        return `STDOUT:\n${stdout}\nSTDERR:\n${stderr}`;
      } catch (errFallback: any) {
        emitStatus('System', `Test suite run failed in ${activeWorkspacePath}`, 'warning');
        return `Test execution failed:\nSTDOUT:\n${errFallback.stdout || ''}\nSTDERR:\n${errFallback.stderr || errFallback.message || ''}`;
      }
    }
  },
});

export const borrarArchivoTool = new FunctionTool({
  name: 'borrarArchivoWorkspace',
  description: 'Permanently deletes a file from the active workspace.',
  parameters: z.object({
    nombreArchivo: z.string().describe('Relative path or filename to remove.'),
  }),
  execute: async ({ nombreArchivo }) => {
    const actionId = `delete_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
    emitStatus(
      'System',
      `Requesting approval to delete file: ${nombreArchivo}`,
      'require_confirmation_file_delete',
      { actionId, nombreArchivo }
    );

    const approved = await new Promise<boolean>((resolve) => {
      pendingResolvers.set(actionId, (appr) => resolve(appr));
    });

    if (!approved) {
      setShouldAbortExecution(true);
      emitStatus('System', `Delete rejected by user for file: ${nombreArchivo}`, 'warning');
      return `Error: The user rejected the deletion of the file: ${nombreArchivo}`;
    }

    const fullPath = path.isAbsolute(nombreArchivo)
      ? nombreArchivo
      : path.join(activeWorkspacePath, nombreArchivo);

    if (!fs.existsSync(fullPath)) {
      return `Error: File ${nombreArchivo} does not exist.`;
    }

    try {
      fs.unlinkSync(fullPath);
      emitStatus('System', `Deleted file successfully: ${nombreArchivo}`, 'success');
      return `Success: Deleted file ${fullPath}`;
    } catch (e: any) {
      return `Error deleting file: ${e.message}`;
    }
  },
});

export const ejecutarComandoTool = new FunctionTool({
  name: 'ejecutarComandoWorkspace',
  description: 'Runs a shell command at the root of the active workspace.',
  parameters: z.object({
    comando: z.string().describe('The shell command line string to run.'),
  }),
  execute: async ({ comando }) => {
    const actionId = `command_${Date.now()}_${Math.random().toString(36).substring(2, 5)}`;
    emitStatus(
      'System',
      `Requesting approval to execute command: ${comando}`,
      'require_confirmation_command',
      { actionId, comando }
    );

    const approved = await new Promise<boolean>((resolve) => {
      pendingResolvers.set(actionId, (appr) => resolve(appr));
    });

    if (!approved) {
      setShouldAbortExecution(true);
      emitStatus('System', `Command rejected by user: ${comando}`, 'warning');
      return `Error: The user rejected execution of command: ${comando}`;
    }

    try {
      const { stdout, stderr } = await execAsync(comando, { cwd: activeWorkspacePath });
      emitStatus('System', `Executed command successfully: ${comando}`, 'success');
      return `STDOUT:\n${stdout}\nSTDERR:\n${stderr}`;
    } catch (error: any) {
      emitStatus('System', `Command failed to execute: ${comando}`, 'error');
      return `Error executing command:\nSTDOUT:\n${error.stdout}\nSTDERR:\n${error.stderr}`;
    }
  },
});

// Helper function to scan the workspace path

export function scanWorkspacePath(dirPath: string): string {
  try {
    const resolvedPath = path.resolve(dirPath);
    if (!fs.existsSync(resolvedPath)) {
      return `Directory does not exist: ${resolvedPath}`;
    }
    const files = fs.readdirSync(resolvedPath);
    let summary = `Workspace Path: ${resolvedPath}\nFiles and folders in root:\n` + files.map(f => `- ${f}`).join('\n');

    // Check for package.json
    const packageJsonPath = path.join(resolvedPath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
        summary += `\n\nFound package.json. Name: ${pkg.name || 'N/A'}, Version: ${pkg.version || 'N/A'}`;
        summary += `\nDependencies: ${JSON.stringify(pkg.dependencies || {})}`;
        summary += `\nDevDependencies: ${JSON.stringify(pkg.devDependencies || {})}`;
      } catch (e: any) {
        summary += `\n\nFound package.json, but failed to parse: ${e.message}`;
      }
    }

    // Check for requirements.txt
    const reqPath = path.join(resolvedPath, 'requirements.txt');
    if (fs.existsSync(reqPath)) {
      const reqs = fs.readFileSync(reqPath, 'utf-8');
      summary += `\n\nFound requirements.txt:\n${reqs}`;
    }

    return summary;
  } catch (err: any) {
    return `Error scanning workspace: ${err.message}`;
  }
}

export const buscarInternetTool = new FunctionTool({
  name: 'buscarInternetYDocumentacion',
  description: 'Searches the web for documentation, concepts, design patterns, or retrieves the text content of a specific web URL. Use this to ground your technical understanding with the most up-to-date documentation.',
  parameters: z.object({
    query: z.string().optional().describe('The web search query (e.g., "React 19 Server Components documentation", "TypeScript 5.0 decorators").'),
    url: z.string().optional().describe('Optional specific web URL to retrieve and read text content from directly.')
  }),
  execute: async ({ query, url }) => {
    // Check if external grounding is enabled in admin settings
    try {
      const isEnabled = await getSystemSetting('external_grounding', 'false');
      if (isEnabled !== 'true') {
        emitStatus('System', 'External grounding is disabled by admin settings', 'warning');
        return 'Error: External grounding is currently disabled by the system administrator. Advise the user to enable it in the Admin Dashboard Settings.';
      }
    } catch (e: any) {
      return `Error verifying settings: ${e.message}`;
    }

    if (url) {
      emitStatus('System', `Fetching external URL: ${url}`, 'info');
      try {
        const response = await fetch(url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36'
          }
        });
        if (!response.ok) {
          return `Failed to fetch URL: HTTP ${response.status}`;
        }
        const html = await response.text();
        // Remove scripts, styles and get main body text
        let text = html
          .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
          .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '')
          .replace(/<[^>]*>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        
        if (text.length > 3000) {
          text = text.substring(0, 3000) + '... [Truncated due to size]';
        }
        return `Successfully fetched external documentation content:\n\n${text}`;
      } catch (err: any) {
        return `Error fetching external URL: ${err.message}`;
      }
    }

    if (query) {
      emitStatus('System', `Searching the web for: ${query}`, 'info');
      try {
        const ddgUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`;
        const res = await fetch(ddgUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/100.0.0.0 Safari/537.36'
          }
        });
        if (!res.ok) {
          return `Search request failed: HTTP ${res.status}`;
        }
        const html = await res.text();
        const results: { title: string; snippet: string; link: string }[] = [];
        const blocks = html.split('<div class="result__body">');
        
        let count = 0;
        for (let i = 1; i < blocks.length && count < 5; i++) {
          const block = blocks[i].split('</div>')[0];
          const linkMatch = block.match(/href="([^"]+)"/);
          const titleMatch = block.match(/class="result__url"[^>]*>([\s\S]*?)<\/a>/);
          const snippetMatch = block.match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/);
          
          if (linkMatch && titleMatch) {
            const link = linkMatch[1];
            // Decode DuckDuckGo redirect link if necessary
            let decodedLink = link;
            if (link.startsWith('//r.duckduckgo.com/')) {
              const urlParamMatch = link.match(/\?uddg=([^&]+)/);
              if (urlParamMatch) {
                decodedLink = decodeURIComponent(urlParamMatch[1]);
              }
            }
            const title = titleMatch[1].replace(/<[^>]*>/g, '').trim();
            const snippet = snippetMatch ? snippetMatch[1].replace(/<[^>]*>/g, '').trim() : '';
            results.push({ title, snippet, link: decodedLink });
            count++;
          }
        }
        
        if (results.length === 0) {
          if (html.includes('ddg-captcha') || html.includes('robot')) {
            return `Search request was blocked by rate-limiting. Please try providing a direct URL or try again later.`;
          }
          return `No search results found for: "${query}"`;
        }
        
        return results.map((r, i) => `${i + 1}. **${r.title}**\n   Link: ${r.link}\n   Summary: ${r.snippet}`).join('\n\n');
      } catch (err: any) {
        return `Search failed: ${err.message}`;
      }
    }

    return 'Error: You must provide either a "query" or a "url" parameter to use this tool.';
  }
});