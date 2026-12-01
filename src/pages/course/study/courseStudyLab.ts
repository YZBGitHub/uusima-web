export interface ParsedCourseCsv {
  headers: string[];
  rows: string[][];
}

export interface CourseLabResult {
  headers: string[];
  totalRows: number;
  validRows: number;
  removedRows: number;
  missingValues: number;
  missingLabels: number;
  sum: number;
  mean: number;
  min: number;
  max: number;
  records: { label: string; value: number }[];
  groups: { label: string; total: number; count: number; average: number }[];
}

const MAX_ROWS = 500;
const MAX_COLUMNS = 20;

/** Parse the small CSV datasets used by the browser lab, including quoted commas and newlines. */
export function parseCourseCsv(source: string): ParsedCourseCsv {
  if (!source.trim()) throw new Error('请先输入 CSV 数据。');
  if (source.length > 50_000) throw new Error('示例实验最多支持 50000 个字符，请缩小数据范围。');
  const text = source.replace(/^\uFEFF/, '');
  const table: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let afterQuote = false;
  const finishField = () => {
    row.push(field.trim());
    if (row.length > MAX_COLUMNS) throw new Error(`CSV 最多支持 ${MAX_COLUMNS} 列。`);
    field = '';
    afterQuote = false;
  };
  const finishRow = () => {
    finishField();
    if (row.some(cell => cell !== '')) table.push(row);
    if (table.length > MAX_ROWS + 1) throw new Error(`CSV 最多支持 ${MAX_ROWS} 行数据。`);
    row = [];
  };
  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    if (inQuotes) {
      if (character === '"') {
        if (text[index + 1] === '"') { field += '"'; index++; }
        else { inQuotes = false; afterQuote = true; }
      } else field += character;
      continue;
    }
    if (character === ',') { finishField(); continue; }
    if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index++;
      finishRow();
      continue;
    }
    if (afterQuote) {
      if (character === ' ' || character === '\t') continue;
      throw new Error('引号结束后只能出现分隔符或换行，请检查 CSV 格式。');
    }
    if (character === '"') {
      if (field.trim()) throw new Error('CSV 字段中的引号需要成对包围整个字段。');
      field = '';
      inQuotes = true;
    } else field += character;
  }
  if (inQuotes) throw new Error('CSV 中有未闭合的引号，请检查数据。');
  if (field || row.length || afterQuote) finishRow();
  const [headers, ...rows] = table;
  if (!headers?.length || headers.some(header => !header)) throw new Error('CSV 首行必须包含非空列名。');
  if (new Set(headers).size !== headers.length) throw new Error('CSV 列名不能重复。');
  if (!rows.length) throw new Error('请在列名之后输入至少一行数据。');
  rows.forEach((record, index) => {
    if (record.length !== headers.length) throw new Error(`第 ${index + 2} 行的列数与表头不一致，请检查逗号和引号。`);
  });
  return { headers, rows };
}

/** Run real local data cleaning, summary statistics and grouped sums; no user code is executed. */
export function analyzeCourseCsv(source: string, labelColumn: string, valueColumn: string): CourseLabResult {
  const parsed = parseCourseCsv(source);
  const labelIndex = parsed.headers.indexOf(labelColumn.trim());
  const valueIndex = parsed.headers.indexOf(valueColumn.trim());
  if (labelIndex < 0) throw new Error(`找不到分类列“${labelColumn}”，请检查 CSV 表头。`);
  if (valueIndex < 0) throw new Error(`找不到数值列“${valueColumn}”，请检查 CSV 表头。`);
  if (labelIndex === valueIndex) throw new Error('分类列和数值列应选择不同列。');
  const records: CourseLabResult['records'] = [];
  let missingValues = 0;
  let missingLabels = 0;
  parsed.rows.forEach((row, index) => {
    const label = row[labelIndex];
    const raw = row[valueIndex];
    if (!label) missingLabels++;
    if (!raw) missingValues++;
    if (!label || !raw) return;
    if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(raw) || !Number.isFinite(Number(raw))) {
      throw new Error(`第 ${index + 2} 行“${valueColumn}”的值“${raw.slice(0, 30)}”不是有限数值，请修正后运行。`);
    }
    records.push({ label, value: Number(raw) });
  });
  if (!records.length) throw new Error('清洗后没有有效数据，请至少保留一行分类和数值均完整的数据。');
  const sum = records.reduce((total, record) => total + record.value, 0);
  if (!Number.isFinite(sum)) throw new Error('计算结果超出可处理的数值范围，请减小输入数值。');
  const grouped = new Map<string, { total: number; count: number }>();
  records.forEach(record => {
    const group = grouped.get(record.label) || { total: 0, count: 0 };
    grouped.set(record.label, { total: group.total + record.value, count: group.count + 1 });
  });
  const groups = Array.from(grouped, ([label, group]) => ({ label, ...group, average: group.total / group.count }));
  if (groups.some(group => !Number.isFinite(group.total))) throw new Error('分组结果超出可处理的数值范围。');
  return {
    headers: parsed.headers,
    totalRows: parsed.rows.length,
    validRows: records.length,
    removedRows: parsed.rows.length - records.length,
    missingValues,
    missingLabels,
    sum,
    mean: sum / records.length,
    min: Math.min(...records.map(record => record.value)),
    max: Math.max(...records.map(record => record.value)),
    records,
    groups,
  };
}

export function courseLabResultsCsv(result: CourseLabResult): string {
  const cell = (value: string | number) => {
    const text = String(value);
    // Prevent spreadsheet formula interpretation when exporting a user-edited category label.
    const escaped = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
    return `"${escaped.replace(/"/g, '""')}"`;
  };
  return ['category,total,count,average', ...result.groups.map(group => [group.label, group.total, group.count, group.average].map(cell).join(','))].join('\r\n');
}
