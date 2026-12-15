var HOT_RANK = {
  "replied": 1,
  "follow up 1": 2,
  "follow up 2": 3,
  "in discussion": 4,
  "booked": 5,
  "proposal sent": 6
};

var SOURCE_SHEET_NAMES = ["Main", "Feuille 1"];

function install() {
  var book = SpreadsheetApp.getActive();
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var handler = triggers[i].getHandlerFunction();
    if (handler === "syncHotLeads" || handler === "install" || handler === "onEdit") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger("syncHotLeads").forSpreadsheet(book).onEdit().create();
}

function syncHotLeads(e) {
  if (!e || !e.range) return;
  var sheet = e.range.getSheet();
  if (e.range.getRow() < 2) return;
  var descCol = columnByHeader_(sheet, "description");
  if (sheet.getName() === "Hot leads" && descCol && e.range.getColumn() === descCol && e.range.getNumColumns() === 1) {
    writeDescriptions_(e.source, sheet, e.range);
    return;
  }
  if (e.range.getNumRows() !== 1 || e.range.getNumColumns() !== 1) return;
  var statusCol = columnByHeader_(sheet, "status");
  if (!statusCol || e.range.getColumn() !== statusCol) return;
  var source = sourceSheet_(e.source);
  if (!source) return;
  if (sheet.getSheetId() === source.getSheetId()) {
    rebuildHot_(e.source);
    return;
  }
  if (sheet.getName() !== "Hot leads") return;
  var value = e.value;
  if (value === undefined || value === "") return;
  var sourceRow = sourceRowFrom_(sheet, e.range.getRow());
  if (!sourceRow) return;
  var sourceStatus = columnByHeader_(source, "status");
  if (!sourceStatus) return;
  var previous = String(source.getRange(sourceRow, sourceStatus).getValue() || "");
  var letter = columnLetter_(sourceStatus);
  var ref = formulaSheet_(source);
  if (String(value) === previous) {
    sheet.getRange(e.range.getRow(), statusCol).setFormula("=" + ref + "!" + letter + sourceRow);
    return;
  }
  source.getRange(sourceRow, sourceStatus).setValue(value);
  if (hotRank_(value)) {
    sheet.getRange(e.range.getRow(), statusCol).setFormula("=" + ref + "!" + letter + sourceRow);
    return;
  }
  var width = columnByHeader_(sheet, "source row");
  if (width > 1) sheet.getRange(e.range.getRow(), 1, 1, width).clearContent();
}

function writeDescriptions_(book, hot, range) {
  var source = sourceSheet_(book);
  if (!source) return;
  var sourceDesc = columnByHeader_(source, "description");
  if (!sourceDesc) return;
  var ref = formulaSheet_(source);
  var letter = columnLetter_(sourceDesc);
  var values = range.getValues();
  var start = range.getRow();
  var column = range.getColumn();
  for (var i = 0; i < values.length; i++) {
    var sourceRow = sourceRowFrom_(hot, start + i);
    if (!sourceRow) continue;
    source.getRange(sourceRow, sourceDesc).setValue(values[i][0]);
    hot.getRange(start + i, column).setFormula("=" + ref + "!" + letter + sourceRow);
  }
}

function rebuildHot_(book) {
  var source = sourceSheet_(book);
  var hot = book.getSheetByName("Hot leads");
  if (!source || !hot) return;
  var statusCol = columnByHeader_(source, "status");
  var width = columnByHeader_(hot, "source row") - 1;
  var sourceCol = width + 1;
  if (!statusCol || width < 1) return;
  var ref = formulaSheet_(source);
  var last = source.getLastRow();
  var hits = [];
  if (last >= 2) {
    var values = source.getRange(2, statusCol, last - 1, 1).getValues();
    for (var i = 0; i < values.length; i++) {
      var rank = hotRank_(values[i][0]);
      if (rank) hits.push({rank: rank, row: i + 2});
    }
  }
  hits.sort(function (a, b) { return a.rank - b.rank || a.row - b.row; });
  if (hot.getLastRow() > 1) hot.getRange(2, 1, hot.getLastRow() - 1, sourceCol).clearContent();
  if (!hits.length) return;
  var formulas = [];
  var sources = [];
  for (var h = 0; h < hits.length; h++) {
    var line = [];
    for (var c = 1; c <= width; c++) line.push("=" + ref + "!" + columnLetter_(c) + hits[h].row);
    formulas.push(line);
    sources.push([hits[h].row]);
  }
  hot.getRange(2, 1, formulas.length, width).setFormulas(formulas);
  hot.getRange(2, sourceCol, sources.length, 1).setValues(sources);
}

function sourceSheet_(book) {
  for (var i = 0; i < SOURCE_SHEET_NAMES.length; i++) {
    var sheet = book.getSheetByName(SOURCE_SHEET_NAMES[i]);
    if (sheet) return sheet;
  }
  return null;
}

function formulaSheet_(sheet) {
  var name = sheet.getName();
  if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return name;
  return "'" + name.replace(/'/g, "''") + "'";
}

function sourceRowFrom_(sheet, row) {
  var formula = sheet.getRange(row, 1).getFormula();
  var match = String(formula || "").match(/(\d+)\s*$/);
  if (match) return Number(match[1]);
  var sourceCol = columnByHeader_(sheet, "source row");
  if (!sourceCol) return 0;
  return Number(sheet.getRange(row, sourceCol).getValue());
}

function hotRank_(value) {
  var text = String(value || "").toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ").replace(/^\s+|\s+$/g, "");
  return HOT_RANK[text] || 0;
}

function columnByHeader_(sheet, name) {
  var headers = sheet.getRange(1, 1, 1, sheet.getMaxColumns()).getValues()[0];
  var wanted = String(name).toLowerCase();
  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i]).replace(/^\s+|\s+$/g, "").toLowerCase() === wanted) return i + 1;
  }
  return 0;
}

function columnLetter_(n) {
  var s = "";
  while (n > 0) {
    var m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}
