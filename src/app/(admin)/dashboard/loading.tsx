export default function DashboardLoading() {
  return <div className="dashboard-page" aria-busy="true"><p className="eyebrow">PORTFOLIO</p><h1>대시보드 불러오는 중…</h1><div className="kpi-grid">{Array.from({ length: 6 }, (_, index) => <div className="kpi-card skeleton" key={index} />)}</div></div>;
}
