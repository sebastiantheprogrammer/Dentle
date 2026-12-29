import { useEffect, useMemo, useState } from "react";
import { discovery, experience, sourceForVisit } from "../lib/growth";
import SearchHead from "../components/SearchHead";
import type { DentalCase } from "../lib/cases";
import { cases } from "../lib/cases";
import { diagnoses, normalizeTerm, scoreTerm } from "../lib/diagnoses";

type Step = "intro" | "board" | "play";
type ApiDiagnosis = {
  name: string;
  aliases: string[];
  category: string;
};
type SubscribeState = "idle" | "saving" | "saved" | "error";
type ReportState = "idle" | "saving" | "saved" | "error";
type ReportReason =
  | "incorrect_diagnosis"
  | "radiograph_mismatch"
  | "inconsistent_clues"
  | "answer_should_be_accepted"
  | "wrong_image"
  | "too_easy"
  | "too_hard"
  | "other";
type PlayerStats = {
  gamesPlayed: number;
  wins: number;
  currentStreak: number;
  longestStreak: number;
  distribution: number[];
  completedBoards: Record<string, true>;
  winDates: string[];
};

const emptyPlayerStats: PlayerStats = {
  gamesPlayed: 0,
  wins: 0,
  currentStreak: 0,
  longestStreak: 0,
  distribution: [0, 0, 0, 0, 0, 0],
  completedBoards: {},
  winDates: []
};

const reportReasons: Array<{ value: ReportReason; label: string }> = [
  { value: "incorrect_diagnosis", label: "Incorrect diagnosis" },
  { value: "radiograph_mismatch", label: "Radiograph doesn't match the case" },
  { value: "inconsistent_clues", label: "Clues are inconsistent" },
  { value: "answer_should_be_accepted", label: "Answer should be accepted" },
  { value: "wrong_image", label: "Image is wrong" },
  { value: "too_easy", label: "Too easy" },
  { value: "too_hard", label: "Too hard" },
  { value: "other", label: "Other" }
];

function ToothIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M10.4 3.8c2.1 0 3.5 1.1 5.6 1.1s3.5-1.1 5.6-1.1c3.9 0 6.5 3.2 6 7.6-.3 2.6-1.4 4.6-2.5 6.5-1 1.8-1.4 3.7-1.8 5.8-.5 2.6-1.3 5.5-3.3 5.5-1.5 0-1.9-2.2-2.4-4.6-.4-1.9-.7-3.4-1.6-3.4s-1.2 1.5-1.6 3.4c-.5 2.4-.9 4.6-2.4 4.6-2 0-2.8-2.9-3.3-5.5-.4-2.1-.8-4-1.8-5.8-1.1-1.9-2.2-3.9-2.5-6.5-.5-4.4 2.1-7.6 6-7.6Z" />
    </svg>
  );
}

function allAnswerTerms() {
  return [
    ...diagnoses.flatMap((diagnosis) => [diagnosis.name, ...diagnosis.aliases]),
    ...cases.flatMap((dentalCase) => [dentalCase.answer, ...dentalCase.aliases, ...dentalCase.differentials])
  ];
}

function getSuggestions(query: string) {
  if (!query.trim()) return [];
  return [...new Set(allAnswerTerms())]
    .map((term) => ({ term, score: scoreTerm(query, term) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.term.localeCompare(b.term))
    .slice(0, 6)
    .map((item) => item.term);
}

function isCorrectAnswer(query: string, dentalCase: DentalCase) {
  const normalizedQuery = normalizeTerm(query);
  return [dentalCase.answer, ...dentalCase.aliases].map(normalizeTerm).includes(normalizedQuery);
}

function visitorId() {
  if (typeof window === "undefined") return "";
  const existing = window.localStorage.getItem("dentle_visitor_id");
  if (existing) return existing;
  const created = crypto.randomUUID();
  window.localStorage.setItem("dentle_visitor_id", created);
  return created;
}

function trackEvent(eventType: string, dentalCase?: DentalCase, extra: Record<string, unknown> = {}) {
  if (typeof window === "undefined") return;

  return fetch("/api/events", {
    keepalive: true,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      eventType,
      visitorId: visitorId(),
      boardId: dentalCase?.id,
      boardMode: dentalCase?.mode,
      boardCategory: dentalCase?.category,
      ...extra
    })
  }).then(async response => response.ok && (await response.json()).tracked === true).catch(() => false);
}

function dateBefore(date: string) {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() - 1);
  return value.toISOString().slice(0, 10);
}

function calculateStreaks(winDates: string[]) {
  const dates = [...new Set(winDates)].sort();
  let longest = 0;
  let run = 0;
  let previous = "";

  dates.forEach((date) => {
    run = previous && dateBefore(date) === previous ? run + 1 : 1;
    longest = Math.max(longest, run);
    previous = date;
  });

  const today = new Date().toISOString().slice(0, 10);
  let current = 0;
  let cursor = dates.includes(today) ? today : dateBefore(today);
  const dateSet = new Set(dates);
  while (dateSet.has(cursor)) {
    current += 1;
    cursor = dateBefore(cursor);
  }

  return { current, longest };
}

function storePlayerStats(stats: PlayerStats) {
  window.localStorage.setItem("dentle_player_stats", JSON.stringify(stats));
}

function normalizePlayerStats(value: Partial<PlayerStats>): PlayerStats {
  const winDates = Array.isArray(value.winDates) ? value.winDates : [];
  const streaks = calculateStreaks(winDates);
  return {
    gamesPlayed: Number(value.gamesPlayed) || 0,
    wins: Number(value.wins) || 0,
    currentStreak: Number(value.currentStreak) || streaks.current,
    longestStreak: Math.max(Number(value.longestStreak) || 0, streaks.longest),
    distribution: Array.from({ length: 6 }, (_, index) => Number(value.distribution?.[index]) || 0),
    completedBoards: value.completedBoards || {},
    winDates
  };
}

function ResultTools({ board, score, position, day }: { board: DentalCase; score: string; position: number; day: string }) {
  const [message, setMessage] = useState("");
  const [question, setQuestion] = useState(2);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    try { setQuestion(Number(localStorage.getItem("dentle_poll_v1")) || 0); }
    catch { setQuestion(0); }
  }, []);

  async function copyChallenge() {
    const link = new URL("/", window.location.origin);
    link.searchParams.set("utm_source", "challenge");
    link.searchParams.set("case", String(position));
    link.searchParams.set("day", day);
    const challenge = "Dentle · " + day + " · " + score + "/6\nCan you solve today’s case? " + link.href;
    try {
      await navigator.clipboard.writeText(challenge);
      setMessage("Challenge copied. Paste it into your group chat.");
      trackEvent("challenge_copy", board);
    } catch { setMessage(challenge); }
  }

  async function answerPoll(answer: string) {
    setSaving(true);
    setFailed(false);
    try {
      const saved = await trackEvent(question === 0 ? "discovery_answer" : "experience_answer", board, { metadata: { answer } });
      if (!saved) throw new Error();
      setQuestion(question + 1);
      try { localStorage.setItem("dentle_poll_v1", String(question + 1)); } catch {}
    } catch { setFailed(true); }
    finally { setSaving(false); }
  }

  return (
    <div className="resultTools">
      <button className="ghostAction compact" type="button" onClick={copyChallenge}>Copy challenge without spoilers</button>
      <p role="status">{message}</p>
      {question < 2 && (
        <div role="group" aria-label="Optional player survey">
          <p>{question === 0 ? "How did you find Dentle?" : "What brought you here today?"} (optional)</p>
          <div className="pollActions">
            {(question === 0 ? discovery : experience).map(choice =>
              <button type="button" className="ghostAction compact" disabled={saving} key={choice} onClick={() => answerPoll(choice)}>{choice}</button>
            )}
          </div>
          {failed && <p role="alert">We couldn’t save your answer. Please try again.</p>}
        </div>
      )}
      <p><a href="mailto:hello@sebrium.com?subject=Dentle%20feedback&amp;body=I%20tried%20Dentle%20because%20...%0AThe%20part%20that%20helped%20or%20confused%20me%20was%20...%0AI%20am%20open%20to%20a%20short%20follow-up%20by%20email%20(yes%2Fno)%3A%20">Tell us about your last game by email</a>. Please leave out patient details.</p>
    </div>
  );
}

export default function Home() {
  const [step, setStep] = useState<Step>("intro");
  const [boardDay, setBoardDay] = useState("");
  const [dailyCases, setDailyCases] = useState<DentalCase[]>(cases);
  const [selectedId, setSelectedId] = useState(cases[0].id);
  const [guess, setGuess] = useState("");
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [apiSuggestions, setApiSuggestions] = useState<string[]>([]);
  const [attempts, setAttempts] = useState<("miss" | "hit")[]>([]);
  const [finished, setFinished] = useState(false);
  const [solved, setSolved] = useState(false);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [subscribeState, setSubscribeState] = useState<SubscribeState>("idle");
  const [subscribeError, setSubscribeError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason | "">("");
  const [reportDetails, setReportDetails] = useState("");
  const [reportState, setReportState] = useState<ReportState>("idle");
  const [reportMessage, setReportMessage] = useState("");
  const [playerStats, setPlayerStats] = useState<PlayerStats>(emptyPlayerStats);
  const selectedCase = dailyCases.find((dentalCase) => dentalCase.id === selectedId) || dailyCases[0] || cases[0];
  const localSuggestions = useMemo(() => getSuggestions(guess), [guess]);
  const suggestions = useMemo(() => [...new Set([...apiSuggestions, ...localSuggestions])].slice(0, 8), [apiSuggestions, localSuggestions]);
  const visibleClues = selectedCase.clues.slice(0, Math.min(attempts.filter((attempt) => attempt === "miss").length + 1, selectedCase.clues.length));

  useEffect(() => {
    const query = guess.trim();

    if (!query || !suggestionsOpen || finished) {
      setApiSuggestions([]);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/diagnoses?q=${encodeURIComponent(query)}`, {
          signal: controller.signal
        });
        if (!response.ok) return;
        const data = await response.json();
        const terms = ((data.results || []) as ApiDiagnosis[]).flatMap((diagnosis) => [
          diagnosis.name,
          ...(diagnosis.aliases || [])
        ]);
        setApiSuggestions([...new Set(terms)].slice(0, 8));
      } catch {
        if (!controller.signal.aborted) setApiSuggestions([]);
      }
    }, 120);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [guess, suggestionsOpen, finished]);

  useEffect(() => {
    let cancelled = false;

    async function loadToday() {
      try {
        const response = await fetch("/api/today");
        if (!response.ok) return;
        const data = await response.json();
        if (!cancelled && Array.isArray(data.cases) && data.cases.length) {
          setDailyCases(data.cases);
          setBoardDay(data.seed);
          const params = new URLSearchParams(window.location.search);
          const position = Number(params.get("case"));
          const match = params.get("day") === data.seed && Number.isInteger(position) && position > 0 && data.cases[position - 1];
          setSelectedId(match ? match.id : data.cases[0].id);
          if (match) setStep("play");
          resetGame();
        }
      } catch {
        // Keep static fallback cases.
      }
    }

    loadToday();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    trackEvent("page_view", undefined, { metadata: {
      source: sourceForVisit(window.location.search, document.referrer, window.location.hostname)
    } });
  }, []);

  useEffect(() => {
    let localStats = emptyPlayerStats;

    try {
      const saved = window.localStorage.getItem("dentle_player_stats");
      if (saved) {
        localStats = normalizePlayerStats(JSON.parse(saved) as Partial<PlayerStats>);
        setPlayerStats(localStats);
      }
    } catch {
      setPlayerStats(emptyPlayerStats);
    }

    const controller = new AbortController();
    fetch(`/api/player-stats?visitorId=${encodeURIComponent(visitorId())}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (!data.stats) return;
        const serverStats = normalizePlayerStats(data.stats);
        setPlayerStats(serverStats);
        storePlayerStats(serverStats);
      })
      .catch(() => {
        // Keep the local cache when Supabase or the network is unavailable.
      });

    return () => controller.abort();
  }, []);

  function chooseBoard(id: string) {
    const dentalCase = dailyCases.find((item) => item.id === id);
    trackEvent("board_select", dentalCase);
    setSelectedId(id);
    resetGame();
  }

  function resetGame() {
    setGuess("");
    setSuggestionsOpen(false);
    setApiSuggestions([]);
    setAttempts([]);
    setFinished(false);
    setSolved(false);
    setSubscribeOpen(false);
    setSubscribeState("idle");
    setReportOpen(false);
    setReportReason("");
    setReportDetails("");
    setReportState("idle");
    setReportMessage("");
  }

  function recordCompletedBoard(dentalCase: DentalCase, wasSolved: boolean, attemptNumber: number) {
    const today = new Date().toISOString().slice(0, 10);
    const completionKey = `${today}:${dentalCase.id}`;

    setPlayerStats((current) => {
      if (current.completedBoards[completionKey]) return current;

      const distribution = [...current.distribution];
      if (wasSolved && attemptNumber >= 1 && attemptNumber <= 6) {
        distribution[attemptNumber - 1] += 1;
      }

      const winDates = wasSolved ? [...new Set([...current.winDates, today])] : current.winDates;
      const streaks = calculateStreaks(winDates);
      const next: PlayerStats = {
        gamesPlayed: current.gamesPlayed + 1,
        wins: current.wins + (wasSolved ? 1 : 0),
        currentStreak: streaks.current,
        longestStreak: Math.max(current.longestStreak, streaks.longest),
        distribution,
        completedBoards: { ...current.completedBoards, [completionKey]: true },
        winDates
      };

      storePlayerStats(next);
      return next;
    });

    fetch("/api/player-stats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitorId: visitorId(),
        boardId: dentalCase.id,
        boardDate: today,
        solved: wasSolved,
        attemptNumber
      })
    })
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        if (!data.stats) return;
        const serverStats = normalizePlayerStats(data.stats);
        setPlayerStats(serverStats);
        storePlayerStats(serverStats);
      })
      .catch(() => {
        // The local update remains available offline.
      });
  }

  function promptForEmailAfterFourthGuess() {
    const todayKey = new Date().toISOString().slice(0, 10);
    if (
      window.localStorage.getItem("dentle_subscribed") !== "true" &&
      window.localStorage.getItem(`dentle_subscribe_dismissed_${todayKey}`) !== "true"
    ) {
      setSubscribeOpen(true);
      trackEvent("subscribe_prompt_view", selectedCase);
    }
  }

  function submitGuess() {
    setSuggestionsOpen(false);
    if (!guess.trim() || finished) return;
    const submittedGuess = guess.trim();
    const attemptNumber = attempts.length + 1;

    if (isCorrectAnswer(submittedGuess, selectedCase)) {
      trackEvent("guess_submit", selectedCase, {
        attemptNumber,
        isCorrect: true,
        metadata: { guess_text: submittedGuess.slice(0, 120) }
      });
      trackEvent("board_solved", selectedCase, { attemptNumber });
      recordCompletedBoard(selectedCase, true, attemptNumber);
      setAttempts((current) => [...current, "hit"]);
      setFinished(true);
      setSolved(true);
      setGuess("");
      setSuggestionsOpen(false);
      setApiSuggestions([]);
      if (attemptNumber === 4) promptForEmailAfterFourthGuess();
      return;
    }

    const nextAttempts = [...attempts, "miss"] as ("miss" | "hit")[];
    trackEvent("guess_submit", selectedCase, {
      attemptNumber: nextAttempts.length,
      isCorrect: false,
      metadata: { guess_text: submittedGuess.slice(0, 120) }
    });
    setAttempts(nextAttempts);
    setGuess("");
    setSuggestionsOpen(false);
    setApiSuggestions([]);
    if (nextAttempts.length === 4) promptForEmailAfterFourthGuess();

    if (nextAttempts.length >= 6) {
      trackEvent("board_failed", selectedCase, { attemptNumber: nextAttempts.length });
      recordCompletedBoard(selectedCase, false, nextAttempts.length);
      setFinished(true);
      setSolved(false);
    }
  }

  async function subscribe() {
    if (!email.trim()) return;
    setSubscribeState("saving");
    setSubscribeError("");

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          visitorId: visitorId(),
          boardId: selectedCase.id,
          boardMode: selectedCase.mode,
          boardCategory: selectedCase.category,
          caseTitle: selectedCase.title,
          casePrompt: selectedCase.prompt,
          caseAnswer: selectedCase.answer,
          caseExplanation: selectedCase.explanation,
          caseDifferentials: selectedCase.differentials
        })
      });
      const data = await response.json();
      if (!response.ok || !data.subscribed) throw new Error(data.error || "Subscription failed");
      window.localStorage.setItem("dentle_subscribed", "true");
      setSubscribeState("saved");
    } catch (error) {
      setSubscribeError(error instanceof Error ? error.message : "Could not subscribe yet.");
      setSubscribeState("error");
    }
  }

  function dismissSubscribe() {
    const todayKey = new Date().toISOString().slice(0, 10);
    window.localStorage.setItem(`dentle_subscribe_dismissed_${todayKey}`, "true");
    setSubscribeOpen(false);
    trackEvent("subscribe_prompt_dismiss", selectedCase);
  }

  function openSubscribe() {
    setSubscribeOpen(true);
    setSubscribeError("");
    trackEvent("subscribe_prompt_view", selectedCase);
  }

  async function submitCaseReport() {
    if (!reportReason || (reportReason === "other" && !reportDetails.trim())) return;
    setReportState("saving");
    setReportMessage("");

    try {
      const response = await fetch("/api/case-reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visitorId: visitorId(),
          caseId: selectedCase.id,
          boardDate: new Date().toISOString().slice(0, 10),
          reason: reportReason,
          details: reportDetails,
          caseSnapshot: {
            mode: selectedCase.mode,
            category: selectedCase.category,
            title: selectedCase.title,
            prompt: selectedCase.prompt,
            answer: selectedCase.answer,
            aliases: selectedCase.aliases,
            clues: selectedCase.clues
          }
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not submit report.");
      setReportState("saved");
      setReportMessage(data.message || "Thanks. Your report was submitted.");
    } catch (error) {
      setReportState("error");
      setReportMessage(error instanceof Error ? error.message : "Could not submit report.");
    }
  }

  return (
    <>
      <SearchHead path="/" title="Dentle – Wordle for Dentists | Daily Dental Diagnosis Game" description="Play Dentle, a free Wordle-style dental game for dentists and dental students. Pick a daily case, uncover clues and guess the diagnosis in six tries."/>
      <main className="screen">
        <header className="appHeader">
          <a className="brand" href="#" aria-label="Dentle home" onClick={(event) => { event.preventDefault(); setStep("intro"); }}>
            <span className="brandMark"><ToothIcon /></span>
            <span>Dentle</span>
          </a>
          <div className="stepPills" aria-label="Progress">
            <span className={step === "intro" ? "active" : ""}>How</span>
            <span className={step === "board" ? "active" : ""}>Board</span>
            <span className={step === "play" ? "active" : ""}>Play</span>
          </div>
        </header>

      {step === "intro" && (
        <section className="stage introStage" aria-labelledby="intro-title">
          <div className="introCopy">
            <h1 id="intro-title">Guess the dental diagnosis.</h1>
            <p>One case. Six tries. Each miss reveals a better clue.</p>
          </div>

          <div className="howCards">
            <article>
              <strong aria-hidden="true">👁️</strong>
              <h2>Look</h2>
              <p>Read the short case and review the clinical details.</p>
            </article>
            <article>
              <strong aria-hidden="true">⌨️</strong>
              <h2>Type</h2>
              <p>Start typing. The diagnosis list helps with spelling.</p>
            </article>
            <article>
              <strong aria-hidden="true">🎓</strong>
              <h2>Learn</h2>
              <p>After the board, see the answer and why it fits.</p>
            </article>
          </div>

          <button className="primaryAction" type="button" onClick={() => setStep("board")}>Play today’s cases</button>
        </section>
      )}

      {step === "board" && (
        <section className="stage" aria-labelledby="board-title">
          <div className="stageHeading">
            <p className="eyebrow">Choose a board</p>
            <h1 id="board-title">What do you want to diagnose?</h1>
          </div>

          <div className="boardGrid">
            {dailyCases.map((dentalCase) => (
              <button
                className={`boardCard${dentalCase.id === selectedId ? " selected" : ""}`}
                key={dentalCase.id}
                type="button"
                onClick={() => chooseBoard(dentalCase.id)}
              >
                <h2>{dentalCase.mode}</h2>
                <p>{dentalCase.category}</p>
              </button>
            ))}
          </div>

          <div className="footerActions">
            <button className="ghostAction" type="button" onClick={() => setStep("intro")}>Back</button>
            <button className="primaryAction" type="button" onClick={() => setStep("play")}>Next</button>
          </div>
        </section>
      )}

      {step === "play" && (
        <section className="stage playStage" aria-labelledby="case-title">
          <div className="caseTopbar">
            <button className="ghostAction compact" type="button" onClick={() => setStep("board")}>Boards</button>
            <span>{selectedCase.mode}</span>
            <span>{selectedCase.difficulty}</span>
          </div>

          <div className="caseLayout">
            <article className="gamePanel">
              <p className="eyebrow">{selectedCase.category}</p>
              <span className={`reviewBadge ${selectedCase.reviewStatus === "clinically_reviewed" ? "reviewed" : "pending"}`}>
                {selectedCase.reviewStatus === "clinically_reviewed"
                  ? "Clinically reviewed"
                  : "Community review pending"}
              </span>
              <h1 id="case-title">{selectedCase.title}</h1>
              <p className="prompt">{selectedCase.prompt}</p>

              <div className="attempts" aria-label="Attempts">
                {Array.from({ length: 6 }).map((_, index) => (
                  <span className={attempts[index] || ""} key={index} />
                ))}
              </div>

              <div className="attemptLegend" aria-label="Attempt color key">
                <span><i className="empty" /> unused</span>
                <span><i className="miss" /> wrong</span>
                <span><i className="hit" /> correct</span>
              </div>

              <div className="answerBox">
                <input
                  value={guess}
                  onChange={(event) => {
                    setGuess(event.target.value);
                    setSuggestionsOpen(true);
                  }}
                  onFocus={() => setSuggestionsOpen(true)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") submitGuess();
                    if (event.key === "Escape") setSuggestionsOpen(false);
                  }}
                  disabled={finished}
                  placeholder="Type a diagnosis"
                />
                {!!suggestions.length && suggestionsOpen && !finished && (
                  <div className="suggestions">
                    {suggestions.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setGuess(term);
                          setSuggestionsOpen(false);
                          setApiSuggestions([]);
                        }}
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button className="primaryAction submitAction" type="button" onClick={submitGuess} disabled={finished}>Submit</button>

              <div className="clues">
                {visibleClues.map((clue, index) => (
                  <div className="clue" key={clue}>
                    <strong>Clue {index + 1}</strong>
                    <p>{clue}</p>
                  </div>
                ))}
              </div>

              {finished && (
                <div className="result">
                  <p className="eyebrow">{solved ? "Correct" : "Answer"}</p>
                  <h2>{selectedCase.answer}</h2>
                  <p>{selectedCase.explanation}</p>
                  <div className="chips">
                    {selectedCase.differentials.map((term) => <span key={term}>{term}</span>)}
                  </div>
                  <ResultTools day={boardDay || new Date().toISOString().slice(0, 10)} position={dailyCases.indexOf(selectedCase) + 1} board={selectedCase} score={solved ? String(attempts.length) : "X"} />
                  {solved && (
                    <button className="primaryAction resultSubscribe" type="button" onClick={openSubscribe}>
                      Remind me tomorrow
                    </button>
                  )}
                  <button className="ghostAction" type="button" onClick={resetGame}>Play again</button>
                  <button className="flagCaseAction" type="button" onClick={() => setReportOpen(true)}>
                    Flag this case
                  </button>
                </div>
              )}
            </article>

            <section className="playerStats" aria-labelledby="player-stats-title">
              <h2 id="player-stats-title">Your Statistics</h2>
              <div className="playerStatGrid">
                <article>
                  <strong>{playerStats.gamesPlayed}</strong>
                  <span>Games played</span>
                </article>
                <article>
                  <strong>{playerStats.gamesPlayed ? Math.round((playerStats.wins / playerStats.gamesPlayed) * 100) : 0}%</strong>
                  <span>Win rate</span>
                </article>
                <article>
                  <strong>{playerStats.currentStreak}</strong>
                  <span>Current streak</span>
                </article>
                <article>
                  <strong>{playerStats.longestStreak}</strong>
                  <span>Longest streak</span>
                </article>
              </div>

              <div className="guessDistribution">
                <h3>Guess Distribution</h3>
                {playerStats.distribution.map((count, index) => {
                  const max = Math.max(1, ...playerStats.distribution);
                  const width = count ? Math.max(8, (count / max) * 100) : 0;
                  return (
                    <div className="distributionRow" key={index}>
                      <strong>{index + 1}</strong>
                      <div><span style={{ width: `${width}%` }}>{count || ""}</span></div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </section>
      )}
      {step === "intro" && <section className="learnMore" aria-labelledby="about-dentle">
        <h2 id="about-dentle">Looking for a Wordle for dentists?</h2>
        <p>Dentle is a free daily dental diagnosis game for dental students, dentists and anyone curious about dentistry. Instead of guessing letters, you work through a patient scenario. Each missed diagnosis reveals another clue.</p>
        <div className="learnLinks">
          <a href="/how-to-play"><strong>How to play Dentle →</strong><span>Choose a board, enter a guess and read your results.</span></a>
          <a href="/dental-student-practice"><strong>Practice with a study partner →</strong><span>Compare diagnoses and discuss the clue that changed your mind.</span></a>
        </div>
        <h3>Can I play more than one case a day?</h3>
        <p>Yes. Choose another board to try a different case. Each board gives you six guesses. You can play without creating an account.</p>
        <h3>Can I send a case without giving away the answer?</h3>
        <p>After finishing, use “Copy challenge without spoilers” to send your score and a link. Open the link the same day to play the same board.</p>
        <p className="disclaimer">Dentle is an independent educational game. It is unaffiliated with Wordle and The New York Times. Cases are for practice only. For personal dental concerns, contact a dental professional.</p>
      </section>}
      </main>
      {subscribeOpen && (
        <div className="modalOverlay" role="presentation">
          <section className="subscribeModal" role="dialog" aria-modal="true" aria-labelledby="subscribe-title">
            <button className="modalClose" type="button" onClick={dismissSubscribe} aria-label="Close">x</button>
            <p className="eyebrow">You solved it</p>
            <h2 id="subscribe-title">Get the full clinical explanation emailed to you.</h2>
            <p>We&apos;ll send this case breakdown now, plus one quick reminder when tomorrow&apos;s diagnosis board is live.</p>
            {subscribeState === "saved" ? (
              <div className="subscribeSuccess">You&apos;re on the list. Check your inbox for the case explanation. <a href="mailto:hello@sebrium.com?subject=Dentle%20player%20interview&amp;body=I%20am%20interested%20in%20a%20short%20email%20interview%20about%20Dentle.">Volunteer for a short email interview</a>.</div>
            ) : (
              <div className="subscribeForm">
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="Email for the explanation"
                  type="email"
                />
                <button className="primaryAction" type="button" onClick={subscribe} disabled={subscribeState === "saving"}>
                  {subscribeState === "saving" ? "Sending" : "Send it"}
                </button>
              </div>
            )}
            {subscribeState === "error" && <p className="formError">{subscribeError || "Could not subscribe yet."}</p>}
          </section>
        </div>
      )}
      {reportOpen && (
        <div className="modalOverlay" role="presentation">
          <section className="reportModal" role="dialog" aria-modal="true" aria-labelledby="report-title">
            <button className="modalClose" type="button" onClick={() => setReportOpen(false)} aria-label="Close">x</button>
            <p className="eyebrow">Case feedback</p>
            <h2 id="report-title">Flag this case</h2>
            <p>Tell us what needs review. Reports help remove inaccurate cases quickly.</p>

            {reportState === "saved" ? (
              <div className="subscribeSuccess">{reportMessage}</div>
            ) : (
              <>
                <div className="reportReasons">
                  {reportReasons.map((reason) => (
                    <label key={reason.value}>
                      <input
                        type="radio"
                        name="report-reason"
                        value={reason.value}
                        checked={reportReason === reason.value}
                        onChange={() => setReportReason(reason.value)}
                      />
                      <span>{reason.label}</span>
                    </label>
                  ))}
                </div>
                {reportReason === "other" && (
                  <textarea
                    value={reportDetails}
                    onChange={(event) => setReportDetails(event.target.value)}
                    maxLength={1000}
                    placeholder="Describe what seems wrong"
                  />
                )}
                <button
                  className="primaryAction reportSubmit"
                  type="button"
                  onClick={submitCaseReport}
                  disabled={!reportReason || reportState === "saving" || (reportReason === "other" && !reportDetails.trim())}
                >
                  {reportState === "saving" ? "Submitting" : "Submit report"}
                </button>
              </>
            )}
            {reportState === "error" && <p className="formError">{reportMessage}</p>}
          </section>
        </div>
      )}
    </>
  );
}
