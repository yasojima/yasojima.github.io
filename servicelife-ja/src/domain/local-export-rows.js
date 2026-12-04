// Export only the same saved records used by the visible report. No lookups.
const intro = title => [['SUKIMAKUN 操作確認用の見本'], [title], ['出力範囲', '画面に表示中の保存済みデータ'], []];
const plain = parts => (parts || []).map(part => part.text).join('');
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
export const monthLabel = value => {
 const [month,year] = String(value).split(' '), n = months.indexOf(month)+1;
 return n ? (year ? year+'/'+String(n).padStart(2,'0') : n+'月') : value;
};
export const serviceNames = ['一般害虫駆除','トコジラミ駆除','害獣の捕獲・撤去','ネズミ駆除','シロアリ点検','蚊の駆除','シロアリ駆除','3か月ごとの定期メンテナンス'];

export function drilldownExportRows(model) {
 const sheet = intro(model.title);
 if (model.subtitle) sheet.push(['説明', model.subtitle]);
 if (model.count) sheet.push(['表示範囲', model.count]);
 if (model.columns.length) sheet.push(model.columns.slice());
 sheet.push(...model.rows.map(row => row.map(cell => cell.text)));
 if (!model.rows.length) sheet.push(['データなし', model.empty || '表示できる記録はありません。']);
 if (model.footnote) sheet.push([], ['注記', model.footnote]);
 return sheet;
}

export function staffExportRows(report) {
 const sheet = intro(report.title);
 // These are the captured report conditions, never unsaved edits in the form.
 for (const field of report.fields) {
  const value = field.type === 'checkbox' ? (field.checked ? 'はい' : 'いいえ') :
   field.type === 'select' ? (field.options.find(o => o.value === field.value)?.label || field.value) : field.value;
  sheet.push(['集計時の条件', field.label, value]);
 }
 if (report.kpis.length) sheet.push([], ['指標', '値'], ...report.kpis.map(k => [k.label, k.value]));
 for (const block of report.output) {
  if (block.type === 'heading') sheet.push([], [block.text]);
  else if (block.type === 'empty') sheet.push([], ['データなし', plain(block.parts)]);
  else if (block.type === 'table' || block.type === 'timesheet') {
   if (block.type === 'timesheet') sheet.push([], ['担当スタッフ', block.name], ['集計', plain(block.summary)]);
   // UI-only copy/edit columns are not data. Expand colspans to avoid shifting cells.
   const indices = block.heads.flatMap((head,i) => head && head !== 'コピー' ? [i] : []);
   sheet.push([], indices.map(i => block.heads[i]));
   for (const row of block.rows) {
    const cells = row.cells.flatMap(cell => [plain(cell.parts), ...Array(Math.max(0,(cell.span || 1)-1)).fill('')]);
    sheet.push(indices.map(i => cells[i] ?? ''));
   }
   if (!block.rows.length) sheet.push(['データなし']);
  } else if (block.type === 'legend') sheet.push([], ['注記', plain(block.parts)]);
 }
 return sheet;
}

export function biExportRows(data, tab) {
 const sheet = intro('経営分析 — '+tab.name);
 const revenue = tab.cards.some(([id]) => id === 'chartRevTrend');
 if (revenue) sheet.push(['指標','値'], ...data.kpis.map(row => row.slice()));
 for (const [id,title,subtitle] of tab.cards) {
  sheet.push([], [title]);
  if (subtitle) sheet.push(['説明',subtitle]);
  const chart = data.charts.find(c => c.id === id);
  const counts = id === 'chartRevService';
  sheet.push(['期間・区分','系列',counts ? '作業件数' : '値']);
  if (!chart) { sheet.push(['データ未収録','この集計のデータは確認版に含まれていません。','']); continue; }
  for (const series of chart.series) chart.labels.forEach((label,i) => {
   sheet.push([counts ? (serviceNames[i] || label) : monthLabel(label),
    id === 'chartRevYoY' ? series.name : counts ? '作業件数' : id === 'chartAvgTicket' ? '平均取引額' : '入金額',
    series.values[i] ?? '']);
  });
 }
 if (revenue) sheet.push([], ['売上上位の顧客'], ['お客様','種類','売上'], ...data.topCustomers.map(row => row.slice()));
 return sheet;
}
