import SearchHead from "../components/SearchHead";
export default function Guide(){
  return <>
    <SearchHead path="/dental-student-practice" title="Dental Diagnosis Practice for Students | Dentle" description="Use a daily Dentle case for a five-minute dental school study session. Compare possible diagnoses, review missed clues and challenge a classmate."/>
    <main className="learnMore handbook">
      <a className="guideBrand" href="/"><img src="/dentle.svg" alt="" width="34" height="34"/>Dentle</a>
      <h1>Dental diagnosis practice for two</h1>
      <p>Use one Dentle board as a five-minute exercise with a classmate. One person plays. The other listens for the reasoning behind each guess. Switch roles for the next board.</p>
      <h2>Minute 1 · Read independently</h2>
      <p>Read the same opening case. Before either of you speaks, each pick two possible diagnoses and identify one detail that could separate them. Keep your answers hidden from each other.</p>
      <h2>Minutes 2–3 · Predict the next clue</h2>
      <p>The player explains their first choice and enters it. Before reading a new clue aloud, the listener asks what finding would change that choice. Compare the prediction with the actual clue.</p>
      <h2>Minute 4 · Compare explanations</h2>
      <p>Once you finish, compare the game’s explanation with your initial guesses. Use the other possible diagnoses on the result screen to identify a plausible alternative. If the clues don’t distinguish between the two, flag the case for review.</p>
      <h2>Minute 5 · Recall without the screen</h2>
      <p>Close the result and finish these three sentences from memory.</p>
      <blockquote>I first considered ___ because ___.<br/>The clue that changed my mind was ___.<br/>I would still want to know ___.</blockquote>
      <h2>Studying remotely?</h2>
      <p>Use “Copy challenge without spoilers” after finishing a board. Send it to your study group the same day. Compare reasoning after everyone has submitted a guess. Keep the answer out of the group chat until then.</p>
      <p>First time playing? Read the <a href="/how-to-play">Dentle rules and scoring guide</a>.</p>
      <a className="guidePlay" href="/">Play Dentle →</a>
      <p className="disclaimer">Dentle is an educational game. Use fictional cases only and check disputed answers with a qualified instructor.</p>
    </main>
  </>;
}
