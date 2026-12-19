// Tokens consommés par une tâche, lus dans les transcripts Claude Code et Codex.
// Appelé par `tache.mjs tokens <id> [--ecrire]` et, pour la consommation hors branche de tâche, par `tache.mjs leger`
// (trailers Tokens-hors-tache). Node built-ins only.
//
// Attribution : chaque message d'assistant porte la branche Git courante ; ceux de `task/NNN-…` sont à la tâche NNN.
// Les sous-agents (<session>/subagents/*.jsonl) sont rattachés au lot lu dans leur description (« lot 3 … »).
// Limites : Codex ne conserve que la branche initiale ; les appels faits hors branche de tâche (démarrage
// avant la création de la branche, fusion après clôture) et les derniers appels de la session en cours ne sont pas comptés.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const SECTION = 'Consommation de tokens';

// D:\Dev\Source\Github\Plop-Suivi -> D--Dev-Source-Github-Plop-Suivi (nom du dossier de transcripts de Claude Code).
export const projectSlug = root => path.resolve(root).replace(/[^A-Za-z0-9]/g, '-');

const family = model => /opus/i.test(model ?? '') ? 'Opus' : /sonnet/i.test(model ?? '') ? 'Sonnet' : /haiku/i.test(model ?? '') ? 'Haiku' : 'Autre';

function readJsonl(file) {
  const rows = [];
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    if (!line) continue;
    try { rows.push(JSON.parse(line)); } catch { /* ligne tronquée d'une session en cours */ }
  }
  return rows;
}

// One entry per API request (a request streams several assistant lines); the last one holds the final usage.
function requests(file) {
  const byRequest = new Map();
  for (const row of readJsonl(file)) {
    const usage = row.type === 'assistant' ? row.message?.usage : null;
    if (!usage || !row.requestId) continue;
    const previous = byRequest.get(row.requestId);
    if (!previous || (usage.output_tokens ?? 0) >= (previous.usage.output_tokens ?? 0)) {
      byRequest.set(row.requestId, { usage, model: row.message.model, branch: row.gitBranch, at: row.timestamp });
    }
  }
  return [...byRequest.values()];
}

const empty = () => ({ calls: 0, input: 0, created: 0, read: 0, output: 0 });
function add(bucket, usage) {
  bucket.calls++;
  bucket.input += usage.input_tokens ?? 0;
  bucket.created += usage.cache_creation_input_tokens ?? 0;
  bucket.read += usage.cache_read_input_tokens ?? 0;
  bucket.output += usage.output_tokens ?? 0;
}
export const total = bucket => bucket.input + bucket.created + bucket.read + bucket.output;

export function branchTaskId(branch) {
  const match = String(branch ?? '').match(/^task\/0*(\d+)(?:-|$)/);
  return match ? match[1].padStart(3, '0') : null;
}

// Codex compte les entrées en cache dans input_tokens : ne pas les additionner deux fois.
export function codexUsage(usage) {
  const cached = usage.cached_input_tokens ?? 0;
  return { input: Math.max(0, (usage.input_tokens ?? 0) - cached), created: 0, read: cached, output: usage.output_tokens ?? 0 };
}

// One delta per Codex token_count event of a session opened in the project; Codex only keeps the initial branch.
function codexDeltas(root, home, onDelta) {
  const roots = [path.join(home, '.codex', 'sessions'), path.join(home, '.codex', 'archived_sessions')];
  const walk = dir => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { walk(file); continue; }
      if (!entry.isFile() || !entry.name.endsWith('.jsonl')) continue;
      let rows;
      try { rows = readJsonl(file); } catch { continue; }
      const metaRow = rows.find(row => row.type === 'session_meta');
      const meta = metaRow?.payload;
      if (!meta || path.resolve(meta.cwd ?? '') !== path.resolve(root)) continue;
      let previous = null, model = 'Codex (modèle inconnu)';
      for (const row of rows) {
        if (row.type === 'turn_context' && row.payload?.model) model = row.payload.model;
        if (row.type !== 'event_msg' || row.payload?.type !== 'token_count') continue;
        const current = row.payload.info?.total_token_usage;
        if (!current) continue;
        const before = previous ?? {};
        const delta = {};
        for (const key of ['input_tokens', 'cached_input_tokens', 'output_tokens']) delta[key] = (current[key] ?? 0) - (before[key] ?? 0);
        previous = current;
        if (Object.values(delta).some(value => value < 0)) continue;
        if (!delta.input_tokens && !delta.output_tokens) continue;
        // Without a per-event timestamp, the session start stands for every event of the session.
        onDelta({ meta, model, usage: codexUsage(delta), at: row.timestamp ?? metaRow.timestamp ?? meta.timestamp, file });
      }
    }
  };
  for (const dir of roots) walk(dir);
}

function addCodex(bucket, usage) {
  bucket.calls++;
  for (const key of ['input', 'created', 'read', 'output']) bucket[key] += usage[key];
}

function collectCodex(root, id, home, result) {
  codexDeltas(root, home, ({ meta, model, usage, file }) => {
    if (branchTaskId(meta.git?.branch) !== id) return;
    addCodex(result.all, usage);
    if (meta.parent_thread_id) {
      const bucket = 'Sous-agents Codex (lot inconnu)';
      if (!result.lots.has(bucket)) result.lots.set(bucket, empty());
      addCodex(result.lots.get(bucket), usage);
    } else addCodex(result.main, usage);
    if (!result.models.has(model)) result.models.set(model, empty());
    addCodex(result.models.get(model), usage);
    result.found = true;
    result.codex = true;
    result.sessions.add(meta.id ?? file);
  });
}

// Every transcript file of the project: main sessions and their sub-agents, with the lot read in the meta description.
function claudeFiles(dir) {
  const files = [];
  for (const entry of fs.readdirSync(dir)) {
    if (!entry.endsWith('.jsonl')) continue;
    const session = entry.slice(0, -'.jsonl'.length);
    files.push({ file: path.join(dir, entry), session, lot: null });
    const subDir = path.join(dir, session, 'subagents');
    if (!fs.existsSync(subDir)) continue;
    for (const sub of fs.readdirSync(subDir).filter(name => name.endsWith('.jsonl'))) {
      let lot = 'Hors lot';
      try {
        const meta = JSON.parse(fs.readFileSync(path.join(subDir, sub.replace(/\.jsonl$/, '.meta.json')), 'utf8'));
        const match = String(meta.description ?? '').match(/lot\s*(\d+)/i);
        if (match) lot = 'Lot ' + Number(match[1]);
      } catch { /* sans méta : hors lot */ }
      files.push({ file: path.join(subDir, sub), session, lot });
    }
  }
  return files;
}

// Consumption outside task branches after `since` (date of the previous commit), recorded by `tache.mjs leger`
// in the commit trailers. Calls made before that commit, or before a merge, belong to no light commit.
export function collectOffTaskTokens(root, since, home = os.homedir()) {
  const from = Date.parse(since);
  const after = at => { const time = Date.parse(at ?? ''); return Number.isFinite(time) && (!Number.isFinite(from) || time > from); };
  const dir = path.join(home, '.claude', 'projects', projectSlug(root));
  const result = { all: empty(), sessions: new Set(), found: fs.existsSync(dir) };
  codexDeltas(root, home, ({ meta, usage, at, file }) => {
    result.found = true;
    if (branchTaskId(meta.git?.branch) !== null || !after(at)) return;
    addCodex(result.all, usage);
    result.sessions.add(meta.id ?? file);
  });
  if (!fs.existsSync(dir)) return result;
  for (const { file, session } of claudeFiles(dir)) {
    for (const request of requests(file)) {
      if (branchTaskId(request.branch) !== null || !after(request.at)) continue;
      add(result.all, request.usage);
      result.sessions.add(session);
    }
  }
  return result;
}

// Git trailers of a light commit; « non mesuré » when no transcript folder exists at all.
export function offTaskTrailers(data) {
  if (!data.found) return ['Tokens-hors-tache: non mesuré'];
  const b = data.all;
  return ['Tokens-hors-tache: ' + total(b), 'Tokens-hors-tache-detail: appels=' + b.calls + '; entree=' + b.input + '; cache-ecrit=' + b.created + '; cache-relu=' + b.read + '; sortie=' + b.output];
}

export function collectTaskTokens(root, id, home = os.homedir()) {
  const dir = path.join(home, '.claude', 'projects', projectSlug(root));
  const result = { id, all: empty(), main: empty(), lots: new Map(), models: new Map(), sessions: new Set(), found: fs.existsSync(dir) };
  collectCodex(root, id, home, result);
  if (!fs.existsSync(dir)) return result;
  const take = (file, session, lot) => {
    for (const request of requests(file)) {
      if (branchTaskId(request.branch) !== id) continue;
      add(result.all, request.usage);
      if (lot) {
        if (!result.lots.has(lot)) result.lots.set(lot, empty());
        add(result.lots.get(lot), request.usage);
      } else add(result.main, request.usage);
      const name = family(request.model);
      if (!result.models.has(name)) result.models.set(name, empty());
      add(result.models.get(name), request.usage);
      result.sessions.add(session);
    }
  };
  for (const { file, session, lot } of claudeFiles(dir)) take(file, session, lot);
  return result;
}

const millions = value => (value / 1e6).toFixed(value >= 1e7 ? 0 : 1).replace('.', ',') + ' M';
const natural = (a, b) => Number(a.replace(/\D/g, '') || 1e9) - Number(b.replace(/\D/g, '') || 1e9);

export function renderSection(data, date) {
  if (!data.found) return null;
  if (data.all.calls === 0) return null;
  const lines = [
    '## ' + SECTION,
    '',
    ...(data.codex ? ['Codex : sessions ouvertes dans le projet sur la branche de tâche, d’après les métadonnées initiales. Un changement de branche en cours de session ne peut pas être détecté ; les sessions ouvertes ailleurs sont exclues. Les sous-agents sont inclus lorsque leurs métadonnées correspondent, sans ventilation par lot. Les derniers appels peuvent manquer.', ''] : []),
    'Mesure du ' + date + ', lue dans les transcripts disponibles pour la branche `task/' + data.id + '-…` (`node tools/commun/tache.mjs tokens ' + data.id + ' --ecrire`). Pour Claude, hors appels faits en dehors de la branche de la tâche. Les tokens relus du cache dominent et coûtent environ dix fois moins que les autres : comparer deux tâches par ce total n\'a de sens qu\'à taille et modèle comparables.',
    '',
    '**Total : ' + millions(total(data.all)) + ' tokens**, ' + data.all.calls + ' relevés de consommation, ' + data.sessions.size + ' session(s) ; sortie du modèle ' + millions(data.all.output) + ', cache écrit ' + millions(data.all.created) + ', cache relu ' + millions(data.all.read) + '.',
    '',
    '| Poste | Relevés | Tokens | Part |',
    '|---|---|---|---|',
  ];
  const share = bucket => Math.round(100 * total(bucket) / total(data.all)) + ' %';
  lines.push('| Session principale (orchestration, clôture) | ' + data.main.calls + ' | ' + millions(total(data.main)) + ' | ' + share(data.main) + ' |');
  for (const lot of [...data.lots.keys()].sort(natural)) {
    const bucket = data.lots.get(lot);
    lines.push('| ' + lot + (lot.startsWith('Lot ') ? ' (sous-agents)' : '') + ' | ' + bucket.calls + ' | ' + millions(total(bucket)) + ' | ' + share(bucket) + ' |');
  }
  lines.push('', 'Par modèle : ' + [...data.models].sort((a, b) => total(b[1]) - total(a[1])).map(([name, bucket]) => name + ' ' + millions(total(bucket)) + ' (' + share(bucket) + ')').join(', ') + '.');
  return lines.join('\n') + '\n';
}

// Replaces the section when present, else inserts it before « Obstacles et reprise » (or appends it).
export function upsertSection(text, section) {
  const lines = text.split('\n');
  const heading = /^## /;
  const start = lines.findIndex(line => line.trim() === '## ' + SECTION);
  const block = section.replace(/\n$/, '').split('\n');
  if (start >= 0) {
    let end = start + 1;
    while (end < lines.length && !heading.test(lines[end])) end++;
    lines.splice(start, end - start, ...block, '');
    return lines.join('\n');
  }
  const anchor = lines.findIndex(line => /^## Obstacles et reprise\s*$/.test(line));
  if (anchor >= 0) { lines.splice(anchor, 0, ...block, ''); return lines.join('\n'); }
  return text.replace(/\n*$/, '\n\n') + block.join('\n') + '\n';
}
