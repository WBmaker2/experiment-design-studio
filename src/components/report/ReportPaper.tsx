import type { DesignSession, ExperimentTemplate } from '../../types';
import { formatDate } from '../../lib/utils';
import { Logo } from '../Logo';
import { Icon } from '../Icon';
import { GraphPanel } from '../lab/GraphPanel';
import { DataTable } from '../lab/DataTable';
import { RankBadge } from '../ui/Badges';
import { ApprovalStamp } from '../notebook/ApprovalStamp';
import { GRADE_LABEL, DIFFICULTY_LABEL } from '../../data/studio';

function SectionHeader({ number, title }: { number: string; title: string }) {
  return (
    <h2 className="report-section__title">
      <span className="report-section__num mono">{number}</span>
      <span>{title}</span>
    </h2>
  );
}

export function ReportPaper({
  session,
  template,
  classroomName,
}: {
  session: DesignSession;
  template: ExperimentTemplate;
  classroomName: string;
}) {
  const report = session.report;
  if (!report) return null;
  const checkedCount = session.design.safety.checklist.filter((item) => item.checked).length;
  const rank = session.rank;

  return (
    <article className="report-paper" aria-labelledby="report-title">
      <header className="report-paper__head">
        <div className="report-paper__topline">
          <div className="report-paper__brand">
            <Logo compact />
            <span className="report-paper__doc-type">실험 보고서</span>
          </div>
          <span className="report-paper__date mono">{formatDate(report.createdAt)}</span>
        </div>
        <div className="report-paper__rule" aria-hidden="true" />
        <div className="report-paper__title-row">
          <div>
            <p className="report-paper__eyebrow">
              {GRADE_LABEL[template.gradeBand]} 과학 · {DIFFICULTY_LABEL[template.difficulty]} 과정
            </p>
            <h1 id="report-title">{report.title}</h1>
          </div>
          {rank && <RankBadge rank={rank} size="md" />}
        </div>
        <dl className="report-paper__byline">
          <div>
            <dt>연구원</dt>
            <dd>{session.studentLabel}</dd>
          </div>
          <div>
            <dt>학급</dt>
            <dd>{classroomName}</dd>
          </div>
          <div>
            <dt>실험 방식</dt>
            <dd>{session.actualData ? '시뮬레이션 + 실제 측정' : '시뮬레이션'}</dd>
          </div>
          <div>
            <dt>안전 점검</dt>
            <dd>
              {checkedCount}/{session.design.safety.checklist.length} 확인
            </dd>
          </div>
        </dl>
      </header>

      <section className="report-section" aria-labelledby="report-question">
        <SectionHeader number="01" title="질문" />
        <p id="report-question" className="report-question">
          {report.question}
        </p>
      </section>

      <section className="report-section" aria-labelledby="report-hypothesis">
        <SectionHeader number="02" title="가설" />
        <p id="report-hypothesis" className="report-hypothesis">
          {report.hypothesis}
        </p>
      </section>

      <section className="report-section" aria-labelledby="report-variables">
        <SectionHeader number="03" title="변인" />
        <dl id="report-variables" className="report-variables">
          <div>
            <dt>독립변인</dt>
            <dd>{report.variables.independent}</dd>
          </div>
          <div>
            <dt>종속변인</dt>
            <dd>{report.variables.dependent}</dd>
          </div>
          <div>
            <dt>통제변인</dt>
            <dd>
              <ul className="report-inline-list">
                {report.variables.controlled.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
      </section>

      <section className="report-section" aria-labelledby="report-materials">
        <SectionHeader number="04" title="재료" />
        <ul id="report-materials" className="report-chips">
          {report.materials.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="report-section" aria-labelledby="report-procedure">
        <SectionHeader number="05" title="절차" />
        <ol id="report-procedure" className="report-procedure">
          {report.procedure.map((item, index) => (
            <li key={index}>
              <span className="report-procedure__num mono">{index + 1}</span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="report-section" aria-labelledby="report-data">
        <SectionHeader number="06" title="데이터" />
        <div id="report-data" className="report-data">
          <DataTable
            conditions={report.data}
            unit={report.unit}
            caption={`조건별 ${report.unit} 측정값과 평균`}
            captionVisible={false}
            dense
          />
          <GraphPanel
            conditions={report.data}
            unit={report.unit}
            graphType={report.graphType}
            metricLabel={template.simulation.dependent.name}
            title="시뮬레이션 조건별 평균"
            caption={`${report.unit} 단위 · ${report.data.length}개 조건`}
          />
          {session.actualData && (
            <div className="report-actual-data">
              <div className="report-actual-data__head">
                <span className="report-actual-data__label">
                  <Icon name="check" size={13} /> 실제 실험 데이터
                </span>
                <span className="report-actual-data__note">
                  교사 승인 후 학생이 직접 입력한 값
                </span>
              </div>
              <DataTable
                conditions={session.actualData.conditions}
                unit={session.actualData.unit}
                caption={`보고서에 기록된 실제 실험 ${session.actualData.conditions.length}개 조건의 측정값과 평균`}
                dense
              />
              <GraphPanel
                conditions={session.actualData.conditions}
                unit={session.actualData.unit}
                graphType={report.graphType}
                metricLabel={`${template.simulation.dependent.name} (실제)`}
                title="실제 측정값"
                caption={`${session.actualData.unit} 단위 · 실제 실험`}
              />
              {session.actualData.note && (
                <p className="report-actual-data__memo">{session.actualData.note}</p>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="report-section report-section--cer" aria-labelledby="report-cer">
        <SectionHeader number="07" title="결론 · 주장-근거-추론" />
        <div id="report-cer" className="report-cer">
          <div>
            <h3>주장</h3>
            <p>{report.claim}</p>
          </div>
          <div>
            <h3>근거</h3>
            <p>{report.evidence}</p>
          </div>
          <div>
            <h3>추론</h3>
            <p>{report.reasoning}</p>
          </div>
        </div>
      </section>

      <section className="report-section" aria-labelledby="report-reflection">
        <SectionHeader number="08" title="성찰" />
        <p id="report-reflection" className="report-reflection">
          {report.reflection || '\u00A0'}
        </p>
      </section>

      <section className="report-section" aria-labelledby="report-safety">
        <SectionHeader number="09" title="안전" />
        <p id="report-safety" className="report-safety">
          {session.design.safety.note || '모든 안전 수칙을 확인하고 실험을 진행했어요.'}
        </p>
      </section>

      <footer className="report-paper__foot">
        <div className="report-paper__signature">
          <span>실험설계 스튜디오</span>
          <span className="report-signature-line">
            <span className="sr-only">연구원 서명</span>
          </span>
          <span className="report-signature-label">연구원 서명</span>
        </div>
        <div className="report-paper__stamps">
          <ApprovalStamp kind="report" date={report.createdAt} />
          {session.teacherApproved && <ApprovalStamp kind="real" date={session.updatedAt} />}
        </div>
      </footer>
    </article>
  );
}
