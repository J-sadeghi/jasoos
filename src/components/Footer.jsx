import { VERSION } from '../config.js';
import { formatNum } from '../i18n/index.js';

export const versionText = (t) => `${t.versionWord} ${formatNum(t, VERSION)}`;

export function Footer({ t }) {
  return (
    <div className="footer">
      {t.credit && <><span data-testid="credit">{t.credit}</span><span>·</span></>}
      <span>{versionText(t)}</span>
    </div>
  );
}
