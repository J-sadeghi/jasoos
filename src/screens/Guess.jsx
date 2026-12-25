import { Button } from '../components/Button.jsx';
import { useArmed } from '../hooks/useArmed.js';

/** The caught spy says a guess out loud; the word is shown; the group taps Correct or Wrong. */
export function Guess({ t, game: g, nameOf, onShow, onJudge }) {
  const armed = useArmed(g.wordShown ? 'judge' : 'say');
  return (
    <main className="screen" data-testid="guess">
      <div className="with-exit muted" style={{ fontSize: 14 }}>{t.spyCaught}</div>
      <div className="center">
        <h1 className="h-title guess-title">{nameOf(g.guessPlayer)}{t.listSep}{t.guessQ}</h1>
        {!g.wordShown ? (
          <p className="guess-help" key="say">{t.guessSay}<br />{t.guessHelp}</p>
        ) : (
          <div className="shown" key="judge" style={{ gap: 18 }}>
            <div className="card word-card" style={{ margin: 0 }}>
              <small>{t.secretWord}</small>
              <b data-testid="guess-word">{g.word}</b>
            </div>
            <p className="guess-help">{t.guessJudge}</p>
          </div>
        )}
      </div>
      {!g.wordShown ? (
        <Button key="show" onClick={onShow} disabled={!armed} data-testid="show-word">{t.showWord}</Button>
      ) : (
        <div className="btn-row even" key="judge">
          <Button className="btn-right" onClick={() => onJudge(true)} disabled={!armed} data-testid="guess-right">{t.guessRight}</Button>
          <Button className="btn-wrong" onClick={() => onJudge(false)} disabled={!armed} data-testid="guess-wrong">{t.guessWrong}</Button>
        </div>
      )}
    </main>
  );
}
