// 只整理展示，不修改回执、发现状态、筛选规则或模型结果。
const RESULT_UI = Object.freeze({
  realReviews(records) {
    const seen = new Set();
    return (records || []).filter(r => !r.isSample && r.aiUsed && r.result?.validation?.ok !== false)
      .slice().sort((a,b) => String(b.startedAt).localeCompare(String(a.startedAt)))
      .filter(r => {
        const paths = (r.input?.origin || []).map(o=>o.path).filter(Boolean).sort();
        const key = paths.length ? paths.join('\n') : [r.input?.before,r.input?.after,r.input?.material].join('\n');
        if(seen.has(key)) return false;
        seen.add(key); return true;
      });
  },
  title(record) {
    const title = record.result?.findings?.[0]?.title || record.result?.changeSummary || '查看本次核对结果';
    if (/未完成|未提交|没有提交/.test(title) && (record.result?.findings || []).some(f => (f.uncertainties || []).some(u => /无法确认|待核实|未找到.*凭据|不清楚/.test(u)))) {
      return '核实提交凭据和交付准备情况';
    }
    return title;
  },
  liveCases(cases,sources) {
    return (cases || []).filter(c=>this.cardGroup({sourceId:c.sourceId,sourceUrl:c.evidence?.url,question:c.title},sources)!=='demo');
  },
  cardGroup(card,sources) {
    const source = (sources || []).find(s=>s.id===card.sourceId);
    const mode = source?.mode || card.sourceMode;
    if(mode==='demo' || mode==='test' || /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/)/i.test(card.sourceUrl || '')) return 'demo';
    if(card.status==='superseded') return 'history';
    if(/喜报|获奖|获批|立项|获得.*奖|取得.*成绩/.test(card.question || '')) return 'news';
    return 'notice';
  },
  cardAction(card,sources) {
    return this.cardGroup(card,sources)==='news' ? '这是资讯报道，未确认有可报名入口' : card.action || '';
  },
});
