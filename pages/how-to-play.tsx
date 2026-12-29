import SearchHead from "../components/SearchHead";
export default function Guide(){
  return <>
    <SearchHead path="/how-to-play" title="How to Play Dentle | Dental Wordle Rules and Scoring" description="Learn how Dentle works, what each clue means, how to enter dental diagnoses and how to share your six-guess score without revealing the answer."/>
    <main className="learnMore handbook">
      <a className="guideBrand" href="/"><img src="/dentle.svg" alt="" width="34" height="34"/>Dentle</a>
      <h1>How to play Dentle</h1>
      <p>If you’ve played Wordle, the six tries will feel familiar. In Dentle, your guess is a diagnosis. A missed guess gives you a new fact about the case instead of a hint about spelling.</p>
      <h2>Start with one board</h2>
      <p>Choose “Play today’s cases” and select a board. Press Next to open it. Read the short case and the first clue before you type. Look for the main problem and how it has changed over time.</p>
      <h2>Enter your diagnosis</h2>
      <p>Start typing in the diagnosis box. Choose a suggestion or enter the term yourself. Submit one diagnosis at a time. The game checks the case’s answer and accepted alternative names. A treatment or procedure is a different kind of answer.</p>
      <h2>Use your next clue</h2>
      <p>After a miss, ask which possible explanation the new clue makes less likely. If it changes nothing, look again at the timing and location in the original prompt before guessing again.</p>
      <h2>Read your score</h2>
      <div className="scoreExample" aria-label="Two misses and a correct third guess"><span>×</span><span>×</span><span>✓</span><span>·</span><span>·</span><span>·</span></div>
      <p>A score of <strong>3/6</strong> means you solved the case on the third try. <strong>X/6</strong> means you used all six guesses without matching the answer. Either way, you can read the explanation and compare other possible diagnoses.</p>
      <h2>What if my answer should count?</h2>
      <p>Use “Flag this case” on the result screen. Include the term you tried and the clue that supports it. Keep real patient information out of reports.</p>
      <p>Playing together? Try the <a href="/dental-student-practice">five-minute study partner exercise</a>.</p>
      <a className="guidePlay" href="/">Play Dentle →</a>
      <p className="disclaimer">Dentle is an educational game. Use fictional cases only and check disputed answers with a qualified instructor.</p>
    </main>
  </>;
}
