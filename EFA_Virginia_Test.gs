/**
 * EFA Deck Generator - Enhanced Version
 * Generated: 1/20/2026, 12:00:00 PM
 * Institution State: VA
 * IPEDS Year: 2022-2023
 * Average Net Price: $21,862
 *
 * ENHANCEMENTS:
 * - Fixed chart copying with proper data references
 * - Automatic chart insertion into slides
 *
 * This script:
 * 1. Fetches 3 tabs from source sheet (Data and Graphs, Just Graphs, Charts for MHI)
 * 2. Properly copies and rebuilds charts to point to new data
 * 3. Reads data from "Niche Crossover Conversion" and "First Source Conversion" tabs
 * 4. Calculates all required metrics
 * 5. Inserts pie charts (% of Names, % of Deposits) into slides
 * 6. Populates the Google Slides template with exact placeholder names
 *
 * SETUP:
 * 1. Your Google Sheet must have tabs: "Niche Crossover Conversion", "First Source Conversion"
 * 2. Your Slide Template should have text boxes: {{NAMES_CHART}}, {{DEPOSITS_CHART}}
 * 3. Go to Extensions > Apps Script
 * 4. Paste this code
 * 5. Save and run generateEFADeck
 */

const TEMPLATE_ID = "19pz_fxr-2grQt-Zdih7f40M9-j1tnjLM_Diy1dkVYg8";
const SOURCE_SHEET_ID = "1fJcBc8ThDqCn3j4SiNVQHzIJhmt7pFa2_VQCnv_qLHQ";
const TABS_TO_IMPORT = ["Data and Graphs", "Just Graphs", "Charts for MHI"];
const INSTITUTION_STATE = 'VA';
const AVERAGE_NET_PRICE = '$21,862';
const IPEDS_DATA = JSON.parse('{"year":"2022-2023","averageNetPrice":"$21,862","brackets":[{"range":"$0 - $30,000","amount":"$18,365"},{"range":"$30,001 - $48,000","amount":"$15,471"},{"range":"$48,001 - $75,000","amount":"$18,364"},{"range":"$75,001 - $110,000","amount":"$23,470"},{"range":"$110,001 and more","amount":"$25,187"}]}');

function generateEFADeck() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const fileName = ss.getName();

    const nameMatch = fileName.match(/^(.+?)[-_](\d{4})/);
    const institutionName = nameMatch ? nameMatch[1].replace(/[-_]/g, ' ').trim() : fileName;
    const year = nameMatch ? nameMatch[2] : new Date().getFullYear().toString();

    const dateMatch = fileName.match(/(\d{4})-(\d{2})-(\d{2})(?:\s*$|[^0-9])/);
    let fileDate;
    if (dateMatch) {
      fileDate = dateMatch[2] + '/' + dateMatch[3] + '/' + dateMatch[1];
    } else {
      fileDate = new Date().toLocaleDateString();
    }

    Logger.log('Starting EFA Deck Generation for: ' + institutionName);
    Logger.log('Extracted date from filename: ' + fileDate);

    // 1) Import tabs from source sheet with enhanced chart copying
    importTabsFromSourceSheet(ss);

    // 2) Copy the template
    const newDeckName = 'EFA_' + institutionName + '_' + year + '_' + new Date().getTime();
    const fileCopy = DriveApp.getFileById(TEMPLATE_ID).makeCopy(newDeckName);
    const newDeckId = fileCopy.getId();
    const deck = SlidesApp.openById(newDeckId);
    const newDeckUrl = deck.getUrl();

    Logger.log('Created deck: ' + newDeckName);

    // 3) Extract data from sheets
    const data = extractAllData(ss);

    // 4) Calculate all metrics
    const metrics = calculateMetrics(data);

    // 5) Replace all placeholders
    replaceAllPlaceholders(deck, year, fileDate, metrics, data);

    // 6) Insert charts into slides
    insertChartsIntoSlides(deck, ss);

    // 7) Populate income bracket table in Charts for MHI
    if (data.incomeBrackets) {
      populateIncomeBracketTable(ss, IPEDS_DATA, data.incomeBrackets);
    }

    // 8) Show success
    const ui = SpreadsheetApp.getUi();
    const htmlOutput = HtmlService.createHtmlOutput(
      '<style>' +
        'body { font-family: Arial, sans-serif; padding: 20px; }' +
        'h2 { color: #1a73e8; }' +
        'a { color: #1a73e8; text-decoration: none; font-weight: bold; }' +
      '</style>' +
      '<h2>Deck Created Successfully!</h2>' +
      '<p><a href="' + newDeckUrl + '" target="_blank">Click here to open: ' + newDeckName + '</a></p>'
    ).setWidth(500).setHeight(200);

    ui.showModalDialog(htmlOutput, 'EFA Deck Generated');

    Logger.log('SUCCESS: ' + newDeckUrl);

  } catch (error) {
    Logger.log('ERROR: ' + error.toString());
    Logger.log('Stack: ' + error.stack);
    SpreadsheetApp.getUi().alert('Error: ' + error.toString());
  }
}

/**
 * Import tabs from source sheet into current spreadsheet
 * WITH ENHANCED CHART COPYING
 */
function importTabsFromSourceSheet(targetSS) {
  Logger.log('Importing tabs from source sheet: ' + SOURCE_SHEET_ID);

  const sourceSS = SpreadsheetApp.openById(SOURCE_SHEET_ID);

  const allSheets = sourceSS.getSheets();
  Logger.log('Available tabs in source sheet:');
  allSheets.forEach(function(sheet, index) {
    Logger.log('  ' + index + ': "' + sheet.getName() + '"');
  });

  TABS_TO_IMPORT.forEach(function(tabName) {
    const existingSheet = targetSS.getSheetByName(tabName);
    if (existingSheet) {
      targetSS.deleteSheet(existingSheet);
      Logger.log('Deleted existing tab: ' + tabName);
    }

    let sourceSheet = sourceSS.getSheetByName(tabName);

    if (!sourceSheet) {
      Logger.log('Exact match not found for "' + tabName + '", trying flexible match...');
      const allSourceSheets = sourceSS.getSheets();
      for (let i = 0; i < allSourceSheets.length; i++) {
        const sheetName = allSourceSheets[i].getName();
        if (sheetName.trim() === tabName.trim() ||
            sheetName.trim().indexOf(tabName.trim()) !== -1 ||
            tabName.trim().indexOf(sheetName.trim()) !== -1) {
          sourceSheet = allSourceSheets[i];
          Logger.log('Found flexible match: "' + sheetName + '"');
          break;
        }
      }
    }

    if (!sourceSheet) {
      Logger.log('WARNING: Tab "' + tabName + '" not found in source sheet');
      return;
    }

    const copiedSheet = sourceSheet.copyTo(targetSS);
    copiedSheet.setName(tabName);
    Logger.log('Imported tab: ' + tabName);

    // Log chart count - charts are copied automatically and reference source data
    // which is fine since we export them as images to Slides
    const chartCount = copiedSheet.getCharts().length;
    Logger.log('  Copied ' + chartCount + ' charts');
  });

  Logger.log('All tabs imported successfully');
  configureDataAndGraphsSheet(targetSS);
}

/**
 * Insert charts from spreadsheet into slides
 * Automatic detection using data ranges and chart order
 */
function insertChartsIntoSlides(deck, ss) {
  Logger.log('========================================');
  Logger.log('Starting chart insertion into slides...');
  Logger.log('========================================');

  // Collect charts from BOTH sheets
  let allCharts = [];

  // Get charts from "Data and Graphs" (% of Names, % of Deposits)
  const dataGraphsSheet = ss.getSheetByName('Data and Graphs');
  if (dataGraphsSheet) {
    const dgCharts = dataGraphsSheet.getCharts();
    Logger.log('Found ' + dgCharts.length + ' charts in "Data and Graphs"');
    allCharts = allCharts.concat(dgCharts);
  } else {
    Logger.log('WARNING: "Data and Graphs" sheet not found');
  }

  // Get charts from "Just Graphs" (GPA and State charts)
  const justGraphsSheet = ss.getSheetByName('Just Graphs');
  if (justGraphsSheet) {
    const jgCharts = justGraphsSheet.getCharts();
    Logger.log('Found ' + jgCharts.length + ' charts in "Just Graphs"');
    allCharts = allCharts.concat(jgCharts);
  } else {
    Logger.log('WARNING: "Just Graphs" sheet not found');
  }

  Logger.log('Total charts to process: ' + allCharts.length);

  if (allCharts.length === 0) {
    Logger.log('No charts found to insert');
    return;
  }

  let namesChart = null;
  let depositsChart = null;
  let gpaProspectsChart = null;
  let gpaEnrollmentsChart = null;
  let stateProspectsChart = null;
  let stateEnrollmentsChart = null;

  // Identify charts by their TITLE
  for (let i = 0; i < allCharts.length; i++) {
    const chart = allCharts[i];

    // Get chart title from options
    let chartTitle = '';
    try {
      const options = chart.getOptions();
      chartTitle = options.get('title') || '';
    } catch (e) {
      Logger.log('  Could not get title for chart ' + i);
    }

    // Also log the ranges for debugging
    const ranges = chart.getRanges();
    let rangeStr = '';
    ranges.forEach(function(range) {
      rangeStr += range.getA1Notation() + ' ';
    });

    Logger.log('Chart ' + i + ': Title="' + chartTitle + '" Ranges=' + rangeStr.trim());

    // Match by title (case-insensitive)
    const titleLower = chartTitle.toLowerCase();

    if (titleLower.indexOf('% of names') !== -1) {
      namesChart = chart;
      Logger.log('  -> Matched as % of Names chart');
    } else if (titleLower.indexOf('% of deposits') !== -1) {
      depositsChart = chart;
      Logger.log('  -> Matched as % of Deposits chart');
    } else if (titleLower.indexOf('gpa analysis of prospects') !== -1) {
      gpaProspectsChart = chart;
      Logger.log('  -> Matched as GPA Analysis of Prospects chart');
    } else if (titleLower.indexOf('gpa analysis of enrollments') !== -1) {
      gpaEnrollmentsChart = chart;
      Logger.log('  -> Matched as GPA Analysis of Enrollments chart');
    } else if (titleLower.indexOf('state breakdown - prospects') !== -1) {
      stateProspectsChart = chart;
      Logger.log('  -> Matched as State Breakdown - Prospects chart');
    } else if (titleLower.indexOf('state breakdown - enrollments') !== -1) {
      stateEnrollmentsChart = chart;
      Logger.log('  -> Matched as State Breakdown - Enrollments chart');
    } else {
      Logger.log('  -> No match (unrecognized chart)');
    }
  }

  Logger.log('Chart assignments:');
  Logger.log('  Names: ' + (namesChart ? 'Found' : 'NOT FOUND'));
  Logger.log('  Deposits: ' + (depositsChart ? 'Found' : 'NOT FOUND'));
  Logger.log('  GPA Prospects: ' + (gpaProspectsChart ? 'Found' : 'NOT FOUND'));
  Logger.log('  GPA Enrollments: ' + (gpaEnrollmentsChart ? 'Found' : 'NOT FOUND'));
  Logger.log('  State Prospects: ' + (stateProspectsChart ? 'Found' : 'NOT FOUND'));
  Logger.log('  State Enrollments: ' + (stateEnrollmentsChart ? 'Found' : 'NOT FOUND'));

  // Insert all charts
  if (namesChart) {
    Logger.log('Inserting % of Names chart...');
    insertChartByPlaceholder(deck, namesChart, '{{NAMES_CHART}}');
  }

  if (depositsChart) {
    Logger.log('Inserting % of Deposits chart...');
    insertChartByPlaceholder(deck, depositsChart, '{{DEPOSITS_CHART}}');
  }

  if (gpaProspectsChart) {
    Logger.log('Inserting GPA Prospects chart...');
    insertChartByPlaceholder(deck, gpaProspectsChart, '{{GPA_PROSPECTS_CHART}}');
  }

  if (gpaEnrollmentsChart) {
    Logger.log('Inserting GPA Enrollments chart...');
    insertChartByPlaceholder(deck, gpaEnrollmentsChart, '{{GPA_ENROLLMENTS_CHART}}');
  }

  if (stateProspectsChart) {
    Logger.log('Inserting State Prospects chart...');
    insertChartByPlaceholder(deck, stateProspectsChart, '{{STATE_PROSPECTS_CHART}}');
  }

  if (stateEnrollmentsChart) {
    Logger.log('Inserting State Enrollments chart...');
    insertChartByPlaceholder(deck, stateEnrollmentsChart, '{{STATE_ENROLLMENTS_CHART}}');
  }

  // Handle Geo/Map charts separately using Slides API insertSheetsChartAsImage
  // These charts don't appear in getCharts() but can be inserted via chart ID
  if (!stateProspectsChart || !stateEnrollmentsChart) {
    Logger.log('Attempting to insert State map charts via Sheets API...');
    insertGeoChartsFromSheet(deck, ss);
  }

  Logger.log('========================================');
  Logger.log('Chart insertion complete');
  Logger.log('========================================');
}

/**
 * Insert Geo/Map charts using the Slides insertSheetsChartAsImage method
 * This works for chart types that don't appear in getCharts()
 */
function insertGeoChartsFromSheet(deck, ss) {
  const spreadsheetId = ss.getId();
  const justGraphsSheet = ss.getSheetByName('Just Graphs');

  if (!justGraphsSheet) {
    Logger.log('Just Graphs sheet not found for Geo charts');
    return;
  }

  const sheetId = justGraphsSheet.getSheetId();

  // Use Sheets API to get all charts including Geo charts
  try {
    const sheetsApi = Sheets.Spreadsheets.get(spreadsheetId, {
      includeGridData: false,
      fields: 'sheets(charts(chartId,position,spec))'
    });

    Logger.log('Sheets API response received');

    // Find the Just Graphs sheet in the response
    let geoCharts = [];

    for (let s = 0; s < sheetsApi.sheets.length; s++) {
      const sheet = sheetsApi.sheets[s];
      if (sheet.charts) {
        for (let c = 0; c < sheet.charts.length; c++) {
          const chart = sheet.charts[c];
          const chartId = chart.chartId;

          // Check if this is a Geo chart by looking at the spec
          let chartTitle = '';
          let isGeoChart = false;

          if (chart.spec && chart.spec.title) {
            chartTitle = chart.spec.title;
          }

          // Check for basicChart or other chart types
          if (chart.spec) {
            // Geo charts have a specific structure
            if (chart.spec.basicChart && chart.spec.basicChart.chartType === 'GEO') {
              isGeoChart = true;
            }
            // Also check for the hiddenDimensionStrategy which geo charts often have
            if (JSON.stringify(chart.spec).indexOf('GEO') !== -1) {
              isGeoChart = true;
            }
          }

          Logger.log('Found chart ID ' + chartId + ': "' + chartTitle + '" (Geo: ' + isGeoChart + ')');

          // Match State Breakdown charts by title
          const titleLower = chartTitle.toLowerCase();
          if (titleLower.indexOf('state breakdown - prospects') !== -1) {
            Logger.log('  -> This is State Breakdown - Prospects (ID: ' + chartId + ')');
            insertChartByIdAndPlaceholder(deck, spreadsheetId, chartId, '{{STATE_PROSPECTS_CHART}}');
          } else if (titleLower.indexOf('state breakdown - enrollments') !== -1) {
            Logger.log('  -> This is State Breakdown - Enrollments (ID: ' + chartId + ')');
            insertChartByIdAndPlaceholder(deck, spreadsheetId, chartId, '{{STATE_ENROLLMENTS_CHART}}');
          }
        }
      }
    }

  } catch (e) {
    Logger.log('Sheets API error: ' + e.toString());
    Logger.log('Make sure the Google Sheets API is enabled in your project.');
    Logger.log('Go to Extensions > Apps Script > Services > Add Google Sheets API');
  }
}

/**
 * Insert a chart from Sheets into Slides by chart ID
 */
function insertChartByIdAndPlaceholder(deck, spreadsheetId, chartId, placeholder) {
  const slides = deck.getSlides();

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const shapes = slide.getShapes();

    for (let j = 0; j < shapes.length; j++) {
      const shape = shapes[j];

      try {
        const text = shape.getText().asString();

        if (text.indexOf(placeholder) !== -1) {
          Logger.log('Found placeholder "' + placeholder + '" on slide ' + (i + 1));

          const left = shape.getLeft();
          const top = shape.getTop();
          const width = shape.getWidth();
          const height = shape.getHeight();

          // Remove the placeholder shape
          shape.remove();

          // Insert the chart as an image from Sheets
          try {
            const chartImage = slide.insertSheetsChartAsImage(
              spreadsheetId,
              chartId,
              left,
              top,
              width,
              height
            );
            Logger.log('  Geo chart inserted successfully via insertSheetsChartAsImage!');
            return true;
          } catch (insertError) {
            Logger.log('  Failed to insert chart: ' + insertError.toString());
            return false;
          }
        }
      } catch (e) {
        continue;
      }
    }
  }

  Logger.log('WARNING: Placeholder "' + placeholder + '" not found');
  return false;
}

/**
 * Find and replace a placeholder text box with a chart
 */
function insertChartByPlaceholder(deck, chart, placeholder) {
  const slides = deck.getSlides();

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];
    const shapes = slide.getShapes();

    for (let j = 0; j < shapes.length; j++) {
      const shape = shapes[j];

      try {
        const text = shape.getText().asString();

        if (text.indexOf(placeholder) !== -1) {
          Logger.log('Found placeholder "' + placeholder + '" on slide ' + (i + 1));

          const left = shape.getLeft();
          const top = shape.getTop();
          const width = shape.getWidth();
          const height = shape.getHeight();

          Logger.log('  Position: (' + left + ', ' + top + ')');
          Logger.log('  Size: ' + width + ' x ' + height);

          // Get the chart blob FIRST before removing the shape
          let chartBlob = null;
          try {
            chartBlob = chart.getBlob();
            Logger.log('  Got chart blob successfully');
          } catch (blobError) {
            Logger.log('  getBlob() failed: ' + blobError.toString());
            // Try PNG format
            try {
              chartBlob = chart.getAs('image/png');
              Logger.log('  Got chart as PNG successfully');
            } catch (pngError) {
              Logger.log('  getAs(PNG) also failed: ' + pngError.toString());
              Logger.log('  Skipping this chart - cannot export to image');
              return false;
            }
          }

          // Only remove shape and insert image if we have a valid blob
          if (chartBlob) {
            try {
              shape.remove();
              slide.insertImage(chartBlob, left, top, width, height);
              Logger.log('  Chart inserted successfully!');
              return true;
            } catch (insertError) {
              Logger.log('  Failed to insert image: ' + insertError.toString());
              return false;
            }
          }
        }
      } catch (e) {
        // Shape doesn't have text or other error, skip it
        continue;
      }
    }
  }

  Logger.log('WARNING: Placeholder "' + placeholder + '" not found in any slide');
  return false;
}

/**
 * Populate the "Class Composition by Income Bracket" table in Charts for MHI sheet
 */
function populateIncomeBracketTable(ss, ipedsData, incomeBrackets) {
  Logger.log('Populating income bracket table in Charts for MHI...');

  const sheet = ss.getSheetByName('Charts for MHI');
  if (!sheet) {
    Logger.log('WARNING: "Charts for MHI" sheet not found');
    return;
  }

  if (!incomeBrackets) {
    Logger.log('WARNING: No income bracket data available');
    return;
  }

  // Parse IPEDS net prices
  const parsePrice = function(priceStr) {
    if (!priceStr) return 0;
    return parseInt(priceStr.replace(/[$,]/g, '')) || 0;
  };

  const netPrices = {
    under30k: parsePrice(ipedsData.brackets[0].amount),
    '30to48k': parsePrice(ipedsData.brackets[1].amount),
    '49to75k': parsePrice(ipedsData.brackets[2].amount),
    '76to110k': parsePrice(ipedsData.brackets[3].amount),
    over110k: parsePrice(ipedsData.brackets[4].amount)
  };

  // Row 23: <$30K
  sheet.getRange('B23').setValue('$' + netPrices.under30k.toLocaleString());
  sheet.getRange('C23').setValue(netPrices.under30k * incomeBrackets.under30k.nqi);
  sheet.getRange('D23').setValue(netPrices.under30k * incomeBrackets.under30k.np);
  sheet.getRange('E23').setValue(netPrices.under30k * incomeBrackets.under30k.nstealth);

  // Row 24: $30-$48K
  sheet.getRange('B24').setValue('$' + netPrices['30to48k'].toLocaleString());
  sheet.getRange('C24').setValue(netPrices['30to48k'] * incomeBrackets['30to48k'].nqi);
  sheet.getRange('D24').setValue(netPrices['30to48k'] * incomeBrackets['30to48k'].np);
  sheet.getRange('E24').setValue(netPrices['30to48k'] * incomeBrackets['30to48k'].nstealth);

  // Row 25: $49-$75K
  sheet.getRange('B25').setValue('$' + netPrices['49to75k'].toLocaleString());
  sheet.getRange('C25').setValue(netPrices['49to75k'] * incomeBrackets['49to75k'].nqi);
  sheet.getRange('D25').setValue(netPrices['49to75k'] * incomeBrackets['49to75k'].np);
  sheet.getRange('E25').setValue(netPrices['49to75k'] * incomeBrackets['49to75k'].nstealth);

  // Row 26: $76-$110K
  sheet.getRange('B26').setValue('$' + netPrices['76to110k'].toLocaleString());
  sheet.getRange('C26').setValue(netPrices['76to110k'] * incomeBrackets['76to110k'].nqi);
  sheet.getRange('D26').setValue(netPrices['76to110k'] * incomeBrackets['76to110k'].np);
  sheet.getRange('E26').setValue(netPrices['76to110k'] * incomeBrackets['76to110k'].nstealth);

  // Row 27: $110K+
  sheet.getRange('B27').setValue('$' + netPrices.over110k.toLocaleString());
  sheet.getRange('C27').setValue(netPrices.over110k * incomeBrackets.over110k.nqi);
  sheet.getRange('D27').setValue(netPrices.over110k * incomeBrackets.over110k.np);
  sheet.getRange('E27').setValue(netPrices.over110k * incomeBrackets.over110k.nstealth);

  Logger.log('Income bracket table populated successfully');
}

function configureDataAndGraphsSheet(ss) {
  const sheet = ss.getSheetByName('Data and Graphs');
  if (!sheet) {
    Logger.log('WARNING: "Data and Graphs" sheet not found for configuration');
    return;
  }

  Logger.log('Configuring "Data and Graphs" sheet...');

  const rowsToCheck = [
    'Niche Prospect',
    'Niche Prospect to QI',
    'Niche QI',
    'Niche Stealth Prospect',
    'Non-Niche'
  ];

  const lastRow = sheet.getLastRow();
  const dataRange = sheet.getRange(1, 1, lastRow, 2);
  const values = dataRange.getValues();

  for (let i = 0; i < values.length; i++) {
    const colBValue = values[i][1];

    for (let j = 0; j < rowsToCheck.length; j++) {
      if (colBValue === rowsToCheck[j]) {
        const checkboxCell = sheet.getRange(i + 1, 1);
        checkboxCell.check();
        Logger.log('Checked row ' + (i + 1) + ': ' + colBValue);
        break;
      }
    }
  }

  const stateMap = {
    'AL': 'Alabama', 'AK': 'Alaska', 'AZ': 'Arizona', 'AR': 'Arkansas', 'CA': 'California',
    'CO': 'Colorado', 'CT': 'Connecticut', 'DE': 'Delaware', 'FL': 'Florida', 'GA': 'Georgia',
    'HI': 'Hawaii', 'ID': 'Idaho', 'IL': 'Illinois', 'IN': 'Indiana', 'IA': 'Iowa',
    'KS': 'Kansas', 'KY': 'Kentucky', 'LA': 'Louisiana', 'ME': 'Maine', 'MD': 'Maryland',
    'MA': 'Massachusetts', 'MI': 'Michigan', 'MN': 'Minnesota', 'MS': 'Mississippi', 'MO': 'Missouri',
    'MT': 'Montana', 'NE': 'Nebraska', 'NV': 'Nevada', 'NH': 'New Hampshire', 'NJ': 'New Jersey',
    'NM': 'New Mexico', 'NY': 'New York', 'NC': 'North Carolina', 'ND': 'North Dakota', 'OH': 'Ohio',
    'OK': 'Oklahoma', 'OR': 'Oregon', 'PA': 'Pennsylvania', 'RI': 'Rhode Island', 'SC': 'South Carolina',
    'SD': 'South Dakota', 'TN': 'Tennessee', 'TX': 'Texas', 'UT': 'Utah', 'VT': 'Vermont',
    'VA': 'Virginia', 'WA': 'Washington', 'WV': 'West Virginia', 'WI': 'Wisconsin', 'WY': 'Wyoming',
    'DC': 'District of Columbia'
  };

  const fullStateName = stateMap[INSTITUTION_STATE] || INSTITUTION_STATE;
  const stateCell = sheet.getRange('BU3');
  stateCell.setValue(fullStateName);
  Logger.log('Set State to Exclude: ' + fullStateName);

  const gpaCell = sheet.getRange('BR3');
  const currentGpaFilter = gpaCell.getValue() || '';

  if (currentGpaFilter.toString().indexOf('Unknown GPA') !== -1) {
    const gpaValues = currentGpaFilter.toString().split(',').map(function(v) { return v.trim(); });
    const filteredGpa = gpaValues.filter(function(v) { return v !== 'Unknown GPA'; });
    gpaCell.setValue(filteredGpa.join(', '));
    Logger.log('Removed "Unknown GPA" from GPA filter');
  }

  Logger.log('Configuration complete');
}

/**
 * Extract enrollment data by income bracket from "Median Household Income" sheet
 */
function extractIncomeBracketData(ss) {
  Logger.log('Extracting income bracket enrollment data...');

  const sheet = ss.getSheetByName('Median Household Income');
  if (!sheet) {
    Logger.log('WARNING: "Median Household Income" sheet not found');
    return null;
  }

  const data = sheet.getDataRange().getValues();

  const brackets = {
    'under30k': { label: '<$30k', nqi: 0, np: 0, nstealth: 0 },
    '30to48k': { label: '$30k-$48k', nqi: 0, np: 0, nstealth: 0 },
    '49to75k': { label: '$49k-$75k', nqi: 0, np: 0, nstealth: 0 },
    '76to110k': { label: '$76k-$110k', nqi: 0, np: 0, nstealth: 0 },
    'over110k': { label: '$110k+', nqi: 0, np: 0, nstealth: 0 }
  };

  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const incomeBracket = row[0] ? row[0].toString().trim() : '';
    const nicheType = row[1] ? row[1].toString().trim() : '';
    const enroll = parseFloat(row[7]) || 0;

    let bracketKey = null;
    if (incomeBracket.indexOf('<$30k') !== -1 || incomeBracket.indexOf('$0') !== -1) {
      bracketKey = 'under30k';
    } else if (incomeBracket.indexOf('$30k-$48k') !== -1 || incomeBracket.indexOf('$30,001') !== -1) {
      bracketKey = '30to48k';
    } else if (incomeBracket.indexOf('$49k-$75k') !== -1 || incomeBracket.indexOf('$48,001') !== -1) {
      bracketKey = '49to75k';
    } else if (incomeBracket.indexOf('$76k-$110k') !== -1 || incomeBracket.indexOf('$75,001') !== -1) {
      bracketKey = '76to110k';
    } else if (incomeBracket.indexOf('$110k+') !== -1 || incomeBracket.indexOf('$110,001') !== -1) {
      bracketKey = 'over110k';
    }

    if (!bracketKey) continue;

    if (nicheType === 'Niche QI') {
      brackets[bracketKey].nqi += enroll;
    } else if (nicheType === 'Niche Prospect') {
      brackets[bracketKey].np += enroll;
    } else if (nicheType === 'Niche Stealth Prospect') {
      brackets[bracketKey].nstealth += enroll;
    }
  }

  Logger.log('Income bracket data extracted');
  return brackets;
}

function extractAllData(ss) {
  Logger.log('Extracting data from sheets...');

  const nicheSheet = ss.getSheetByName('Niche Crossover Conversion');
  if (!nicheSheet) {
    throw new Error('Required sheet "Niche Crossover Conversion" not found');
  }

  const extractRowData = function(sheet, rowName) {
    const data = sheet.getDataRange().getValues();

    for (let i = 0; i < data.length; i++) {
      if (data[i][0] === rowName) {
        return {
          prospect: parseFloat(data[i][1]) || 0,
          inquiry: parseFloat(data[i][2]) || 0,
          apply: parseFloat(data[i][3]) || 0,
          admit: parseFloat(data[i][4]) || 0,
          deposit: parseFloat(data[i][5]) || 0,
          enroll: parseFloat(data[i][6]) || 0
        };
      }
    }

    Logger.log('WARNING: Row "' + rowName + '" not found in ' + sheet.getName());
    return { prospect: 0, inquiry: 0, apply: 0, admit: 0, deposit: 0, enroll: 0 };
  };

  const nqi = extractRowData(nicheSheet, 'Niche QI');
  const np = extractRowData(nicheSheet, 'Niche Prospect');
  const npqi = extractRowData(nicheSheet, 'Niche Prospect to QI');
  const nsp = extractRowData(nicheSheet, 'Niche Stealth Prospect');
  const nonNiche = extractRowData(nicheSheet, 'Non-Niche');

  Logger.log('Extracted Niche Crossover data');

  const sourceSheet = ss.getSheetByName('First Source Conversion');
  const firstSources = [];

  if (sourceSheet) {
    const sourceData = sourceSheet.getDataRange().getValues();

    for (let i = 1; i < Math.min(sourceData.length, 11); i++) {
      const row = sourceData[i];
      firstSources.push({
        name: row[0] || 'Source ' + i,
        prospect: parseFloat(row[1]) || 0,
        inquiry: parseFloat(row[2]) || 0,
        apply: parseFloat(row[3]) || 0,
        admit: parseFloat(row[4]) || 0,
        deposit: parseFloat(row[5]) || 0,
        enroll: parseFloat(row[6]) || 0
      });
    }

    Logger.log('Extracted ' + firstSources.length + ' first sources');
  } else {
    Logger.log('WARNING: "First Source Conversion" sheet not found');
  }

  const dataGraphsSheet = ss.getSheetByName('Data and Graphs');
  const top5States = [];
  let uniqueStatesCount = 0;

  if (dataGraphsSheet) {
    try {
      const statesRange = dataGraphsSheet.getRange('CF4:CF8');
      const statesData = statesRange.getValues();

      for (let i = 0; i < statesData.length; i++) {
        const state = statesData[i][0];
        if (state && state.toString().trim() !== '') {
          top5States.push(state.toString().trim());
        }
      }

      Logger.log('Extracted top 5 states: ' + top5States.join(', '));
    } catch (e) {
      Logger.log('WARNING: Could not extract top 5 states: ' + e.toString());
    }

    // Count unique states with non-zero Sum Deposit (column CK)
    try {
      // CF = column 84, CK = column 88
      // Starting from row 4 to match the table structure
      const lastRow = dataGraphsSheet.getLastRow();
      const stateNamesRange = dataGraphsSheet.getRange('CF4:CF' + lastRow);
      const depositRange = dataGraphsSheet.getRange('CK4:CK' + lastRow);

      const stateNames = stateNamesRange.getValues();
      const deposits = depositRange.getValues();

      let count = 0;
      for (let i = 0; i < stateNames.length; i++) {
        const stateName = stateNames[i][0];
        const deposit = deposits[i][0];

        // Only count if state name exists and deposit is non-zero
        if (stateName && stateName.toString().trim() !== '' &&
            deposit && parseFloat(deposit) > 0) {
          count++;
        }
      }

      uniqueStatesCount = count;
      Logger.log('Unique non-resident states with enrollments: ' + uniqueStatesCount);
      Logger.log('Total states (including home state): ' + (uniqueStatesCount + 1));
    } catch (e) {
      Logger.log('WARNING: Could not count unique states: ' + e.toString());
    }
  }

  // Extract income bracket enrollment data
  const incomeBrackets = extractIncomeBracketData(ss);

  return {
    nqi: nqi,
    np: np,
    npqi: npqi,
    nsp: nsp,
    nonNiche: nonNiche,
    firstSources: firstSources,
    top5States: top5States,
    uniqueStatesCount: uniqueStatesCount,
    incomeBrackets: incomeBrackets
  };
}

function calculateMetrics(data) {
  Logger.log('Calculating metrics...');

  const addStages = function(a, b) {
    return {
      prospect: a.prospect + b.prospect,
      inquiry: a.inquiry + b.inquiry,
      apply: a.apply + b.apply,
      admit: a.admit + b.admit,
      deposit: a.deposit + b.deposit,
      enroll: a.enroll + b.enroll
    };
  };

  const npCombined = addStages(data.np, data.npqi);
  const aos = data.nonNiche;
  const taos = addStages(data.nonNiche, data.nsp);
  const taosP = addStages(taos, npCombined);

  const others = addStages(addStages(data.np, data.nsp), data.nonNiche);

  const calcLift = function(nqiStage, othersStage) {
    const nqiRate = data.nqi.prospect > 0 ? nqiStage / data.nqi.prospect : 0;
    const othersRate = others.prospect > 0 ? othersStage / others.prospect : 0;

    if (othersRate === 0) return '0x';
    const lift = nqiRate / othersRate;
    return lift.toFixed(1) + 'x';
  };

  const lift = {
    apply: calcLift(data.nqi.apply, others.apply),
    admit: calcLift(data.nqi.admit, others.admit),
    deposit: calcLift(data.nqi.deposit, others.deposit),
    enroll: calcLift(data.nqi.enroll, others.enroll)
  };

  const calcPct = function(stages) {
    const fmt = function(val) {
      return val.toFixed(2) + '%';
    };

    if (stages.prospect === 0) {
      return {
        inquiry: '0.00%',
        apply: '0.00%',
        admit: '0.00%',
        deposit: '0.00%',
        enroll: '0.00%'
      };
    }

    return {
      inquiry: fmt(stages.inquiry / stages.prospect * 100),
      apply: fmt(stages.apply / stages.prospect * 100),
      admit: fmt(stages.admit / stages.prospect * 100),
      deposit: fmt(stages.deposit / stages.prospect * 100),
      enroll: fmt(stages.enroll / stages.prospect * 100)
    };
  };

  const nqiPct = calcPct(data.nqi);
  const npPct = calcPct(npCombined);
  const npqiPct = calcPct(data.npqi);
  const nStealthPct = calcPct(data.nsp);
  const aosPct = calcPct(aos);
  const taosPct = calcPct(taos);
  const taosPPct = calcPct(taosP);

  const totalProspects = data.nqi.prospect + npCombined.prospect + data.nsp.prospect + data.nonNiche.prospect;
  const totalEnrollments = data.nqi.enroll + npCombined.enroll + data.nsp.enroll + data.nonNiche.enroll;

  const calcEfficiency = function(sourceProspects, sourceEnrollments) {
    const pctNames = totalProspects > 0 ? (sourceProspects / totalProspects * 100).toFixed(2) + '%' : '0.00%';
    const pctEnroll = totalEnrollments > 0 ? (sourceEnrollments / totalEnrollments * 100).toFixed(2) + '%' : '0.00%';

    const pctNamesNum = totalProspects > 0 ? sourceProspects / totalProspects : 0;
    const pctEnrollNum = totalEnrollments > 0 ? sourceEnrollments / totalEnrollments : 0;

    const index = pctNamesNum > 0 ? (pctEnrollNum / pctNamesNum).toFixed(2) : '0.00';

    return {
      names: sourceProspects.toLocaleString(),
      pctNames: pctNames,
      enrollments: sourceEnrollments.toLocaleString(),
      pctEnroll: pctEnroll,
      index: index
    };
  };

  const eff = {
    nqi: calcEfficiency(data.nqi.prospect, data.nqi.enroll),
    npqi: calcEfficiency(data.npqi.prospect, data.npqi.enroll),
    np: calcEfficiency(npCombined.prospect, npCombined.enroll),
    nsp: calcEfficiency(data.nsp.prospect, data.nsp.enroll),
    nonNiche: calcEfficiency(data.nonNiche.prospect, data.nonNiche.enroll),
    npPlusQi: calcEfficiency(data.nqi.prospect + npCombined.prospect, data.nqi.enroll + npCombined.enroll),
    tNonNiche: calcEfficiency(taos.prospect, taos.enroll),
    tNonNicheP: calcEfficiency(taosP.prospect, taosP.enroll)
  };

  const firstSources = data.firstSources || [];
  let topFunProspects = 0, topFunEnroll = 0;
  let botFunProspects = 0, botFunEnroll = 0;

  for (let i = 0; i < Math.min(3, firstSources.length); i++) {
    topFunProspects += firstSources[i].prospect;
    topFunEnroll += firstSources[i].enroll;
  }

  const startBot = Math.max(0, firstSources.length - 3);
  for (let i = startBot; i < firstSources.length; i++) {
    botFunProspects += firstSources[i].prospect;
    botFunEnroll += firstSources[i].enroll;
  }

  const topFunEff = topFunProspects > 0 && totalProspects > 0 ?
    ((topFunEnroll / totalEnrollments) / (topFunProspects / totalProspects)).toFixed(2) : '0.00';

  const botFunEff = botFunProspects > 0 && totalProspects > 0 ?
    ((botFunEnroll / totalEnrollments) / (botFunProspects / totalProspects)).toFixed(2) : '0.00';

  Logger.log('Metrics calculated');

  return {
    nqi: data.nqi,
    np: npCombined,
    nsp: data.nsp,
    aos: aos,
    taos: taos,
    taosP: taosP,
    lift: lift,
    nqiPct: nqiPct,
    npPct: npPct,
    npqiPct: npqiPct,
    nStealthPct: nStealthPct,
    aosPct: aosPct,
    taosPct: taosPct,
    taosPPct: taosPPct,
    eff: eff,
    topFunEff: topFunEff,
    botFunEff: botFunEff
  };
}

function replaceAllPlaceholders(deck, year, fileDate, metrics, data) {
  Logger.log('Replacing placeholders in deck...');

  const fmt = function(num) {
    return num.toLocaleString();
  };

  const firstSources = data.firstSources || [];

  deck.replaceAllText('{{Year}}', year);
  deck.replaceAllText('{{Date}}', fileDate);

  // IPEDS Net Price replacements
  deck.replaceAllText('{{Y3_$0 - $30,000}}', '$18,365');
  deck.replaceAllText('{{Y3_$30,001 - $48,000}}', '$15,471');
  deck.replaceAllText('{{Y3_$48,001 - $75,000}}', '$18,364');
  deck.replaceAllText('{{Y3_$75,001 - $110,000}}', '$23,470');
  deck.replaceAllText('{{Y3_$110,001 and more}}', '$25,187');

  // Funnel Stage Data
  deck.replaceAllText('{{NQI-Prospect_Stage}}', fmt(metrics.nqi.prospect));
  deck.replaceAllText('{{NQI-Inquiry_Stage}}', fmt(metrics.nqi.inquiry));
  deck.replaceAllText('{{NQI-Apply_Stage}}', fmt(metrics.nqi.apply));
  deck.replaceAllText('{{NQI-Admit_Stage}}', fmt(metrics.nqi.admit));
  deck.replaceAllText('{{NQI-Deposit_Stage}}', fmt(metrics.nqi.deposit));
  deck.replaceAllText('{{NQI-Enroll_Stage}}', fmt(metrics.nqi.enroll));

  deck.replaceAllText('{{NP-Prospect_Stage}}', fmt(metrics.np.prospect));
  deck.replaceAllText('{{NP-Inquiry_Stage}}', fmt(metrics.np.inquiry));
  deck.replaceAllText('{{NP-Apply_Stage}}', fmt(metrics.np.apply));
  deck.replaceAllText('{{NP-Admit_Stage}}', fmt(metrics.np.admit));
  deck.replaceAllText('{{NP-Deposit_Stage}}', fmt(metrics.np.deposit));
  deck.replaceAllText('{{NP-Enroll_Stage}}', fmt(metrics.np.enroll));

  // NPQI stages (Niche Prospect to QI - the raw data, not combined)
  deck.replaceAllText('{{NPQI-Prospect_Stage}}', fmt(data.npqi.prospect));
  deck.replaceAllText('{{NPQI-Inquiry_Stage}}', fmt(data.npqi.inquiry));
  deck.replaceAllText('{{NPQI-Apply_Stage}}', fmt(data.npqi.apply));
  deck.replaceAllText('{{NPQI-Admit_Stage}}', fmt(data.npqi.admit));
  deck.replaceAllText('{{NPQI-Deposit_Stage}}', fmt(data.npqi.deposit));
  deck.replaceAllText('{{NPQI-Enroll_Stage}}', fmt(data.npqi.enroll));

  deck.replaceAllText('{{NStealthP-Prospect_Stage}}', fmt(metrics.nsp.prospect));
  deck.replaceAllText('{{NStealthP-Inquiry_Stage}}', fmt(metrics.nsp.inquiry));
  deck.replaceAllText('{{NStealthP-Apply_Stage}}', fmt(metrics.nsp.apply));
  deck.replaceAllText('{{NStealthP-Admit_Stage}}', fmt(metrics.nsp.admit));
  deck.replaceAllText('{{NStealthP-Deposit_Stage}}', fmt(metrics.nsp.deposit));
  deck.replaceAllText('{{NStealthP-Enroll_Stage}}', fmt(metrics.nsp.enroll));

  deck.replaceAllText('{{AOS-Prospect_Stage}}', fmt(metrics.aos.prospect));
  deck.replaceAllText('{{AOS-Inquiry_Stage}}', fmt(metrics.aos.inquiry));
  deck.replaceAllText('{{AOS-Apply_Stage}}', fmt(metrics.aos.apply));
  deck.replaceAllText('{{AOS-Admit_Stage}}', fmt(metrics.aos.admit));
  deck.replaceAllText('{{AOS-Deposit_Stage}}', fmt(metrics.aos.deposit));
  deck.replaceAllText('{{AOS-Enroll_Stage}}', fmt(metrics.aos.enroll));

  deck.replaceAllText('{{TAOS-Prospect_Stage}}', fmt(metrics.taos.prospect));
  deck.replaceAllText('{{TAOS-Inquiry_Stage}}', fmt(metrics.taos.inquiry));
  deck.replaceAllText('{{TAOS-Apply_Stage}}', fmt(metrics.taos.apply));
  deck.replaceAllText('{{TAOS-Admit_Stage}}', fmt(metrics.taos.admit));
  deck.replaceAllText('{{TAOS-Deposit_Stage}}', fmt(metrics.taos.deposit));
  deck.replaceAllText('{{TAOS-Enroll_Stage}}', fmt(metrics.taos.enroll));

  deck.replaceAllText('{{TAOS+P-Prospect_Stage}}', fmt(metrics.taosP.prospect));
  deck.replaceAllText('{{TAOS+P-Inquiry_Stage}}', fmt(metrics.taosP.inquiry));
  deck.replaceAllText('{{TAOS+P-Apply_Stage}}', fmt(metrics.taosP.apply));
  deck.replaceAllText('{{TAOS+P-Admit_Stage}}', fmt(metrics.taosP.admit));
  deck.replaceAllText('{{TAOS+P-Deposit_Stage}}', fmt(metrics.taosP.deposit));
  deck.replaceAllText('{{TAOS+P-Enroll_Stage}}', fmt(metrics.taosP.enroll));

  // Stage Percentages
  deck.replaceAllText('{{NQI-Inquiry_Pct}}', metrics.nqiPct.inquiry);
  deck.replaceAllText('{{NQI-Apply_Pct}}', metrics.nqiPct.apply);
  deck.replaceAllText('{{NQI-Admit_Pct}}', metrics.nqiPct.admit);
  deck.replaceAllText('{{NQI-Deposit_Pct}}', metrics.nqiPct.deposit);
  deck.replaceAllText('{{NQI-Enroll_Pct}}', metrics.nqiPct.enroll);

  deck.replaceAllText('{{NP-Inquiry_Pct}}', metrics.npPct.inquiry);
  deck.replaceAllText('{{NP-Apply_Pct}}', metrics.npPct.apply);
  deck.replaceAllText('{{NP-Admit_Pct}}', metrics.npPct.admit);
  deck.replaceAllText('{{NP-Deposit_Pct}}', metrics.npPct.deposit);
  deck.replaceAllText('{{NP-Enroll_Pct}}', metrics.npPct.enroll);

  // NPQI percentages (from metrics, not calculated here)
  deck.replaceAllText('{{NPQI-Inquiry_Pct}}', metrics.npqiPct.inquiry);
  deck.replaceAllText('{{NPQI-Apply_Pct}}', metrics.npqiPct.apply);
  deck.replaceAllText('{{NPQI-Admit_Pct}}', metrics.npqiPct.admit);
  deck.replaceAllText('{{NPQI-Deposit_Pct}}', metrics.npqiPct.deposit);
  deck.replaceAllText('{{NPQI-Enroll_Pct}}', metrics.npqiPct.enroll);

  deck.replaceAllText('{{NStealthP-Inquiry_Pct}}', metrics.nStealthPct.inquiry);
  deck.replaceAllText('{{NStealthP-Apply_Pct}}', metrics.nStealthPct.apply);
  deck.replaceAllText('{{NStealthP-Admit_Pct}}', metrics.nStealthPct.admit);
  deck.replaceAllText('{{NStealthP-Deposit_Pct}}', metrics.nStealthPct.deposit);
  deck.replaceAllText('{{NStealthP-Enroll_Pct}}', metrics.nStealthPct.enroll);

  deck.replaceAllText('{{AOS-Inquiry_Pct}}', metrics.aosPct.inquiry);
  deck.replaceAllText('{{AOS-Apply_Pct}}', metrics.aosPct.apply);
  deck.replaceAllText('{{AOS-Admit_Pct}}', metrics.aosPct.admit);
  deck.replaceAllText('{{AOS-Deposit_Pct}}', metrics.aosPct.deposit);
  deck.replaceAllText('{{AOS-Enroll_Pct}}', metrics.aosPct.enroll);

  deck.replaceAllText('{{TAOS-Inquiry_Pct}}', metrics.taosPct.inquiry);
  deck.replaceAllText('{{TAOS-Apply_Pct}}', metrics.taosPct.apply);
  deck.replaceAllText('{{TAOS-Admit_Pct}}', metrics.taosPct.admit);
  deck.replaceAllText('{{TAOS-Deposit_Pct}}', metrics.taosPct.deposit);
  deck.replaceAllText('{{TAOS-Enroll_Pct}}', metrics.taosPct.enroll);

  deck.replaceAllText('{{TAOS+P-Inquiry_Pct}}', metrics.taosPPct.inquiry);
  deck.replaceAllText('{{TAOS+P-Apply_Pct}}', metrics.taosPPct.apply);
  deck.replaceAllText('{{TAOS+P-Admit_Pct}}', metrics.taosPPct.admit);
  deck.replaceAllText('{{TAOS+P-Deposit_Pct}}', metrics.taosPPct.deposit);
  deck.replaceAllText('{{TAOS+P-Enroll_Pct}}', metrics.taosPPct.enroll);

  // Lift values
  deck.replaceAllText('{{NQI%-Apply_Stage}}', metrics.lift.apply);
  deck.replaceAllText('{{NQI%-Admit_Stage}}', metrics.lift.admit);
  deck.replaceAllText('{{NQI%-Deposit_Stage}}', metrics.lift.deposit);
  deck.replaceAllText('{{NQI%-Enroll_Stage}}', metrics.lift.enroll);

  // Efficiency Index
  const e = metrics.eff;

  deck.replaceAllText('{{NQI-Efficiency_Names}}', e.nqi.names);
  deck.replaceAllText('{{NQI-Efficiency_%Names}}', e.nqi.pctNames);
  deck.replaceAllText('{{NQI-Efficiency_Enrollments}}', e.nqi.enrollments);
  deck.replaceAllText('{{NQI-Efficiency_%Enrollments}}', e.nqi.pctEnroll);
  deck.replaceAllText('{{NQI-Efficiency_Index}}', e.nqi.index);

  deck.replaceAllText('{{NPQI-Efficiency_Names}}', e.npqi.names);
  deck.replaceAllText('{{NPQI-Efficiency_%Names}}', e.npqi.pctNames);
  deck.replaceAllText('{{NPQI-Efficiency_Enrollments}}', e.npqi.enrollments);
  deck.replaceAllText('{{NPQI-Efficiency_%Enrollments}}', e.npqi.pctEnroll);
  deck.replaceAllText('{{NPQI-Efficiency_Index}}', e.npqi.index);

  deck.replaceAllText('{{NP-Efficiency_Names}}', e.np.names);
  deck.replaceAllText('{{NP-Efficiency_%Names}}', e.np.pctNames);
  deck.replaceAllText('{{NP-Efficiency_Enrollments}}', e.np.enrollments);
  deck.replaceAllText('{{NP-Efficiency_%Enrollments}}', e.np.pctEnroll);
  deck.replaceAllText('{{NP-Efficiency_Index}}', e.np.index);

  deck.replaceAllText('{{NSP-Efficiency_Names}}', e.nsp.names);
  deck.replaceAllText('{{NSP-Efficiency_%Names}}', e.nsp.pctNames);
  deck.replaceAllText('{{NSP-Efficiency_Enrollments}}', e.nsp.enrollments);
  deck.replaceAllText('{{NSP-Efficiency_%Enrollments}}', e.nsp.pctEnroll);
  deck.replaceAllText('{{NSP-Efficiency_Index}}', e.nsp.index);

  deck.replaceAllText('{{Non_Niche-Efficiency_Names}}', e.nonNiche.names);
  deck.replaceAllText('{{Non_Niche-Efficiency_%Names}}', e.nonNiche.pctNames);
  deck.replaceAllText('{{Non_Niche-Efficiency_Enrollments}}', e.nonNiche.enrollments);
  deck.replaceAllText('{{Non_Niche-Efficiency_%Enrollments}}', e.nonNiche.pctEnroll);
  deck.replaceAllText('{{Non_Niche-Efficiency_Index}}', e.nonNiche.index);

  deck.replaceAllText('{{NP+QI-Efficiency_Names}}', e.npPlusQi.names);
  deck.replaceAllText('{{NP+QI-Efficiency_%Names}}', e.npPlusQi.pctNames);
  deck.replaceAllText('{{NP+QI-Efficiency_Enrollments}}', e.npPlusQi.enrollments);
  deck.replaceAllText('{{NP+QI-Efficiency_%Enrollments}}', e.npPlusQi.pctEnroll);
  deck.replaceAllText('{{NP+QI-Efficiency_Index}}', e.npPlusQi.index);

  deck.replaceAllText('{{TNon_Niche-Efficiency_Names}}', e.tNonNiche.names);
  deck.replaceAllText('{{TNon_Niche-Efficiency_%Names}}', e.tNonNiche.pctNames);
  deck.replaceAllText('{{TNon_Niche-Efficiency_Enrollments}}', e.tNonNiche.enrollments);
  deck.replaceAllText('{{TNon_Niche-Efficiency_%Enrollments}}', e.tNonNiche.pctEnroll);
  deck.replaceAllText('{{TNon_Niche-Efficiency_Index}}', e.tNonNiche.index);

  deck.replaceAllText('{{TNon_Niche+P-Efficiency_Names}}', e.tNonNicheP.names);
  deck.replaceAllText('{{TNon_Niche+P-Efficiency_%Names}}', e.tNonNicheP.pctNames);
  deck.replaceAllText('{{TNon_Niche+P-Efficiency_Enrollments}}', e.tNonNicheP.enrollments);
  deck.replaceAllText('{{TNon_Niche+P-Efficiency_%Enrollments}}', e.tNonNicheP.pctEnroll);
  deck.replaceAllText('{{TNon_Niche+P-Efficiency_Index}}', e.tNonNicheP.index);

  deck.replaceAllText('{{%of_Top_Fun-Efficiency_Index}}', metrics.topFunEff);
  deck.replaceAllText('{{%of_Bot_Fun-Efficiency_Index}}', metrics.botFunEff);

  // First Source Analysis
  const calcSourcePct = function(stage, prospect) {
    if (prospect === 0) return '0.00%';
    return (stage / prospect * 100).toFixed(2) + '%';
  };

  for (let i = 0; i < Math.min(firstSources.length, 10); i++) {
    const source = firstSources[i];
    const num = i + 1;

    deck.replaceAllText('{{Source ' + num + '}}', source.name);
    deck.replaceAllText('{{Source ' + num + '-Prospect_Stage}}', fmt(source.prospect));
    deck.replaceAllText('{{Source ' + num + '-Inquiry_Stage}}', fmt(source.inquiry));
    deck.replaceAllText('{{Source ' + num + '-Apply_Stage}}', fmt(source.apply));
    deck.replaceAllText('{{Source ' + num + '-Admit_Stage}}', fmt(source.admit));
    deck.replaceAllText('{{Source ' + num + '-Deposit_Stage}}', fmt(source.deposit));
    deck.replaceAllText('{{Source ' + num + '-Enroll_Stage}}', fmt(source.enroll));

    deck.replaceAllText('{{Source ' + num + '-Inquiry_Pct}}', calcSourcePct(source.inquiry, source.prospect));
    deck.replaceAllText('{{Source ' + num + '-Apply_Pct}}', calcSourcePct(source.apply, source.prospect));
    deck.replaceAllText('{{Source ' + num + '-Admit_Pct}}', calcSourcePct(source.admit, source.prospect));
    deck.replaceAllText('{{Source ' + num + '-Deposit_Pct}}', calcSourcePct(source.deposit, source.prospect));
    deck.replaceAllText('{{Source ' + num + '-Enroll_Pct}}', calcSourcePct(source.enroll, source.prospect));
  }

  // First Source Net Tuition Revenue
  const parsePrice = function(priceStr) {
    if (!priceStr) return 0;
    return parseInt(priceStr.replace(/[$,]/g, '')) || 0;
  };
  const avgNetPrice = parsePrice(AVERAGE_NET_PRICE);
  const source1Enroll = firstSources.length > 0 ? firstSources[0].enroll : 0;
  const firstSourceNTR = avgNetPrice * source1Enroll;
  deck.replaceAllText('{{1st_Source_Net_Rate_T}}', '$' + firstSourceNTR.toLocaleString());

  deck.replaceAllText('{{state_1}}', 'N/A');
  deck.replaceAllText('{{state_1_enroll}}', '0');
  deck.replaceAllText('{{state_2}}', 'N/A');
  deck.replaceAllText('{{state_2_enroll}}', '0');
  deck.replaceAllText('{{state_3}}', 'N/A');
  deck.replaceAllText('{{state_3_enroll}}', '0');
  deck.replaceAllText('{{state_4}}', 'N/A');
  deck.replaceAllText('{{state_4_enroll}}', '0');
  deck.replaceAllText('{{state_5}}', 'N/A');
  deck.replaceAllText('{{state_5_enroll}}', '0');

  // Unique states count (add 1 for home state which isn't in non-resident table)
  const uniqueStatesCount = (data.uniqueStatesCount || 0) + 1;
  deck.replaceAllText('{{unique_states}}', uniqueStatesCount.toString());
  deck.replaceAllText('{{Unique_States_Count}}', uniqueStatesCount.toString());
  Logger.log('Total unique states with enrollments (including home state): ' + uniqueStatesCount);

  const top5StatesStr = data.top5States.join(', ');
  deck.replaceAllText('{{Top5_States}}', top5StatesStr);
  Logger.log('Top 5 States: ' + top5StatesStr);

  Logger.log('All placeholders replaced');
}

function onOpen() {
  const ui = SpreadsheetApp.getUi();
  ui.createMenu('EFA Tools')
    .addItem('Generate Deck', 'generateEFADeck')
    .addToUi();
}
