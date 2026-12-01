import { Link } from 'react-router-dom';
import { useStudio } from '../../context/StudioContext';
import { LogoLink } from '../Logo';
import { UpdateLogButton } from './UpdateLogButton';
import { Icon } from '../Icon';

export function FontScaleControl({ idPrefix = 'font-scale' }: { idPrefix?: string }) {
  const { fontScale, setFontScale } = useStudio();
  return (
    <div className="font-scale">
      <label htmlFor={`${idPrefix}-select`} className="font-scale__label">
        <span aria-hidden="true" className="font-scale__glyph">
          가
        </span>
        글자 크기
      </label>
      <select
        id={`${idPrefix}-select`}
        className="font-scale__select"
        aria-label="글자 크기"
        value={fontScale}
        onChange={(event) => setFontScale(Number(event.target.value) as 100 | 115 | 130)}
      >
        <option value={100}>기본</option>
        <option value={115}>크게</option>
        <option value={130}>아주 크게</option>
      </select>
    </div>
  );
}

export function AppFooter({ showUpdate = true }: { showUpdate?: boolean }) {
  const { mode } = useStudio();
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <LogoLink compact />
          <p>초등 과학 실험 설계 수업을 위한 실험 노트.</p>
        </div>
        <div className="footer-meta">
          <p className="footer-note">
            <Icon name="shield" size={15} />
            {mode === 'server'
              ? '학급 기록은 스튜디오 서버에, 로그인 토큰은 이 브라우저에 저장돼요.'
              : '체험 데이터는 이 브라우저에만 저장되고 서버로 보내지 않아요.'}
          </p>
          <div className="footer-links">
            <Link to="/">홈</Link>
            <Link to="/join">학급 코드로 입장</Link>
            {showUpdate && <UpdateLogButton size="sm" />}
          </div>
        </div>
      </div>
    </footer>
  );
}
