const HARNESSES = {
  pi: ["Pi", "pi"],
  claude: ["Claude Code", "claude"],
  "claude-code": ["Claude Code", "claude"],
  codex: ["Codex", "codex"],
  gemini: ["Gemini", "gemini"],
  "gemini-cli": ["Gemini", "gemini"],
  opencode: ["OpenCode", "opencode"],
  cursor: ["Cursor", "cursor"],
  "cursor-agent": ["Cursor", "cursor"],
  copilot: ["GitHub Copilot", "copilot"],
  goose: ["Goose"],
  omp: ["oh-my-pi"],
  pig: ["PiG"],
  "dsh-tui": ["dsh-tui"],
};

const text = (value, limit = 128) => Array.from(String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim()).slice(0, limit).join("");

export const DEFAULT_DETAILS = "{workspace} · {branch}";
export const DEFAULT_STATE = "{harness} · {agents.running}/{agents.total} agents active";
export const VARIABLES = {
  workspace: "Workspace",
  branch: "Branch",
  harness: "Harness",
  "agents.running": "Running agents",
  "agents.total": "Total agents",
};

export function validateTemplate(template) {
  if (typeof template !== "string" || template.length > 512)
    throw new Error("Presence templates must be text, up to 512 characters");
  const remainder = template.replace(/\{([^{}]+)\}/g, (_match, expression) => {
    const [key, ...forms] = expression.split(":");
    if (!Object.hasOwn(VARIABLES, key)) throw new Error(`Unknown variable: {${key}}`);
    if (forms.length && (!["agents.running", "agents.total"].includes(key) || forms.length !== 2 || forms.some(form => !form.trim())))
      throw new Error("Use {agents.total:singular:plural} or {agents.running:singular:plural} with two nonempty forms");
    return "";
  });
  if (/[{}]/.test(remainder)) throw new Error("Use complete variables, for example {workspace}");
}

export function renderTemplate(template, values) {
  validateTemplate(template);
  const parts = template.split(/(\{[^{}]+\})/g).map((part, i) => {
    if (i % 2 === 0) return part;
    const [key, singular, plural] = part.slice(1, -1).split(":");
    return singular === undefined ? values[key] ?? "" : values[key] === 1 ? singular : plural;
  });
  for (let i = 1; i < parts.length; i += 2) {
    if (String(parts[i])) continue;
    // Remove only template punctuation, never punctuation inside a variable's value.
    if (/[·|,:;/–—-]\s*$/.test(parts[i - 1])) parts[i - 1] = parts[i - 1].replace(/[\s·|,:;/–—-]+$/, "");
    else parts[i + 1] = parts[i + 1].replace(/^[\s·|,:;/–—-]+/, "");
  }
  return text(parts.join(""));
}

export function parseConfig(source) {
  const config = JSON.parse(source);
  if (!config || !/^\d{17,20}$/.test(config.clientId) || typeof config.clientId !== "string")
    throw new Error("config.json needs a Discord clientId (17–20 digits)");
  if (config.enabled !== undefined && typeof config.enabled !== "boolean")
    throw new Error("config.json enabled must be true or false");
  if (config.privatePatterns !== undefined && (!Array.isArray(config.privatePatterns) || !config.privatePatterns.every(p => typeof p === "string")))
    throw new Error("config.json privatePatterns must be an array of strings");
  if (config.largeImageKey !== undefined && (typeof config.largeImageKey !== "string" || !config.largeImageKey.trim() || config.largeImageKey.length > 128))
    throw new Error("config.json largeImageKey must be a nonempty asset key (up to 128 characters)");
  if (config.showHarnessIcon !== undefined && typeof config.showHarnessIcon !== "boolean")
    throw new Error("config.json showHarnessIcon must be true or false");
  for (const key of ["detailsTemplate", "stateTemplate"]) {
    if (config[key] !== undefined) validateTemplate(config[key]);
  }
  if (config.stateTemplates !== undefined) {
    if (!Array.isArray(config.stateTemplates)) throw new Error("config.json stateTemplates must be an array of templates");
    for (const template of config.stateTemplates) validateTemplate(template);
  }
  if (config.shuffleState !== undefined && typeof config.shuffleState !== "boolean")
    throw new Error("config.json shuffleState must be true or false");
  if (config.stateIntervalMinutes !== undefined && (!Number.isInteger(config.stateIntervalMinutes) || config.stateIntervalMinutes < 1 || config.stateIntervalMinutes > 1440))
    throw new Error("State shuffle interval must be a whole number from 1 to 1440 minutes");
  if (config.statusDisplayType !== undefined && !["name", "state", "details"].includes(config.statusDisplayType))
    throw new Error("config.json statusDisplayType must be name, state, or details");
  return config;
}

export function isPrivate(name, patterns) {
  return patterns.some(pattern => {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".");
    return new RegExp(`^${escaped}$`, "i").test(name);
  });
}

function harness(agent) {
  const app = agent.app || agent.report?.app;
  const key = app || agent.program?.key;
  const known = Object.hasOwn(HARNESSES, key) ? HARNESSES[key] : undefined;
  return { name: known?.[0] ?? text(app || agent.program?.name || "Agent"), icon: known?.[1] };
}

export function buildActivity(data, config, branchFallback) {
  if (config.enabled === false) return null;
  const space = data.spaces.find(s => s.id === data.focus?.space) ?? data.spaces.find(s => s.active);
  if (!space) return null;

  const terminals = new Map(data.terminals.map(t => [t.address, t]));
  const agents = new Map(data.agents.map(a => [a.address, a]));
  for (const terminal of data.terminals) {
    if (terminal.state === "live" && terminal.status && !agents.has(terminal.address)) agents.set(terminal.address, terminal);
  }
  const liveAgents = new Set([...agents.keys()].filter(address => terminals.get(address)?.state === "live"));
  const ancestors = address => {
    const seen = new Set([address]);
    const result = [];
    let parent = terminals.get(address)?.parent;
    while (parent && !seen.has(parent)) {
      seen.add(parent);
      result.push(parent);
      parent = terminals.get(parent)?.parent;
    }
    return result;
  };
  const roots = [...liveAgents].filter(address => !ancestors(address).some(parent => liveAgents.has(parent))).map(address => agents.get(address));
  const working = roots.filter(a => a.status === "working").length;
  const address = data.focus?.shown ?? data.focus?.terminal;
  const focusedAgent = liveAgents.has(address) ? agents.get(address) : undefined;
  const ownerIds = address => {
    const agent = agents.get(address);
    const ownerLabel = terminals.get(address)?.labels?.["herdr.space"];
    const ownerId = ownerLabel && address.includes("/") ? `${address.split("/")[0]}/${ownerLabel}` : ownerLabel;
    const tabs = [agent?.tab, ...data.panes.filter(p => p.terminal === address).map(p => p.tab)].filter(Boolean);
    return [agent?.space, ownerId, ...data.spaces.filter(s => s.tabs?.some(t => tabs.includes(t.id))).map(s => s.id)].filter(Boolean);
  };
  const harnesses = focusedAgent ? [harness(focusedAgent)] : roots.filter(a => ownerIds(a.address).includes(space.id)).map(harness);
  const names = [...new Set(harnesses.map(h => h.name))];
  const label = names.join(" + ");
  const pane = address ? data.panes.find(p => p.terminal === address) : undefined;
  const owners = address ? ownerIds(address) : [];
  const parents = address ? ancestors(address) : [];
  const candidates = [...owners, ...parents.flatMap(ownerIds)];
  const patterns = config.privatePatterns ?? [];
  const privateSpace = data.spaces.some(s => (s.id === space.id || candidates.includes(s.id)) && isPrivate(s.name, patterns))
    || [address, ...parents].some(id => agents.get(id)?.space_name && isPrivate(agents.get(id).space_name, patterns));
  const machine = address?.includes("/") ? address.split("/")[0] : null;
  const borrowed = address && (data.focus?.shown || (data.focus?.pane === null && !pane) || terminals.get(address)?.parent || (space.machine !== undefined && machine !== space.machine));
  const unresolvedOwner = candidates.some(id => !data.spaces.some(s => s.id === id)) || (borrowed && !owners.length);
  const branch = address ? pane?.branch || branchFallback : null;
  const branchLabel = privateSpace || unresolvedOwner ? "" : text(branch, 48);
  const workspace = privateSpace ? "Private workspace" : text(space.name, branchLabel ? 125 - Array.from(branchLabel).length : 128) || "Workspace";
  let details = branchLabel ? `${workspace} · ${branchLabel}` : workspace;
  if (details.length < 2) details = `In ${details}`;
  const count = `${working}/${roots.length} agents active`;

  const activity = {
    name: "Herdr",
    type: 0,
    details,
    state: label ? `${text(label, 125 - count.length)} · ${count}` : count,
  };
  const values = {
    workspace: privateSpace ? "Private workspace" : text(space.name) || "Workspace",
    branch: branchLabel,
    harness: text(label),
    "agents.running": working,
    "agents.total": roots.length,
  };
  for (const [field, fallback] of [["details", DEFAULT_DETAILS], ["state", DEFAULT_STATE]]) {
    const template = config[field + "Template"];
    if (template === undefined || template === fallback) continue;
    const rendered = renderTemplate(template, values);
    if (!rendered) delete activity[field];
    else activity[field] = Array.from(rendered).length < 2 ? `In ${rendered}` : rendered;
  }
  if (config.statusDisplayType !== undefined) {
    const selected = config.statusDisplayType;
    activity.status_display_type = selected !== "name" && !activity[selected] ? 0 : ["name", "state", "details"].indexOf(selected);
  }
  if (config.largeImageKey) {
    activity.assets = { large_image: config.largeImageKey, large_text: "Herdr" };
    const icons = [...new Set(harnesses.map(h => h.icon))];
    if (config.showHarnessIcon !== false && names.length === 1 && icons.length === 1 && icons[0]) {
      activity.assets.small_image = icons[0];
      activity.assets.small_text = text(label);
    }
  }
  return activity;
}
