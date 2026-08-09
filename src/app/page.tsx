export default function HomePage() {
  return (
    <main className="landing-shell">
      <section className="landing-card" aria-labelledby="page-title">
        <p className="eyebrow">PROP ANALYSIS</p>
        <h1 id="page-title">프랍 트레이딩 분석 Admin</h1>
        <p className="lead">
          Tradovate에서 직접 내보낸 Performance/Fills 데이터를 안전하게 적재하고,
          계좌와 프랍펌별 성과를 한곳에서 분석합니다.
        </p>
        <div className="safety-notice" role="note">
          조회·통계 전용 서비스입니다. Tradovate 로그인 정보와 실제 매매 기능을
          수집하거나 제공하지 않습니다.
        </div>
      </section>
    </main>
  );
}
