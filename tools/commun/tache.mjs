// Mechanical steps of the task skills, so an agent runs one command instead of a dozen reads and edits.
// Run from the project root: node tools/commun/tache.mjs <commande> [options]
//
//   status                                       État compact pour orienter une session (lecture seule).
//   new "<titre>" [--etendue] [--a-cadrer] [--priorite Haute|Normale|Basse] [--modele Fort|Standard|Léger] [--xerj oui|non] [--dependances 3,5] [--phase "<texte>"]
//                                                Crée la fiche depuis le gabarit du projet et met l'index à jour.
//   xerj <id> oui|non [raison]                   Pose le tag XERJ de la fiche (oui : le lanceur charge XERJ pour cette tâche).
//   start <id> [--sans-branche] [--niveau Micro|Standard|Lourd] [--reouvrir]
//                                                Vérifie les préconditions, se place sur task/XXX-slug, passe En cours ;
//                                                pose Niveau (Lourd par défaut) et Démarrée le ; --reouvrir reprend
//                                                une tâche À valider ou Terminée et compte la réouverture.
//   lot <id> <numéro-ou-nom> <état>              Met à jour la cellule « État » d'un lot de la fiche.
//   next [--write]                               Calcule la Prochaine tâche ; --write l'écrit et la contrôle.
//   finish <id> [--sans-version] [--a-valider]   Passe Terminée (Clôturée le) ou À valider (Passages à valider),
//                                                met à jour index et Prochaine tâche, incrémente le correctif et
//                                                complète CHANGELOG.md, où les entrées « Non publié » rejoignent
//                                                la nouvelle version.
//   tokens <id> [--ecrire]                       Tokens consommés par la tâche (total, session principale, lots, modèles),
//                                                lus dans les transcripts Claude ; --ecrire les consigne dans la fiche.
//   verif [--complet]                            Lance la vérification rapide (ou le contrôle complet) déclarée
//                                                dans AGENTS.md ; sortie dans .verif/, une ligne affichée, une ligne
//                                                JSON ajoutée à .verif/historique.jsonl.
//   leger "<type(portée): sujet>" --niveau Micro|Standard [--fichiers a,b] [--changelog "<texte>"] [--sans-verif] [--livrable]
//                                                Commitologie légère en une commande : vérification rapide,
//                                                entrée « Non publié » de CHANGELOG.md, commit avec les trailers
//                                                Niveau et Tokens-hors-tache, livrable.
//
// Tracking markers (fiche fields, light-commit trailers, verif history) are documented in the README of
// _modele-projet, section « Marqueurs de suivi »: Plop-Suivi reads them, so their format is a contract.
//
// Exit codes: 0 conforme, 1 écart ou précondition non remplie, 2 erreur. Node built-ins only (D-9).
// Writes are limited to the task fiche, docs/tasks/INDEX.md, the Prochaine tâche file, the version file,
// CHANGELOG.md and .verif/; line endings and BOM of each file are preserved. Only leger commits, and only the
// files the agent staged or named, because only the agent knows what belongs in the commit.

import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  LAYOUTS, NO_NEXT_TASK, checkNextTask, exists, field, fixRegister, loadFiches, maskLines, nextTaskLocation,
  normalizeStatus, parseRows, readProfile, readText, writeText,
} from './check_docs.mjs';
import { branchTaskId, collectOffTaskTokens, collectTaskTokens, offTaskTrailers, renderSection, upsertSection } from './tokens-tache.mjs';

const TASK = LAYOUTS.TASK;
const INDEX = 'docs/tasks/INDEX.md';
const PRIORITIES = ['Haute', 'Normale', 'Basse'];
const MODEL_LEVELS = ['Fort', 'Standard', 'Léger'];
const XERJ_TAGS = ['oui', 'non'];
const READY = ['En cours', 'À faire'];
const REOPENABLE = ['À valider', 'Terminée'];
const LEVELS = ['Micro', 'Standard', 'Lourd'];
const LIGHT_LEVELS = ['Micro', 'Standard'];

class Failure extends Error {
  constructor(message, code = 1) { super(message); this.code = code; }
}

// --- Small helpers ---------------------------------------------------------------------------------------
const pad = (value, size = 2) => String(value).padStart(size, '0');
const today = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
// Local time to the minute: durations between start and close are read by Plop-Suivi.
const now = () => { const d = new Date(); return today() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const label = id => 'TASK-' + id;
const plain = value => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const counter = (text, name) => { const value = parseInt(field(text, name) ?? '', 10); return Number.isFinite(value) ? value : 0; };

function levelOption(value, allowed) {
  const level = allowed.find(candidate => plain(candidate) === plain(String(value)));
  if (!level) throw new Failure('niveau « ' + value + ' » : ' + allowed.join(', '), 2);
  return level;
}
const splitCells = line => line.split(/(?<!\\)\|/);
const headings = (lines, masked) => lines.flatMap((line, i) => !masked[i] && /^## /.test(line) ? [{ title: line.slice(3).trim(), i }] : []);
const scriptPath = () => path.relative(process.cwd(), fileURLToPath(import.meta.url)).split(path.sep).join('/');

export function parseId(value) {
  const match = String(value ?? '').match(/^(?:TASK-)?(\d{1,3})$/i);
  if (!match) throw new Failure('Identifiant invalide : « ' + (value ?? '') + ' » (attendu 7, 007 ou TASK-007)', 2);
  return pad(match[1], 3);
}

// Accents are stripped so branch and file names stay ASCII; 6 words keep paths short under Windows MAX_PATH.
export function slugify(title) {
  return title.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).slice(0, 6).join('-');
}

const loadTasks = root => loadFiches(root, TASK).fiches;

function findTask(root, id) {
  const task = loadTasks(root).find(candidate => candidate.id === id);
  if (!task) throw new Failure(label(id) + ' : fiche introuvable dans docs/tasks/');
  return task;
}

const dependenciesOf = task => [...new Set([...(field(task.text, 'Dépendances') ?? '').matchAll(/TASK-(\d{3})/g)].map(match => match[1]))];
const priorityOf = task => {
  const value = normalizeStatus(field(task.text, 'Priorité') ?? '');
  return PRIORITIES.includes(value) ? value : 'Normale';
};
const slugOfFile = task => path.posix.basename(task.file, '.md').replace(/^TASK-\d{3}-?/, '');

// Same line shapes as check_docs field(): « - **Statut :** X », « - Statut : X », « - **Statut** : X ».
function fieldPattern(name) {
  return new RegExp('^([-*]\\s*\\*{0,2}' + name + '(?:\\*{2})?\\s*:\\*{0,2}[ \\t]*)(.*)$', 'm');
}

function setField(text, name, value, after = 'Statut') {
  const pattern = fieldPattern(name);
  if (pattern.test(text)) return text.replace(pattern, (match, head) => head + value);
  // A missing field is added after its neighbour with the same bullet style, so the metadata block stays together.
  const anchors = [].concat(after);
  const anchor = anchors.map(fieldPattern).find(candidate => candidate.test(text));
  const found = anchor && text.match(anchor);
  if (!found) throw new Failure('champ « ' + anchors.join(' » ou « ') + ' » introuvable : impossible d’ajouter « ' + name + ' »', 2);
  const bold = /\*\*/.test(found[1]);
  const line = (bold ? '- **' + name + ' :** ' : '- ' + name + ' : ') + value;
  return text.replace(anchor, match => match + '\n' + line);
}

// New tracking fields go after the last metadata line every fiche has, in a fixed order.
const ANCHORS = {
  Niveau: ['XERJ', 'Modèle', 'Dernière mise à jour', 'Statut'],
  'Démarrée le': ['Niveau', 'Dernière mise à jour', 'Statut'],
  'Clôturée le': ['Démarrée le', 'Niveau', 'Dernière mise à jour', 'Statut'],
  Réouvertures: ['Clôturée le', 'Démarrée le', 'Dernière mise à jour', 'Statut'],
  'Passages à valider': ['Réouvertures', 'Clôturée le', 'Démarrée le', 'Dernière mise à jour', 'Statut'],
};

function updateFiche(root, task, changes) {
  const file = readText(root, task.file);
  let text = file.text;
  for (const [name, value] of Object.entries(changes)) text = setField(text, name, value, ANCHORS[name] ?? 'Statut');
  if (text !== file.text) writeText(root, task.file, file, text);
}

function regenerateIndex(root, profile) {
  if (!exists(root, INDEX)) throw new Failure(INDEX + ' : index absent', 2);
  const file = readText(root, INDEX);
  const updated = fixRegister(file.text, TASK, loadTasks(root), profile);
  if (updated !== file.text) writeText(root, INDEX, file, updated);
}

// --- Git -------------------------------------------------------------------------------------------------
function git(root, args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  return { ok: result.status === 0, out: (result.stdout ?? '').trim(), err: (result.stderr ?? '').trim() };
}

const isRepository = root => git(root, ['rev-parse', '--is-inside-work-tree']).out === 'true';

function mainBranch(root) {
  for (const name of ['main', 'master']) if (git(root, ['rev-parse', '--verify', '--quiet', 'refs/heads/' + name]).ok) return name;
  const remote = git(root, ['symbolic-ref', '--short', 'refs/remotes/origin/HEAD']);
  return remote.ok ? remote.out.replace(/^origin\//, '') : null;
}

const listLines = text => text.split('\n').map(line => line.trim()).filter(Boolean);

// --- Questions -------------------------------------------------------------------------------------------
// Resolved questions leave QUESTIONS.md, but a row may still say « Tranchée » until the next cleanup.
function openQuestions(root) {
  if (!exists(root, 'docs/QUESTIONS.md')) return [];
  const lines = readText(root, 'docs/QUESTIONS.md').text.split('\n');
  const masked = maskLines(lines);
  return lines.flatMap((line, i) => {
    if (masked[i]) return [];
    const match = line.match(/^\|\s*\[?Q-(\d{3})\b/);
    if (!match) return [];
    const cells = splitCells(line).slice(1, -1).map(cell => cell.trim());
    if (/tranch|résolu|resolu|fermée|close/i.test(cells[cells.length - 1] ?? '')) return [];
    return [{ id: 'Q-' + match[1], subject: cells[1] ?? '', blocking: cells[2] ?? '' }];
  });
}

// --- Next task -------------------------------------------------------------------------------------------
function readNextSection(root, profile) {
  const rel = nextTaskLocation(profile);
  if (!exists(root, rel)) return { rel, missing: true };
  const lines = readText(root, rel).text.split('\n');
  const masked = maskLines(lines);
  const all = headings(lines, masked);
  const at = all.findIndex(heading => heading.title === 'Prochaine tâche');
  if (at < 0) return { rel, missing: true };
  const end = all[at + 1]?.i ?? lines.length;
  const content = [];
  for (let i = all[at].i + 1; i < end; i++) {
    const line = lines[i].replace(/<!--.*?-->/g, '').trim();
    if (!masked[i] && line) content.push(line);
  }
  const id = content.length === 1 ? content[0].match(/TASK-(\d{3})/)?.[1] : undefined;
  return { rel, missing: false, content, id: content.length === 1 && content[0] === NO_NEXT_TASK ? null : id };
}

// Order of first appearance of a TASK link, outside the Prochaine tâche section itself (it would vote for itself).
function roadmapOrder(root) {
  const rel = 'docs/03-ROADMAP.md';
  if (!exists(root, rel)) throw new Failure(rel + ' : roadmap absente (profil complet)', 2);
  const lines = readText(root, rel).text.split('\n');
  const masked = maskLines(lines);
  const ids = [];
  let section = null;
  lines.forEach((line, i) => {
    if (masked[i]) return;
    if (/^## /.test(line)) section = line.slice(3).trim();
    if (section === 'Prochaine tâche') return;
    for (const match of line.matchAll(/\[[^\]]*\]\(([^)\s]*TASK-(\d{3})[^)\s]*)\)/g)) if (!ids.includes(match[2])) ids.push(match[2]);
  });
  return ids;
}

function indexOrder(root) {
  if (!exists(root, INDEX)) throw new Failure(INDEX + ' : index absent', 2);
  const lines = readText(root, INDEX).text.split('\n');
  return [...new Set(parseRows(lines, maskLines(lines), TASK.prefix).map(row => row.id))];
}

export function computeNext(root, profile, tasks = loadTasks(root)) {
  const byId = new Map(tasks.map(task => [task.id, task]));
  // Dependencies are required in both profiles because checkNextTask rejects a pointer to a blocked task.
  const ready = task => READY.includes(task.status) && dependenciesOf(task).every(id => byId.get(id)?.status === 'Terminée');
  if (profile === 'complet') {
    // A task already En cours is resumed before any À faire task, whatever its place in the roadmap,
    // as in the léger profile: the roadmap orders what to start, not what to abandon midway.
    const order = roadmapOrder(root);
    for (const status of READY) {
      for (const id of order) {
        const task = byId.get(id);
        if (task && task.status === status && ready(task)) return task;
      }
    }
    return null;
  }
  const order = indexOrder(root);
  const rank = id => { const at = order.indexOf(id); return at < 0 ? order.length + Number(id) : at; };
  const candidates = tasks.filter(ready).sort((a, b) =>
    READY.indexOf(a.status) - READY.indexOf(b.status)
    || PRIORITIES.indexOf(priorityOf(a)) - PRIORITIES.indexOf(priorityOf(b))
    || rank(a.id) - rank(b.id));
  return candidates[0] ?? null;
}

function writeNext(root, profile) {
  const tasks = loadTasks(root);
  const next = computeNext(root, profile, tasks);
  const rel = nextTaskLocation(profile);
  if (!exists(root, rel)) throw new Failure(rel + ' : fichier absent (section « Prochaine tâche » attendue)', 2);
  const line = next ? '[' + label(next.id) + '](' + path.posix.relative(path.posix.dirname(rel), next.file) + ')' : NO_NEXT_TASK;
  const file = readText(root, rel);
  const lines = file.text.split('\n');
  const masked = maskLines(lines);
  const all = headings(lines, masked);
  const at = all.findIndex(heading => heading.title === 'Prochaine tâche');
  if (at >= 0) {
    const start = all[at].i + 1;
    const end = all[at + 1]?.i ?? lines.length;
    // Comment-only lines (the template's guidance) stay; any other content is the old pointer.
    const kept = lines.slice(start, end).filter((text, i) => masked[start + i] && text.trim() !== '');
    lines.splice(start, end - start, '', ...kept, line, '');
  } else if (profile === 'leger' && all.length > 0) {
    lines.splice(all[0].i, 0, '## Prochaine tâche', '', line, '');
  } else {
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
    lines.push('', '## Prochaine tâche', '', line, '');
  }
  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n');
  if (text !== file.text) writeText(root, rel, file, text);
  return { next, rel, errors: checkNextTask(root, profile, loadTasks(root)) };
}

const describe = task => task ? label(task.id) + ' — ' + (task.title ?? '') + ' (' + task.status + ')' : NO_NEXT_TASK;

// --- Version and changelog -------------------------------------------------------------------------------
function readVersionFile(root) {
  const { text } = readText(root, 'AGENTS.md');
  const project = text.match(/^## Projet\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? '';
  const value = field(project, 'Version');
  const file = value?.match(/`([^`]+)`/)?.[1] ?? value?.split(/\s+/)[0];
  if (!file || /FICHIER-DE-VERSION/.test(file)) throw new Failure('AGENTS.md : champ « Version : `<fichier>` » absent de ## Projet (ou --sans-version)', 2);
  if (!exists(root, file)) throw new Failure('fichier de version introuvable : ' + file, 2);
  return file;
}

function nextPatch(version) {
  const match = version.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(\+[0-9A-Za-z.-]+)?$/);
  if (!match) throw new Failure('version « ' + version.trim() + ' » non SemVer x.y.z (pré-publication non gérée)', 2);
  return { plain: match[1] + '.' + match[2] + '.' + (Number(match[3]) + 1), build: match[4] ?? '' };
}

// Replaces the version line of the first TOML table that has one, so dependency versions are never touched.
function bumpToml(text, tables, file) {
  const lines = text.split('\n');
  let table = null;
  const found = new Map();
  lines.forEach((line, i) => {
    const header = line.match(/^\s*\[([^\]]+)\]\s*(?:#.*)?$/);
    if (header) { table = header[1].trim(); return; }
    const version = line.match(/^(\s*version\s*=\s*")([^"]+)(".*)$/);
    if (version && tables.includes(table) && !found.has(table)) found.set(table, { i, version });
  });
  const hit = tables.map(name => found.get(name)).find(Boolean);
  if (!hit) throw new Failure(file + ' : version introuvable dans [' + tables.join('] ou [') + ']', 2);
  const { plain } = nextPatch(hit.version[2]);
  lines[hit.i] = hit.version[1] + plain + hit.version[3];
  return { text: lines.join('\n'), old: hit.version[2], version: plain };
}

function bumpRegex(text, pattern, file) {
  const match = text.match(pattern);
  if (!match) throw new Failure(file + ' : version introuvable', 2);
  const { plain } = nextPatch(match[2]);
  return { text: text.replace(pattern, (all, head, value, tail) => head + plain + tail), old: match[2], version: plain };
}

export function bumpVersion(file, text) {
  const name = path.posix.basename(file).toLowerCase();
  if (name === 'cargo.toml') return bumpToml(text, ['package', 'workspace.package'], file);
  if (name === 'pyproject.toml') return bumpToml(text, ['project', 'tool.poetry'], file);
  if (name === 'package.json') {
    const result = bumpRegex(text, /("version"\s*:\s*")([^"]+)(")/, file);
    if (JSON.parse(text).version !== result.old) throw new Failure(file + ' : champ version racine introuvable', 2);
    return result;
  }
  if (name === 'pubspec.yaml') {
    // The +build suffix is kept as is: Flutter build numbers follow their own rule (store uploads).
    const match = text.match(/^(version:[ \t]*['"]?)(\d+\.\d+\.\d+)((?:\+[^\s'"]*)?['"]?)/m);
    if (!match) throw new Failure(file + ' : version introuvable', 2);
    const { plain } = nextPatch(match[2]);
    return { text: text.replace(match[0], match[1] + plain + match[3]), old: match[2], version: plain };
  }
  if (/^build\.gradle(\.kts)?$/.test(name)) return bumpRegex(text, /(versionName\s*=?\s*["'])([^"']+)(["'])/, file);
  if (name === 'version.properties') {
    const patch = text.match(/^(\s*versionPatch\s*=\s*)(\d+)(\s*)$/m);
    if (patch) {
      const part = key => text.match(new RegExp('^\\s*' + key + '\\s*=\\s*(\\d+)\\s*$', 'm'))?.[1];
      const [major, minor] = [part('versionMajor'), part('versionMinor')];
      if (major === undefined || minor === undefined) throw new Failure(file + ' : versionMajor ou versionMinor introuvable', 2);
      const next = Number(patch[2]) + 1;
      return { text: text.replace(patch[0], patch[1] + next + patch[3]), old: major + '.' + minor + '.' + patch[2], version: major + '.' + minor + '.' + next };
    }
    return bumpRegex(text, /^(\s*version\s*=\s*)(\S+)()/m, file);
  }
  if (/^version(\.txt)?$/.test(name)) {
    const old = text.trim();
    const { plain, build } = nextPatch(old);
    const value = (old.startsWith('v') ? 'v' : '') + plain + build;
    return { text: text.replace(old, value), old, version: plain };
  }
  throw new Failure(file + ' : format de fichier de version non géré (Cargo.toml, package.json, pubspec.yaml, build.gradle(.kts), pyproject.toml, version.properties, VERSION)', 2);
}

// The entry goes before the first released section: after the title and its introduction, and after an
// « Unreleased / Non publié » section, which holds work not yet attached to a version.
export function addChangelogEntry(text, version, date, line) {
  const lines = text.split('\n');
  const masked = maskLines(lines);
  // Projects already have their own heading style (« ## v1.2.3 », « ## [1.2.3] - date »…): the newest released
  // heading is reused as a model, so the tool never introduces a second format into an existing changelog.
  const model = lines.find((value, i) => !masked[i] && /^## /.test(value) && /\d+\.\d+\.\d+/.test(value));
  const heading = model
    ? model.replace(/\d+\.\d+\.\d+(?:[-+][\w.]+)?/, version).replace(/\d{4}-\d{2}-\d{2}/, date)
    : '## [' + version + '] - ' + date;
  const entry = [heading, '', ...[].concat(line), ''];
  const at = lines.findIndex((value, i) => !masked[i] && /^## /.test(value) && !/non publi|unreleased/i.test(value));
  if (at >= 0) lines.splice(at, 0, ...entry);
  else {
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
    lines.push('', ...entry);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

const UNRELEASED = /^## .*(non publi|unreleased)/i;

function sectionBounds(lines, masked, start) {
  const end = lines.findIndex((value, i) => i > start && !masked[i] && /^## /.test(value));
  return end < 0 ? lines.length : end;
}

// Light commits record their line here; the next finish moves the section into the released version.
export function addUnreleasedEntry(text, line) {
  const lines = text.split('\n');
  const masked = maskLines(lines);
  const at = lines.findIndex((value, i) => !masked[i] && UNRELEASED.test(value));
  if (at < 0) {
    const block = ['## Non publié', '', line, ''];
    const first = lines.findIndex((value, i) => !masked[i] && /^## /.test(value));
    if (first >= 0) lines.splice(first, 0, ...block);
    else {
      while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();
      lines.push('', ...block);
    }
  } else {
    let last = sectionBounds(lines, masked, at) - 1;
    while (last > at && lines[last].trim() === '') last--;
    lines.splice(last + 1, 0, ...(last === at ? ['', line] : [line]));
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
}

export function takeUnreleased(text) {
  const lines = text.split('\n');
  const masked = maskLines(lines);
  const at = lines.findIndex((value, i) => !masked[i] && UNRELEASED.test(value));
  if (at < 0) return { text, items: [] };
  const end = sectionBounds(lines, masked, at);
  const items = lines.slice(at + 1, end).filter(value => value.trim() !== '');
  lines.splice(at, end - at);
  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n'), items };
}

// --- Checks run quietly ----------------------------------------------------------------------------------
// A build log read back on every later call costs more than the check itself: the output goes to .verif/,
// and only a summary, or the tail of a failure, reaches the agent.
const LOG_DIR = '.verif';
const TAIL = 25;

export function checkCommand(agentsText, complet) {
  const name = complet ? 'Contrôle complet' : 'Vérification rapide';
  const line = agentsText.split('\n').find(value => new RegExp('^[-*]\\s*\\*{0,2}' + name, 'i').test(value.trim()));
  return line?.match(/`([^`]+)`/)?.[1] ?? null;
}

// One JSON line per check, kept beside the logs: duration and failures of verif are read by Plop-Suivi.
function recordCheck(root, entry) {
  const branch = isRepository(root) ? git(root, ['branch', '--show-current']).out : '';
  const line = { date: new Date().toISOString(), ...entry, branche: branch || null, tache: branchTaskId(branch) };
  fs.appendFileSync(path.join(root, LOG_DIR, 'historique.jsonl'), JSON.stringify(line) + '\n');
}

function runLogged(root, command, logName) {
  fs.mkdirSync(path.join(root, LOG_DIR), { recursive: true });
  // Self-ignoring folder, so no project .gitignore has to know about it.
  if (!exists(root, LOG_DIR + '/.gitignore')) fs.writeFileSync(path.join(root, LOG_DIR, '.gitignore'), '*\n');
  const log = LOG_DIR + '/' + logName;
  const started = Date.now();
  const result = spawnSync(command, { cwd: root, shell: true, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  const output = ((result.stdout ?? '') + (result.stderr ?? '') + (result.error ? String(result.error) : '')).replace(/\r\n/g, '\n');
  fs.writeFileSync(path.join(root, log), '$ ' + command + '\n' + output);
  return {
    ok: result.status === 0, code: result.status, log, seconds: Math.round((Date.now() - started) / 1000),
    tail: output.trimEnd().split('\n').slice(-TAIL),
  };
}

function quickCheck(root, complet = false, origin = 'verif') {
  const name = complet ? 'Contrôle complet' : 'Vérification rapide';
  const command = exists(root, 'AGENTS.md') ? checkCommand(readText(root, 'AGENTS.md').text, complet) : null;
  if (!command) return { ok: null, lines: [name + ' : non déclarée (commande entre backticks dans « ## Commandes et contrôles » d’AGENTS.md), non exécutée'] };
  const run = runLogged(root, command, complet ? 'complet.log' : 'rapide.log');
  recordCheck(root, { controle: complet ? 'complet' : 'rapide', ok: run.ok, code: run.code, secondes: run.seconds, origine: origin });
  if (run.ok) return { ok: true, lines: [name + ' réussie (' + run.seconds + ' s) ; journal ' + run.log] };
  return { ok: false, lines: [name + ' ÉCHOUÉE (code ' + run.code + ', ' + run.seconds + ' s) ; journal complet ' + run.log + ' ; fin :', ...run.tail.map(value => '  ' + value)] };
}

// --- Fiche content ---------------------------------------------------------------------------------------
// Criteria live either under a « ## Critères d'acceptation » heading (simple) or in an indented list below the
// « - **Critères d'acceptation :** » field (étendue); other checkboxes of the fiche are not criteria.
export function openCriteria(text) {
  const lines = text.split('\n');
  const masked = maskLines(lines);
  const criteria = /crit[eè]res d.acceptation/i;
  let block = lines.map((line, i) => ({ line, i }));
  const heading = lines.findIndex((line, i) => !masked[i] && /^#{2,3}\s/.test(line) && criteria.test(line));
  if (heading >= 0) {
    const end = lines.findIndex((line, i) => i > heading && !masked[i] && /^#{1,3}\s/.test(line));
    block = block.slice(heading + 1, end < 0 ? lines.length : end);
  } else {
    const start = lines.findIndex((line, i) => !masked[i] && /^[-*]\s/.test(line) && criteria.test(line));
    if (start >= 0) {
      const end = lines.findIndex((line, i) => i > start && line.trim() !== '' && !/^\s/.test(line));
      block = block.slice(start + 1, end < 0 ? lines.length : end);
    }
  }
  return block.filter(({ line, i }) => !masked[i] && /^\s*[-*]\s+\[ \]/.test(line)).map(({ line }) => line.trim());
}

function lotTable(text) {
  const lines = text.split('\n');
  const masked = maskLines(lines);
  const header = lines.findIndex((line, i) => !masked[i] && /^\|\s*Lot\s*\|/.test(line));
  if (header < 0) return null;
  let end = header + 1;
  while (end < lines.length && lines[end].startsWith('|')) end++;
  return { lines, header, end };
}

const lotKey = value => value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[*`]/g, '').trim().toLowerCase().replace(/^lot\s+/, '');

export function setLotState(text, lot, state) {
  const table = lotTable(text);
  if (!table) throw new Failure('tableau « | Lot | … | État | » absent de la fiche');
  const columns = splitCells(table.lines[table.header]).map(cell => cell.trim());
  // Found by header name: Fichiers or Modèle/effort columns may be inserted before État.
  const column = columns.indexOf('État');
  if (column < 0) throw new Failure('colonne « État » absente du tableau des lots');
  const wanted = lotKey(lot);
  const rows = [];
  for (let i = table.header + 2; i < table.end; i++) {
    const key = lotKey(splitCells(table.lines[i])[1] ?? '');
    const number = key.match(/^\d+/)?.[0];
    if (key === wanted || (/^\d+$/.test(wanted) && number !== undefined && Number(number) === Number(wanted))) rows.push(i);
  }
  if (rows.length === 0) throw new Failure('lot « ' + lot + ' » introuvable dans le tableau des lots');
  if (rows.length > 1) throw new Failure('lot « ' + lot + ' » ambigu (' + rows.length + ' lignes)');
  const cells = splitCells(table.lines[rows[0]]);
  if (cells.length <= column) throw new Failure('ligne du lot « ' + lot + ' » sans cellule État');
  cells[column] = ' ' + state.replace(/\|/g, '\\|') + ' ';
  table.lines[rows[0]] = cells.join('|');
  return table.lines.join('\n');
}

// --- Commands --------------------------------------------------------------------------------------------
function cmdStatus(root, profile) {
  const out = [];
  if (isRepository(root)) {
    const branch = git(root, ['branch', '--show-current']).out || '(HEAD détachée)';
    const dirty = listLines(git(root, ['status', '--porcelain']).out).length;
    out.push('Branche : ' + branch + ' ; ' + (dirty === 0 ? 'arbre propre' : dirty + ' fichier(s) modifié(s) non commité(s)'));
    const main = mainBranch(root);
    if (main) {
      const open = listLines(git(root, ['branch', '--no-merged', main, '--format=%(refname:short)', '--list', 'task/*', 'bug/*']).out);
      out.push('Non fusionnées dans ' + main + ' : ' + (open.length === 0 ? 'aucune' : open.slice(0, 5).join(', ') + (open.length > 5 ? ' … et ' + (open.length - 5) + ' autre(s)' : '')));
    } else out.push('Branche principale introuvable (ni main ni master)');
  } else out.push('Git : pas un dépôt');
  out.push('Profil : ' + (profile === 'complet' ? 'complet' : 'léger'));
  const tasks = loadTasks(root);
  const section = readNextSection(root, profile);
  const written = section.missing ? 'section absente de ' + section.rel
    : section.id === null ? NO_NEXT_TASK : section.id ? label(section.id) : 'illisible';
  const next = computeNext(root, profile, tasks);
  out.push('Prochaine tâche écrite : ' + written);
  const differs = section.missing || (section.id ?? null) !== (next?.id ?? null);
  out.push('Prochaine tâche calculée : ' + describe(next) + (differs ? ' — DIFFÉRENTE (node ' + scriptPath() + ' next --write)' : ''));
  const active = tasks.filter(task => TASK.sections[0].statuses.includes(task.status));
  out.push('Actives : ' + (active.length === 0 ? 'aucune' : active.length));
  for (const task of active.slice(0, 8)) out.push('  ' + describe(task));
  if (active.length > 8) out.push('  … et ' + (active.length - 8) + ' autre(s)');
  const questions = openQuestions(root);
  out.push('Questions ouvertes : ' + questions.length + (questions.length > 0 ? ' (' + questions.slice(0, 6).map(q => q.id).join(', ') + (questions.length > 6 ? ', …' : '') + ')' : ''));
  console.log(out.join('\n'));
  return 0;
}

function cmdNew(root, profile, args) {
  const title = args.positional.join(' ').trim();
  if (!title) throw new Failure('titre manquant : new "<titre>"', 2);
  const slug = slugify(title);
  if (!slug) throw new Failure('titre sans caractère utilisable pour le nom de fichier', 2);
  let priority = 'Normale';
  if (args.priorite !== undefined) {
    priority = PRIORITIES.find(value => value.toLowerCase() === String(args.priorite).toLowerCase());
    if (!priority) throw new Failure('priorité « ' + args.priorite + ' » : Haute, Normale ou Basse', 2);
  }
  let model = 'Standard';
  if (args.modele !== undefined) {
    const wanted = String(args.modele).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    model = MODEL_LEVELS.find(value => value.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') === wanted);
    if (!model) throw new Failure('modèle « ' + args.modele + ' » : Fort, Standard ou Léger', 2);
  }
  const xerj = args.xerj === undefined ? 'non' : String(args.xerj).toLowerCase();
  if (!XERJ_TAGS.includes(xerj)) throw new Failure('xerj « ' + args.xerj + ' » : oui ou non', 2);
  const dependencies = args.dependances === undefined ? 'aucune'
    : String(args.dependances).split(/[\s,;]+/).filter(Boolean).map(value => label(parseId(value))).join(', ') || 'aucune';
  const templateRel = 'docs/tasks/TASK-XXX-' + (args.etendue ? 'etendue' : 'simple') + '.md';
  if (!exists(root, templateRel)) throw new Failure('gabarit ' + templateRel + ' introuvable : le copier depuis ../_modele-projet/gabarits/' + templateRel, 2);
  if (!exists(root, INDEX)) throw new Failure(INDEX + ' : index absent', 2);

  // Never reuse an id: the index pointer may lag behind fiches created by hand.
  const indexText = readText(root, INDEX).text;
  const pointer = Number(indexText.match(/Prochain identifiant libre\s*:\s*TASK-(\d{3,})/)?.[1] ?? 1);
  const used = [...loadTasks(root).map(task => Number(task.id)), ...indexOrder(root).map(Number)];
  const id = pad(Math.max(pointer, ...used.map(value => value + 1)), 3);
  const rel = 'docs/tasks/' + label(id) + '-' + slug + '.md';
  if (exists(root, rel)) throw new Failure(rel + ' existe déjà', 2);

  const template = readText(root, templateRel);
  let text = template.text.replace(/^# TASK-XXX\s*[—–-].*$/m, () => '# ' + label(id) + ' — ' + title);
  text = setField(text, 'Statut', args['a-cadrer'] ? 'À cadrer' : 'À faire');
  text = setField(text, 'Priorité', priority);
  text = setField(text, 'Dépendances', dependencies);
  text = setField(text, 'Modèle', model, 'Dépendances');
  text = setField(text, 'XERJ', xerj, 'Modèle');
  text = setField(text, 'Dernière mise à jour', today());
  if (args.phase !== undefined) text = setField(text, 'Phase', String(args.phase));
  else if (profile === 'leger') text = text.replace(/^[-*]\s*\*{0,2}Phase\b.*\n/m, '');
  else text = setField(text, 'Phase', 'À définir');
  writeText(root, rel, template, text);
  regenerateIndex(root, profile);

  console.log('Fiche créée : ' + rel);
  if (profile === 'complet') console.log('Rappel : inscrire ' + label(id) + ' dans docs/03-ROADMAP.md' + (args.phase === undefined ? ' et renseigner sa Phase' : ''));
  return 0;
}

function cmdStart(root, profile, args) {
  const id = parseId(args.positional[0]);
  let task = findTask(root, id);
  const reopen = Boolean(args.reouvrir);
  if (reopen && !REOPENABLE.includes(task.status)) throw new Failure(label(id) + ' au statut « ' + task.status + ' » : --reouvrir attend À valider ou Terminée');
  if (!reopen && !READY.includes(task.status)) throw new Failure(label(id) + ' au statut « ' + task.status + ' » : start attend À faire ou En cours' + (REOPENABLE.includes(task.status) ? ' (--reouvrir pour la reprendre)' : ''));
  const level = args.niveau === undefined ? null : levelOption(args.niveau, LEVELS);
  const byId = new Map(loadTasks(root).map(candidate => [candidate.id, candidate]));
  const blocking = dependenciesOf(task).filter(dep => byId.get(dep)?.status !== 'Terminée');
  if (blocking.length > 0) throw new Failure(label(id) + ' : dépendance(s) non terminée(s) : ' + blocking.map(dep => label(dep) + ' (' + (byId.get(dep)?.status ?? 'fiche absente') + ')').join(', '));

  let branchNote = 'inchangée (--sans-branche)';
  if (!args['sans-branche']) {
    if (!isRepository(root)) throw new Failure('pas un dépôt Git : relancer avec --sans-branche', 2);
    const wanted = 'task/' + id + '-' + slugOfFile(task);
    const current = git(root, ['branch', '--show-current']).out;
    const prefix = 'task/' + id;
    const existing = listLines(git(root, ['branch', '--format=%(refname:short)', '--list', prefix + '*']).out)
      .filter(name => name === prefix || name.startsWith(prefix + '-'));
    if (existing.includes(current)) branchNote = current + ' (déjà active)';
    else {
      // Untracked files follow any checkout harmlessly; tracked changes would be carried to the wrong branch.
      if (git(root, ['status', '--porcelain', '--untracked-files=no']).out !== '') throw new Failure('arbre de travail non propre sur ' + (current || 'HEAD') + ' : commiter ou mettre de côté, ou relancer avec --sans-branche');
      if (existing.length > 0) {
        const result = git(root, ['checkout', existing[0]]);
        if (!result.ok) throw new Failure('git checkout ' + existing[0] + ' : ' + result.err, 2);
        branchNote = existing[0] + ' (existante, reprise)';
      } else {
        const main = mainBranch(root);
        if (!main) throw new Failure('branche principale introuvable (ni main ni master)', 2);
        const result = git(root, ['checkout', '-b', wanted, main]);
        if (!result.ok) throw new Failure('git checkout -b ' + wanted + ' ' + main + ' : ' + result.err, 2);
        branchNote = wanted + ' (créée depuis ' + main + ')';
      }
    }
    // The fiche may differ on the task branch: read it again there.
    task = findTask(root, id);
  }
  // Markers are never guessed back: an existing start date stays, an existing level stays unless --niveau says otherwise.
  const changes = { Statut: 'En cours', 'Dernière mise à jour': today() };
  if (level || field(task.text, 'Niveau') === undefined) changes.Niveau = level ?? 'Lourd';
  if (field(task.text, 'Démarrée le') === undefined) changes['Démarrée le'] = now();
  if (reopen) changes.Réouvertures = String(counter(task.text, 'Réouvertures') + 1);
  updateFiche(root, task, changes);
  regenerateIndex(root, profile);
  task = findTask(root, id);

  const out = ['Fiche : ' + task.file + ' — ' + (task.title ?? ''), 'Statut : En cours' + (reopen ? ' (réouverture ' + field(task.text, 'Réouvertures') + ')' : '') + ' ; priorité ' + priorityOf(task) + ' ; niveau ' + normalizeStatus(field(task.text, 'Niveau') ?? ''), 'Branche : ' + branchNote];
  const table = lotTable(task.text);
  if (table) out.push('Lots :', ...table.lines.slice(table.header, table.end));
  else out.push('Lots : aucun tableau (une session)');
  const questions = openQuestions(root);
  out.push('Questions ouvertes : ' + (questions.length === 0 ? 'aucune' : questions.length));
  for (const question of questions) out.push('  ' + question.id + ' — ' + question.subject + (question.blocking ? ' (bloquante : ' + question.blocking + ')' : ''));
  console.log(out.join('\n'));
  return 0;
}

function cmdLot(root, profile, args) {
  const [rawId, lot, ...state] = args.positional;
  if (!lot || state.length === 0) throw new Failure('usage : lot <id> <numéro-ou-nom> <état>', 2);
  const task = findTask(root, parseId(rawId));
  const file = readText(root, task.file);
  const text = setLotState(file.text, lot, state.join(' '));
  if (text !== file.text) writeText(root, task.file, file, text);
  console.log(label(task.id) + ' : lot « ' + lot + ' » → ' + state.join(' '));
  return 0;
}

function cmdXerj(root, profile, args) {
  const [rawId, tag, ...reason] = args.positional;
  const value = String(tag ?? '').toLowerCase();
  if (!XERJ_TAGS.includes(value)) throw new Failure('usage : xerj <id> oui|non [raison]', 2);
  const task = findTask(root, parseId(rawId));
  const text = reason.length > 0 ? value + ' — ' + reason.join(' ') : value;
  updateFiche(root, task, { XERJ: text });
  console.log(label(task.id) + ' : XERJ ' + text);
  return 0;
}

function cmdNext(root, profile, args) {
  if (args.write) {
    const { next, rel, errors } = writeNext(root, profile);
    console.log('Prochaine tâche écrite dans ' + rel + ' : ' + describe(next));
    for (const error of errors) console.error(error);
    return errors.length > 0 ? 1 : 0;
  }
  const next = computeNext(root, profile);
  const section = readNextSection(root, profile);
  console.log('Prochaine tâche calculée : ' + describe(next));
  if (section.missing) { console.log('Section « Prochaine tâche » absente de ' + section.rel); return 1; }
  const same = (section.id ?? null) === (next?.id ?? null) && section.id !== undefined;
  console.log('Prochaine tâche écrite : ' + (section.id === null ? NO_NEXT_TASK : section.id ? label(section.id) : 'illisible') + (same ? '' : ' — différente (next --write)'));
  return same ? 0 : 1;
}

function cmdFinish(root, profile, args) {
  const id = parseId(args.positional[0]);
  const task = findTask(root, id);
  if (['Terminée', 'Abandonnée'].includes(task.status)) throw new Failure(label(id) + ' déjà au statut « ' + task.status + ' »');
  const open = openCriteria(readText(root, task.file).text);
  const toValidate = Boolean(args['a-valider']) || open.length > 0;
  const date = today();

  // Version first: an unsupported version file must stop the command before any document changes.
  let bump = null;
  if (!toValidate && !args['sans-version']) {
    const file = readVersionFile(root);
    const source = readText(root, file);
    bump = { file, source, ...bumpVersion(file, source.text) };
  }

  const changes = { Statut: toValidate ? 'À valider' : 'Terminée', 'Dernière mise à jour': date };
  if (toValidate) changes['Passages à valider'] = String(counter(task.text, 'Passages à valider') + 1);
  else changes['Clôturée le'] = now();
  updateFiche(root, task, changes);
  regenerateIndex(root, profile);
  const { next, rel, errors } = writeNext(root, profile);
  const out = [label(id) + ' → ' + (toValidate ? 'À valider' : 'Terminée') + ' (' + task.file + ')'];
  if (bump) {
    writeText(root, bump.file, bump.source, bump.text);
    const entry = '- ' + label(id) + ' : ' + (task.title ?? '');
    if (exists(root, 'CHANGELOG.md')) {
      const changelog = readText(root, 'CHANGELOG.md');
      const unreleased = takeUnreleased(changelog.text);
      writeText(root, 'CHANGELOG.md', changelog, addChangelogEntry(unreleased.text, bump.version, date, [entry, ...unreleased.items]));
      if (unreleased.items.length > 0) out.push('CHANGELOG.md : ' + unreleased.items.length + ' ligne(s) « Non publié » rattachée(s) à ' + bump.version);
    } else fs.writeFileSync(path.join(root, 'CHANGELOG.md'), addChangelogEntry('# Changelog\n', bump.version, date, entry));
    out.push('Version : ' + bump.old + ' → ' + bump.version + ' (' + bump.file + ') ; CHANGELOG.md complété');
  } else if (!toValidate) out.push('Version : inchangée (--sans-version)');
  out.push('Prochaine tâche (' + rel + ') : ' + describe(next));
  if (toValidate) {
    if (open.length > 0) out.push('Critères d’acceptation ouverts (' + open.length + ') :', ...open.map(line => '  ' + line));
    else out.push('Validation demandée (--a-valider)');
  }
  console.log(out.join('\n'));
  for (const error of errors) console.error(error);
  return toValidate || errors.length > 0 ? 1 : 0;
}

function cmdTokens(root, profile, args) {
  const id = parseId(args.positional[0]);
  const task = findTask(root, id);
  const data = collectTaskTokens(root, id);
  const section = renderSection(data, today());
  if (!section) {
    console.log(label(id) + ' : aucun transcript Claude Code sur la branche task/' + id + '-… (' + (data.found ? 'aucun appel trouvé' : 'dossier de transcripts absent') + '). Tâche menée avec Codex ou hors branche : consigner « non mesuré ».');
    return 1;
  }
  console.log(section);
  if (args.ecrire) {
    const file = readText(root, task.file);
    const text = upsertSection(file.text, section);
    if (text !== file.text) writeText(root, task.file, file, text);
    console.log('Consigné dans ' + task.file + ' (## Consommation de tokens).');
  }
  return 0;
}

function cmdVerif(root, profile, args) {
  const check = quickCheck(root, Boolean(args.complet));
  console.log(check.lines.join('\n'));
  return check.ok === false ? 1 : check.ok === null ? 2 : 0;
}

const NO_CHANGELOG = ['docs', 'chore', 'test', 'ci', 'build', 'style'];

function cmdLeger(root, profile, args) {
  const message = args.positional[0] ?? '';
  const parts = message.match(/^([a-z]+)(\([^)]+\))?!?: (\S.*)$/);
  if (!parts) throw new Failure('message attendu au format Conventional Commits : « type(portée): sujet »', 2);
  // Required: only the agent's triage knows the level, and a default would bias the statistics.
  if (args.niveau === undefined) throw new Failure('--niveau Micro|Standard requis (tri du socle) ; un travail Lourd passe par une tâche', 2);
  const level = levelOption(args.niveau, LIGHT_LEVELS);
  if (!isRepository(root)) throw new Failure('pas un dépôt Git', 2);
  if (args.fichiers) {
    const files = args.fichiers.split(',').map(value => value.trim()).filter(Boolean);
    const added = git(root, ['add', '--', ...files]);
    if (!added.ok) throw new Failure('git add : ' + added.err);
  }
  const staged = listLines(git(root, ['diff', '--cached', '--name-only']).out);
  if (staged.length === 0) {
    const modified = listLines(git(root, ['status', '--porcelain']).out).map(value => value.slice(3));
    throw new Failure('rien d’indexé : nommer les fichiers de la demande par --fichiers a,b'
      + (modified.length > 0 ? ' (modifiés : ' + modified.slice(0, 10).join(', ') + (modified.length > 10 ? ', …' : '') + ')' : ''));
  }
  const out = [];
  const docsOnly = staged.every(file => file.endsWith('.md') || file.startsWith('docs/'));
  if (args['sans-verif'] || docsOnly) out.push('Vérification rapide : non exécutée (' + (docsOnly ? 'changement documentaire' : '--sans-verif') + ')');
  else {
    const check = quickCheck(root, false, 'leger');
    out.push(...check.lines);
    if (check.ok === false) {
      out.push('Rien n’est commité ; les fichiers restent indexés.');
      console.log(out.join('\n'));
      return 1;
    }
  }

  const [, type, , subject] = parts;
  const entry = args.changelog ?? (NO_CHANGELOG.includes(type) ? null : subject.charAt(0).toUpperCase() + subject.slice(1));
  if (entry) {
    // A foreign, unstaged change to CHANGELOG.md would otherwise slip into this commit.
    if (listLines(git(root, ['diff', '--name-only', '--', 'CHANGELOG.md']).out).length > 0) {
      throw new Failure('CHANGELOG.md porte des modifications non indexées : les indexer ou les mettre de côté d’abord');
    }
    const line = '- ' + entry.replace(/^[-*]\s+/, '');
    if (exists(root, 'CHANGELOG.md')) {
      const changelog = readText(root, 'CHANGELOG.md');
      writeText(root, 'CHANGELOG.md', changelog, addUnreleasedEntry(changelog.text, line));
    } else fs.writeFileSync(path.join(root, 'CHANGELOG.md'), addUnreleasedEntry('# Changelog\n', line));
    git(root, ['add', '--', 'CHANGELOG.md']);
    out.push('CHANGELOG.md : « Non publié » ' + line);
  } else out.push('CHANGELOG.md : inchangé (type ' + type + ')');

  // Off-task consumption since the previous commit, whatever it was: earlier calls belong to it or to no light commit.
  const head = git(root, ['log', '-1', '--format=%cI']);
  const trailers = ['Niveau: ' + level, ...offTaskTrailers(collectOffTaskTokens(root, head.ok ? head.out : undefined))];
  const commit = spawnSync('git', ['commit', '-q', '-m', message, ...trailers.flatMap(value => ['--trailer', value])], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (commit.status !== 0) {
    const tail = ((commit.stdout ?? '') + (commit.stderr ?? '')).replace(/\r\n/g, '\n').trimEnd().split('\n').slice(-TAIL);
    out.push('Commit REFUSÉ (hook ou Git) ; fichiers et CHANGELOG.md restent indexés ; fin :', ...tail.map(value => '  ' + value));
    console.log(out.join('\n'));
    return 1;
  }
  out.push('Commit ' + git(root, ['rev-parse', '--short', 'HEAD']).out + ' : ' + message + ' (' + staged.length + ' fichier(s)) ; ' + trailers[0] + ', ' + trailers[1]);

  if (args.livrable) {
    if (!exists(root, 'tools/livrable.ps1')) out.push('Livrable : aucun tools/livrable.ps1, non construit');
    else {
      const run = runLogged(root, 'pwsh -NoProfile -File tools/livrable.ps1', 'livrable.log');
      if (run.ok) out.push('Livrable construit (' + run.seconds + ' s) ; journal ' + run.log + ' ; fin :', ...run.tail.slice(-3).map(value => '  ' + value));
      else {
        out.push('Livrable ÉCHOUÉ (code ' + run.code + ', ' + run.seconds + ' s) ; le commit est fait ; journal ' + run.log + ' ; fin :', ...run.tail.map(value => '  ' + value));
        console.log(out.join('\n'));
        return 1;
      }
    }
  }
  console.log(out.join('\n'));
  return 0;
}

// --- Entry point -----------------------------------------------------------------------------------------
const COMMANDS = {
  status: { run: cmdStatus, flags: [], values: [] },
  new: { run: cmdNew, flags: ['etendue', 'a-cadrer'], values: ['priorite', 'modele', 'xerj', 'dependances', 'phase'] },
  start: { run: cmdStart, flags: ['sans-branche', 'reouvrir'], values: ['niveau'], needsId: true },
  lot: { run: cmdLot, flags: [], values: [], needsId: true },
  xerj: { run: cmdXerj, flags: [], values: [], needsId: true },
  next: { run: cmdNext, flags: ['write'], values: [] },
  finish: { run: cmdFinish, flags: ['sans-version', 'a-valider'], values: [], needsId: true },
  tokens: { run: cmdTokens, flags: ['ecrire'], values: [], needsId: true },
  verif: { run: cmdVerif, flags: ['complet'], values: [] },
  leger: { run: cmdLeger, flags: ['sans-verif', 'livrable'], values: ['fichiers', 'changelog', 'niveau'] },
};

function parseArgs(spec, argv) {
  const args = { positional: [] };
  for (let i = 0; i < argv.length; i++) {
    const match = argv[i].match(/^--([^=]+)(?:=(.*))?$/);
    if (!match) { args.positional.push(argv[i]); continue; }
    const [, name, inline] = match;
    if (spec.flags.includes(name) && inline === undefined) args[name] = true;
    else if (spec.values.includes(name)) {
      const value = inline ?? argv[++i];
      if (value === undefined) throw new Failure('option --' + name + ' sans valeur', 2);
      args[name] = value;
    } else throw new Failure('option inconnue : ' + argv[i], 2);
  }
  return args;
}

export function main(argv, root = process.cwd()) {
  const [command, ...rest] = argv;
  const spec = COMMANDS[command];
  if (!spec) {
    console.error((command ? 'Commande inconnue : ' + command + '\n' : '') + 'Usage : node ' + scriptPath() + ' status | new "<titre>" | start <id> [--niveau N] [--reouvrir] | lot <id> <lot> <état> | xerj <id> oui|non [raison] | next [--write] | finish <id> | tokens <id> [--ecrire] | verif [--complet] | leger "<type(portée): sujet>" --niveau Micro|Standard  (depuis la racine du projet)');
    return 2;
  }
  try {
    const args = parseArgs(spec, rest);
    if (spec.needsId && args.positional.length === 0) throw new Failure('identifiant de tâche manquant', 2);
    if (!exists(root, 'docs')) throw new Failure('dossier docs/ introuvable : lancer depuis la racine du projet', 2);
    const { profile } = readProfile(root);
    return spec.run(root, profile, args);
  } catch (error) {
    console.error((error instanceof Failure ? '' : 'Erreur : ') + error.message);
    return error instanceof Failure ? error.code : 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}
