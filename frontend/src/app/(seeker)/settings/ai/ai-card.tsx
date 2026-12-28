"use client";

import { useEffect, useState, useTransition } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { RadioRow } from "@/components/ui/radio-row";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import {
  chooseLocalModel,
  chooseReadingModel,
  forgetApiKey,
  getAISettings,
  getModelDownloads,
  makeClaudeToken,
  revokeClaudeToken,
  saveApiKey,
  setLocalEnabled,
  setWriter,
  startModelDownload,
  type AISettings,
  type KeyProvider,
  type PullStatus,
  type RecommendedModel,
  type Writer,
} from "@/lib/ai-actions";

import { readingNote } from "@/lib/import-summary";

import { claudeCodeCommand, claudeDesktopConfig, CONTAINER } from "./mcp-setup";
import { formatBytes, needsLine, pickerState, suggestModel } from "./suggest";

const TIERS = [
  { key: "light", title: "Light", line: "Any laptop with 8 GB of memory." },
  { key: "standard", title: "Standard", line: "16 GB of memory, or a graphics card with 8 GB." },
  { key: "strong", title: "Strong", line: "A 24 GB graphics card or a Mac with 32 GB or more." },
] as const;

const PROVIDERS: { value: KeyProvider; label: string }[] = [
  { value: "anthropic", label: "Anthropic (Claude)" },
  { value: "openai", label: "OpenAI (ChatGPT)" },
];

const PROVIDER_NAME: Record<KeyProvider, string> = { anthropic: "Anthropic", openai: "OpenAI" };

const USES: Record<string, string> = {
  keywords: "job keywords",
  resume_reading: "resume reading",
  ats_score: "ATS score",
  answers: "written answers",
  cover_letters: "cover letters",
  scout: "Scout",
};

/**
 * Settings > AI Models, the part that changes: the writer choice, the local
 * model list with downloads, and the Claude token. Downloads run in Ollama;
 * this polls their progress every 1.5 s while one is running and reads the
 * whole page again when one finishes, so a new model shows as installed.
 *
 * On the live site (`hosted`) there is no Local AI: answers come from the
 * user's own Claude or ChatGPT through MCP, or from their own API key. The
 * key is sent once to be checked and saved, and never comes back.
 */
export function AICard({ initial }: { initial: AISettings }) {
  const [state, setState] = useState(initial);
  const [pulls, setPulls] = useState<PullStatus[]>(initial.pulls);
  const [error, setError] = useState<string | null>(null);
  const [custom, setCustom] = useState("");
  const [token, setToken] = useState<{ token: string; mcp_url: string } | null>(null);
  const [provider, setProvider] = useState<KeyProvider>(initial.api_key?.provider ?? "anthropic");
  const [keyText, setKeyText] = useState("");
  const [pending, start] = useTransition();

  const running = pulls.some((p) => !p.done);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(async () => {
      const { data } = await getModelDownloads();
      if (!data) return;
      setPulls(data);
      if (data.every((p) => p.done)) {
        const fresh = await getAISettings();
        if (fresh.data) setState(fresh.data);
      }
    }, 1500);
    return () => window.clearInterval(timer);
  }, [running]);

  const { local, claude, hosted } = state;
  const suggested = suggestModel(state.recommended, local.server_memory_gb);
  const picker = pickerState(local);

  function refresh() {
    return getAISettings().then(({ data, error }) => {
      if (data) {
        setState(data);
        setPulls(data.pulls);
      } else setError(error);
    });
  }

  function pickWriter(writer: Writer) {
    setError(null);
    const before = state.writer;
    setState({ ...state, writer });
    start(async () => {
      const { error } = await setWriter(writer);
      if (error) {
        setState((s) => ({ ...s, writer: before }));
        setError(error);
      }
    });
  }

  function use(model: string | null) {
    setError(null);
    start(async () => {
      const { error } = await chooseLocalModel(model);
      if (error) return setError(error);
      await refresh();
    });
  }

  function useForReading(model: string | null) {
    setError(null);
    start(async () => {
      const { error } = await chooseReadingModel(model);
      if (error) return setError(error);
      await refresh();
    });
  }

  function switchLocal(enabled: boolean) {
    setError(null);
    start(async () => {
      const { error } = await setLocalEnabled(enabled);
      if (error) return setError(error);
      await refresh();
    });
  }

  function download(model: string) {
    setError(null);
    start(async () => {
      const { data, error } = await startModelDownload(model);
      if (error || !data) return setError(error ?? "The download did not start.");
      setPulls((list) => [...list.filter((p) => p.model !== model), data]);
    });
  }

  function newToken() {
    setError(null);
    start(async () => {
      const { data, error } = await makeClaudeToken();
      if (error || !data) return setError(error ?? "Could not make a token.");
      setToken({ token: data.token, mcp_url: data.mcp_url });
      setState((s) => ({
        ...s,
        claude: { ...s.claude, has_token: true, expires_at: data.expires_at },
      }));
    });
  }

  function revoke() {
    setError(null);
    start(async () => {
      const { error } = await revokeClaudeToken();
      if (error) return setError(error);
      setToken(null);
      setState((s) => ({ ...s, claude: { ...s.claude, has_token: false, expires_at: null } }));
    });
  }

  function saveKey() {
    setError(null);
    const key = keyText.trim();
    start(async () => {
      const { data, error } = await saveApiKey(provider, key);
      if (error || !data) return setError(error ?? "The key was not saved.");
      setKeyText("");
      setState((s) => ({ ...s, api_key: data }));
    });
  }

  function forgetKey() {
    setError(null);
    start(async () => {
      const { error } = await forgetApiKey();
      if (error) return setError(error);
      setState((s) => ({ ...s, api_key: null }));
    });
  }

  const installedNames = local.installed.map((m) => m.name);
  const isActive = (name: string) => sameModel(local.active_model, name);
  const missingModel =
    local.reachable &&
    local.in_use &&
    local.installed.length > 0 &&
    !local.installed.some((m) => isActive(m.name))
      ? local.active_model
      : null;

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <p role="alert" className="bg-danger-tint text-ink rounded-control text-body px-4 py-3">
          {error}
        </p>
      )}

      {hosted && (
        <div className="bg-brand-tint/60 rounded-control text-body text-ink px-4 py-3">
          <p className="font-semibold">Two ways to get answers written</p>
          <ul className="text-note mt-1 list-disc pl-5">
            <li>
              Connect your own <b>Claude or ChatGPT</b> through MCP below. It uses your plan, and
              you ask it to answer your questions.
            </li>
            <li>
              Or add <b>your own API key</b>. Answers then fill in on their own as you apply, and
              each one is billed to your Anthropic or OpenAI account.
            </li>
          </ul>
        </div>
      )}

      {/* Who writes */}
      {!hosted && (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-label text-ink mb-2 font-semibold">
            Who Writes Your Answers and Cover Letters
          </legend>
          <RadioRow
            name="writer"
            checked={state.writer === "local"}
            onChange={() => pickWriter("local")}
            disabled={pending}
          >
            <span className="font-semibold">Local Model (Ollama)</span>
            <span className="text-note text-ink-meta block">
              Private and automatic: nothing leaves your computer. Quality depends on your hardware.
            </span>
          </RadioRow>
          <RadioRow
            name="writer"
            checked={state.writer === "claude"}
            onChange={() => pickWriter("claude")}
            disabled={pending}
          >
            <span className="font-semibold">My Claude (MCP)</span>
            <span className="text-note text-ink-meta block">
              The best writing, on your own Claude plan. Claude Desktop or Claude Code must be open.
              Tailor Resume waits for your Claude, and you press Ask Claude in the extension.
            </span>
          </RadioRow>
          <div className="bg-brand-tint/60 rounded-control text-body text-ink px-4 py-3">
            <p className="font-semibold">Which should I use?</p>
            <ul className="text-note mt-1 list-disc pl-5">
              <li>
                Have a Claude plan? Use <b>My Claude</b> for Tailor, answers and cover letters, and
                keep a small local model for everything else.
              </li>
              <li>
                Want it all private and hands-off? Use the <b>Local Model</b>, sized to the computer
                that runs it: <b>Light</b> for a laptop with 8 GB of memory, <b>Standard</b> for 16
                GB or a graphics card with 8 GB, and <b>Strong</b> for a 24 GB graphics card or a
                Mac with 32 GB or more. A bigger model reads and writes better, but runs slower.
              </li>
              <li>
                Resume reading, job keywords, the ATS score and Scout run on your server, so they
                always use the local model.
              </li>
            </ul>
          </div>
        </fieldset>
      )}

      {/* Local model */}
      {!hosted && (
        <section aria-labelledby="ai-local" className="flex flex-col gap-3">
          {picker.kind === "off" ? (
            <LocalOff suggested={suggested} disabled={pending} onTurnOn={() => switchLocal(true)} />
          ) : (
            <>
              <div>
                <h4 id="ai-local" className="text-label text-ink font-semibold">
                  Local Model
                </h4>
                <p className="text-note text-ink-meta">
                  {local.reachable ? (
                    <>
                      Ollama {local.version ? `${local.version} ` : ""}is running at{" "}
                      {local.ollama_url}.
                      {local.active_model ? (
                        <>
                          {" "}
                          {missingModel ? "Picked" : "In use"}:{" "}
                          <b className="text-ink">{local.active_model}</b>
                          {local.chosen_model ? "" : " (the stack's default)"}.
                        </>
                      ) : null}
                    </>
                  ) : (
                    <>Ollama is not running at {local.ollama_url}.</>
                  )}
                </p>
                {missingModel && (
                  <p
                    role="status"
                    className="bg-warning-tint text-ink rounded-control text-body mt-2 px-4 py-3"
                  >
                    <span className="font-semibold">{missingModel} isn&apos;t downloaded yet</span>,
                    so AI features can&apos;t run. Press Use on an installed model below, or
                    download it.
                  </p>
                )}
                {picker.kind === "no-ollama" && (
                  <div
                    role="status"
                    className="bg-warning-tint text-ink rounded-control text-body mt-2 px-4 py-3"
                  >
                    <p className="font-semibold">You can&apos;t pick a model until Ollama runs.</p>
                    {picker.bundled ? (
                      <>
                        <p className="text-note mt-1">
                          Ollama is the stack&apos;s <code>ollama</code> service. Start it, then
                          refresh this page:
                        </p>
                        <pre className="bg-surface rounded-control text-note mt-2 overflow-x-auto p-2">
                          docker compose -f selfhost/docker-compose.yml up -d ollama
                        </pre>
                      </>
                    ) : (
                      <p className="text-note mt-1">
                        Start Ollama on that computer (install it from ollama.com), or clear
                        OLLAMA_URL in <code>selfhost/.env</code> to use the stack&apos;s own Ollama.
                        Then refresh this page.
                      </p>
                    )}
                  </div>
                )}
                {picker.kind === "no-models" && local.in_use && (
                  <div
                    role="status"
                    className="bg-brand-tint/60 text-ink rounded-control text-body mt-2 flex flex-wrap items-center gap-3 px-4 py-3"
                  >
                    <p className="min-w-0 flex-1">
                      <span className="font-semibold">No model is installed yet</span>, so there is
                      nothing to pick.{" "}
                      {suggested
                        ? `Download one first. ${suggested.label} (${suggested.name}, ${suggested.download_gb} GB) fits this computer.`
                        : "Download one from the list below first."}
                    </p>
                    {suggested && (
                      <Button
                        size="sm"
                        disabled={
                          pending || pulls.some((p) => p.model === suggested.name && !p.done)
                        }
                        onClick={() => download(suggested.name)}
                      >
                        Download {suggested.name}
                      </Button>
                    )}
                  </div>
                )}
                {!local.in_use && (
                  <p className="text-note text-warning mt-1">
                    Your stack sends AI features to {local.hosted.join(", ") || "a hosted model"},
                    so a local model picked here is not used. Clear SCOUT_BASE_URL and
                    SCOUT_ENDPOINTS in selfhost/.env to use Ollama.
                  </p>
                )}
              </div>

              {local.installed.length > 0 && (
                <div>
                  <p className="text-label text-ink mb-1 font-semibold">Installed</p>
                  <ul className="divide-border-subtle flex flex-col divide-y">
                    {local.installed.map((m) => (
                      <li key={m.name} className="flex items-center gap-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-body text-ink font-semibold">{m.name}</p>
                          <p className="text-note text-ink-meta">
                            {[m.parameter_size, m.quantization, formatBytes(m.size_bytes)]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        {isActive(m.name) ? (
                          <Badge tone="positive">In Use</Badge>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={pending || !local.in_use}
                            onClick={() => use(m.name)}
                          >
                            Use
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                  {local.chosen_model && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="mt-1"
                      disabled={pending}
                      onClick={() => use(null)}
                    >
                      Go Back to the Stack&apos;s Default
                    </Button>
                  )}
                </div>
              )}

              <ReadingModel
                local={local}
                last={state.last_reading}
                disabled={pending || !local.in_use || local.installed.length === 0}
                onChange={useForReading}
              />

              <div className="flex flex-col gap-4">
                <p className="text-label text-ink font-semibold">Recommended</p>
                {TIERS.map((tier) => (
                  <div key={tier.key}>
                    <p className="text-note text-ink-meta mb-1">
                      <b className="text-ink">{tier.title}</b>: {tier.line}
                    </p>
                    <ul className="divide-border-subtle flex flex-col divide-y">
                      {state.recommended
                        .filter((m) => m.tier === tier.key)
                        .map((m) => (
                          <ModelRow
                            key={m.name}
                            model={m}
                            installed={installedNames.some((n) => sameModel(n, m.name))}
                            active={isActive(m.name)}
                            suggested={suggested?.name === m.name}
                            fits={
                              local.server_memory_gb == null
                                ? null
                                : m.min_ram_gb <= local.server_memory_gb
                            }
                            pull={pulls.find((p) => p.model === m.name)}
                            disabled={pending || !local.reachable}
                            canUse={local.in_use}
                            onDownload={() => download(m.name)}
                            onUse={() => use(m.name)}
                          />
                        ))}
                    </ul>
                  </div>
                ))}
              </div>

              <form
                className="flex items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (custom.trim()) download(custom.trim());
                  setCustom("");
                }}
              >
                <div className="flex-1">
                  <TextField
                    id="ai-custom-model"
                    label="Another Model"
                    placeholder="Any name from ollama.com/library, like phi4:14b"
                    value={custom}
                    onChange={(e) => setCustom(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  disabled={pending || !local.reachable || !custom.trim()}
                >
                  Download
                </Button>
              </form>
              {pulls
                .filter((p) => !state.recommended.some((m) => m.name === p.model))
                .map((p) => (
                  <PullLine key={p.model} pull={p} />
                ))}
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                disabled={pending}
                onClick={() => switchLocal(false)}
              >
                Turn Off Local AI
              </Button>
            </>
          )}
        </section>
      )}

      {/* Own API key */}
      <section aria-labelledby="ai-key" className="flex flex-col gap-3">
        <div>
          <h4 id="ai-key" className="text-label text-ink flex items-center gap-2 font-semibold">
            Your Own API Key
            {state.api_key && <Badge tone="positive">Key Saved</Badge>}
          </h4>
          <p className="text-note text-ink-meta">
            With a key, written answers fill in on their own when you press Fill, with no daily
            limit. Each answer is billed to your account with the provider, not to HireLoop. The key
            is checked with the provider, stored encrypted, and never shown again.
          </p>
        </div>
        {state.api_key ? (
          <div className="flex flex-col gap-2">
            <p className="text-note text-ink">
              {PROVIDER_NAME[state.api_key.provider]} key ending {state.api_key.hint}, writing with{" "}
              {state.api_key.model}.
            </p>
            <Button
              variant="ghost"
              size="sm"
              className="self-start"
              disabled={pending}
              onClick={forgetKey}
            >
              Remove Key
            </Button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              saveKey();
            }}
          >
            <SelectField
              id="ai-key-provider"
              label="Provider"
              value={provider}
              disabled={pending}
              onValueChange={(v) => setProvider(v as KeyProvider)}
              options={PROVIDERS}
            />
            <TextField
              id="ai-key-value"
              label="API Key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              placeholder={provider === "anthropic" ? "sk-ant-..." : "sk-..."}
              value={keyText}
              disabled={pending}
              onChange={(e) => setKeyText(e.target.value)}
            />
            <Button
              type="submit"
              size="sm"
              className="self-start"
              disabled={pending || keyText.trim().length < 20}
            >
              Check and Save Key
            </Button>
          </form>
        )}
      </section>

      {/* Claude */}
      <section aria-labelledby="ai-claude" className="flex flex-col gap-3">
        <div>
          <h4 id="ai-claude" className="text-label text-ink flex items-center gap-2 font-semibold">
            {hosted ? "Claude or ChatGPT Through MCP" : "Claude Through MCP"}
            {claude.has_token && <Badge tone="positive">Token Active</Badge>}
          </h4>
          <p className="text-note text-ink-meta">
            Your own {hosted ? "Claude or ChatGPT" : "Claude app"} connects to HireLoop&apos;s MCP
            server at {claude.mcp_url}. It reads your profile, the questions you send with Ask
            Claude and the resumes you tailor, then saves answers, cover letters and tailored
            resumes back. No API key: it uses your {hosted ? "own plan" : "Claude plan"}.
          </p>
        </div>
        <ol className="text-note text-ink list-decimal pl-5">
          <li>
            {hosted
              ? "For Claude Code, make a token below. It is shown once."
              : "Make a token below. It is shown once."}
          </li>
          <li>
            {hosted ? (
              <>
                Claude Code: run the command in a terminal. Claude (web or Desktop) or ChatGPT: add{" "}
                {claude.mcp_url} as a custom connector, then sign in to HireLoop and press Allow
                when it asks. These need no token.
              </>
            ) : (
              <>
                Claude Code: run the command in a terminal. Claude Desktop: paste the config into
                claude_desktop_config.json and restart it.
              </>
            )}
          </li>
          <li>
            On an application, press <b>Ask Claude</b> in the extension&apos;s panel, or{" "}
            <b>Write Cover Letter</b> on a job. Then tell{" "}
            {hosted ? "your Claude or ChatGPT" : "Claude"} &quot;Answer my HireLoop questions&quot;.
          </li>
          <li>
            On a job, press <b>Tailor My Resume</b>, then tell{" "}
            {hosted ? "your Claude or ChatGPT" : "Claude"} &quot;Tailor my HireLoop resume&quot;.
            The Tailor screen opens the result once it is saved.
          </li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={pending} onClick={newToken}>
            {claude.has_token ? "Make a New Token" : "Make a Token"}
          </Button>
          {claude.has_token && (
            <Button variant="ghost" size="sm" disabled={pending} onClick={revoke}>
              Revoke Token
            </Button>
          )}
        </div>
        {claude.has_token && claude.expires_at && !token && (
          <p className="text-note text-ink-meta">
            A token is active until {new Date(claude.expires_at).toLocaleDateString()}.
          </p>
        )}
        {token && (
          <div className="flex flex-col gap-3">
            <p className="text-note text-warning">
              Copy what you need now. Making a new token stops this one.
            </p>
            <CopyBlock label="Your token" text={token.token} />
            <CopyBlock
              label="Claude Code: run in a terminal, then paste your token when it asks"
              text={claudeCodeCommand(token.mcp_url)}
            />
            {hosted ? (
              <CopyBlock label="Any other MCP app: server URL" text={token.mcp_url} />
            ) : (
              <>
                <CopyBlock
                  label="Claude Desktop: add to claude_desktop_config.json"
                  text={claudeDesktopConfig(token.token)}
                />
                <p className="text-note text-ink-meta">
                  Claude Desktop runs a bridge in your API container. Check its name with docker ps
                  and change {CONTAINER} if it differs.
                </p>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

/** Local AI before it is turned on: what it is, what it costs, and the one
 *  button that turns it on. Nothing asks Ollama until then. */
function LocalOff({
  suggested,
  disabled,
  onTurnOn,
}: {
  suggested: RecommendedModel | null;
  disabled: boolean;
  onTurnOn: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <h4 id="ai-local" className="text-label text-ink flex items-center gap-2 font-semibold">
        Local Model <Badge tone="neutral">Local AI Is Off</Badge>
      </h4>
      <p className="text-note text-ink-meta">
        Turn it on to run AI on your own computer with Ollama: resume reading, job keywords, the ATS
        score, Scout, Tailor and drafted answers. Nothing leaves your computer. Until then those
        features use the rules or your own Claude, and nothing is downloaded.
      </p>
      <p className="text-note text-ink-meta">
        After you turn it on, pick a model below and download it
        {suggested ? ` (${suggested.label}, ${suggested.download_gb} GB, fits this computer)` : ""}.
      </p>
      <Button size="sm" className="self-start" disabled={disabled} onClick={onTurnOn}>
        Turn On Local AI
      </Button>
    </div>
  );
}

const SAME = "__same__";

/** Resume reading's own model: any installed one, a custom one too, or the
 *  same as everything else. Says who read the newest resume, so a reading
 *  that fell back to the rules is plain to see. */
function ReadingModel({
  local,
  last,
  disabled,
  onChange,
}: {
  local: AISettings["local"];
  last: AISettings["last_reading"];
  disabled: boolean;
  onChange: (model: string | null) => void;
}) {
  const names = local.installed.map((m) => m.name);
  // A saved choice Ollama no longer has still shows, so the field is honest
  if (local.reading_model && !names.some((n) => sameModel(local.reading_model, n))) {
    names.push(local.reading_model);
  }
  return (
    <div className="flex flex-col gap-2" id="resume-reading">
      <p className="text-label text-ink font-semibold">Resume Reading</p>
      <p className="text-note text-ink-meta">
        The model that reads an uploaded resume into your experiences. Pick any installed model, one
        you made with ollama create too. To add one, download it by name below or run{" "}
        <code>ollama pull</code>.
      </p>
      <SelectField
        id="ai-reading-model"
        label="Model for Resume Reading"
        value={local.reading_model ?? SAME}
        disabled={disabled}
        onValueChange={(v) => onChange(v === SAME ? null : v)}
        options={[
          {
            value: SAME,
            label: `Same as the main model${local.active_model ? ` (${local.active_model})` : ""}`,
          },
          ...names.map((n) => ({ value: n, label: n })),
        ]}
      />
      <p className="text-note text-ink-meta">
        {local.reading_active_model ? (
          <>
            Resumes are read with <b className="text-ink">{local.reading_active_model}</b>. If it
            does not answer, the rules read them instead, and the upload note says so.
          </>
        ) : (
          <>No local model is set up, so the rules read every resume.</>
        )}
      </p>
      {last && (
        <p className="text-note text-ink" role="status">
          Your last resume ({new Date(last.at).toLocaleString()}):{" "}
          {readingNote({ read_by: last.read_by, read_model: last.model, read_reason: last.reason })}
        </p>
      )}
    </div>
  );
}

function sameModel(a: string | null, b: string): boolean {
  if (!a) return false;
  const norm = (n: string) => {
    const lower = n.toLowerCase();
    return lower.includes(":") ? lower : `${lower}:latest`;
  };
  return norm(a) === norm(b);
}

function ModelRow({
  model,
  installed,
  active,
  suggested,
  fits,
  pull,
  disabled,
  canUse,
  onDownload,
  onUse,
}: {
  model: RecommendedModel;
  installed: boolean;
  active: boolean;
  suggested: boolean;
  fits: boolean | null;
  pull: PullStatus | undefined;
  disabled: boolean;
  canUse: boolean;
  onDownload: () => void;
  onUse: () => void;
}) {
  const downloading = pull != null && !pull.done;
  return (
    <li className="flex flex-col gap-1 py-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-body text-ink flex flex-wrap items-center gap-2 font-semibold">
            {model.label}
            <span className="text-note text-ink-meta font-normal">{model.name}</span>
            {suggested && <Badge tone="brand">Suggested</Badge>}
            {fits === false && <Badge tone="warning">Needs More Memory</Badge>}
          </p>
          <p className="text-note text-ink-meta">
            {model.note} {model.download_gb} GB download; {needsLine(model)}. Good for{" "}
            {model.good_for.map((u) => USES[u] ?? u).join(", ")}.
          </p>
        </div>
        {active && installed ? (
          <Badge tone="positive">In Use</Badge>
        ) : installed ? (
          <Button variant="secondary" size="sm" disabled={disabled || !canUse} onClick={onUse}>
            Use
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled || downloading}
            onClick={onDownload}
          >
            {downloading ? "Downloading" : "Download"}
          </Button>
        )}
      </div>
      {pull && <PullLine pull={pull} />}
    </li>
  );
}

function PullLine({ pull }: { pull: PullStatus }) {
  if (pull.error) {
    return (
      <p role="alert" className="text-note text-danger">
        {pull.model}: {pull.error}
      </p>
    );
  }
  if (pull.done) {
    return <p className="text-note text-positive-ink">{pull.model} is downloaded.</p>;
  }
  const percent = pull.total ? Math.floor((pull.completed / pull.total) * 100) : 0;
  return (
    <div className="flex items-center gap-2" role="status">
      <ProgressBar
        className="flex-1"
        value={pull.total ? percent : undefined}
        label={`Downloading ${pull.model}`}
      />
      <span className="text-note text-ink-meta w-40 shrink-0 text-right">
        {pull.total ? `${formatBytes(pull.completed)} of ${formatBytes(pull.total)}` : pull.status}
      </span>
    </div>
  );
}

function CopyBlock({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <p className="text-note text-ink font-semibold">{label}</p>
      <pre className="bg-surface rounded-control text-note text-ink overflow-x-auto p-3 break-all whitespace-pre-wrap">
        {text}
      </pre>
      <Button
        variant="secondary"
        size="sm"
        className="self-start"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    </div>
  );
}
