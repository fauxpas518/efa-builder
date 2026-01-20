import React, { useState } from 'react';
import { AlertCircle, CheckCircle, Download, Upload, Loader, FileCode, Sparkles, Copy, Check } from 'lucide-react';

const EFAAgentBuilder = () => {
  const [currentStep, setCurrentStep] = useState(0);
  const [data, setData] = useState({
    ipedsData: null,
    institutionState: null,
    generatedScript: null,
    screenshot: null
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Step 0: IPEDS Screenshot Upload
  const Step0 = () => {
    const [screenshotFile, setScreenshotFile] = useState(null);
    const [screenshotPreview, setScreenshotPreview] = useState(null);
    const [isExtracting, setIsExtracting] = useState(false);

    const handleScreenshotUpload = async (event) => {
      const file = event.target.files[0];
      if (!file) return;

      setScreenshotFile(file);
      
      const reader = new FileReader();
      reader.onload = (e) => setScreenshotPreview(e.target.result);
      reader.readAsDataURL(file);
    };

    const extractFromScreenshot = async () => {
      if (!screenshotFile) {
        setError('Please upload a screenshot first');
        return;
      }

      setIsExtracting(true);
      setError(null);

      try {
        const base64Data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const base64 = reader.result.split(',')[1];
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(screenshotFile);
        });

        const mediaType = screenshotFile.type || 'image/png';

        const response = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514",
            max_tokens: 1000,
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "image",
                    source: {
                      type: "base64",
                      media_type: mediaType,
                      data: base64Data
                    }
                  },
                  {
                    type: "text",
                    text: `This is a screenshot of an IPEDS College Navigator Net Price table. Extract the Net Price data by income bracket AND the Average Net Price. Return ONLY a JSON object with this exact structure (no markdown, no other text):
{
  "year": "YYYY-YYYY",
  "averageNetPrice": "$XX,XXX",
  "brackets": [
    {"range": "$0 – $30,000", "amount": "$XX,XXX"},
    {"range": "$30,001 – $48,000", "amount": "$XX,XXX"},
    {"range": "$48,001 – $75,000", "amount": "$XX,XXX"},
    {"range": "$75,001 – $110,000", "amount": "$XX,XXX"},
    {"range": "$110,001 and more", "amount": "$XX,XXX"}
  ]
}

Use the rightmost (most recent) year column. Extract the exact amounts shown in the table. The "Average Net Price" is typically shown as a single row/value separate from the income brackets.`
                  }
                ]
              }
            ]
          })
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`API request failed: ${response.status} - ${errorText}`);
        }

        const apiData = await response.json();
        
        const textContent = apiData.content
          .filter(item => item.type === "text")
          .map(item => item.text)
          .join("\n");

        let ipedsData;
        try {
          const cleanedText = textContent.replace(/```json\n?|\n?```/g, '').trim();
          ipedsData = JSON.parse(cleanedText);
        } catch (parseError) {
          throw new Error('Could not parse data from screenshot. Please try again or enter manually.');
        }

        if (!ipedsData.year || !ipedsData.brackets || ipedsData.brackets.length !== 5) {
          throw new Error('Invalid data structure extracted. Please try again.');
        }

        setData({...data, ipedsData, screenshot: screenshotPreview});
        setCurrentStep(1);
        setIsExtracting(false);
      } catch (err) {
        console.error('Screenshot extraction error:', err);
        setError(`Could not extract data from screenshot: ${err.message}`);
        setIsExtracting(false);
      }
    };

    return (
      <div className="space-y-6">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-teal-800 mb-3">
            EFA Agent: Deck Generator
          </h2>
          <p className="text-gray-600 text-lg">
            Upload your IPEDS screenshot and get a ready-to-use Google Apps Script
          </p>
        </div>

        <div className="bg-gradient-to-br from-teal-50 to-teal-100 border-2 border-teal-700 rounded-2xl p-8 shadow-lg">
          <div className="flex items-start gap-4 mb-6">
            <div className="bg-teal-700 rounded-full p-3">
              <Upload className="text-white" size={24} />
            </div>
            <div className="flex-1">
              <h3 className="text-xl font-bold text-teal-900 mb-2">Step 1: Upload IPEDS Screenshot</h3>
              <p className="text-gray-700 mb-4">
                Upload a screenshot of the IPEDS Net Price table. The script will extract the data automatically.
              </p>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 mb-6 border border-teal-200">
            <h4 className="font-semibold mb-3 text-teal-900">📋 Instructions:</h4>
            <ol className="list-decimal list-inside space-y-2 text-sm text-gray-700">
              <li>Go to <a href="https://nces.ed.gov/collegenavigator/" target="_blank" rel="noopener noreferrer" className="text-teal-700 hover:underline font-medium">IPEDS College Navigator</a></li>
              <li>Search for your institution</li>
              <li>Scroll to the "Net Price" section</li>
              <li>Take a screenshot of the "Average net price by Income" table</li>
              <li>Upload it below</li>
            </ol>
          </div>

          <div className="border-2 border-dashed border-teal-400 rounded-xl p-8 text-center bg-white hover:bg-teal-50 transition-colors">
            <Upload className="mx-auto mb-4 text-teal-600" size={48} />
            <label className="cursor-pointer">
              <span className="bg-gradient-to-r from-teal-700 to-teal-600 text-white px-8 py-3 rounded-xl hover:from-teal-800 hover:to-teal-700 inline-block font-semibold shadow-lg hover:shadow-xl transition-all">
                Choose Screenshot
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleScreenshotUpload}
                className="hidden"
              />
            </label>
            <p className="text-xs text-gray-500 mt-3">PNG, JPG, or other image formats</p>
          </div>

          {screenshotPreview && (
            <div className="mt-6">
              {isExtracting ? (
                <div className="bg-teal-50 border-2 border-teal-300 rounded-xl p-6 flex items-center justify-center gap-4">
                  <Loader className="animate-spin text-teal-700" size={32} />
                  <div>
                    <p className="font-bold text-teal-900 text-lg">Extracting data from screenshot...</p>
                    <p className="text-teal-700 text-sm mt-1">This may take a few seconds</p>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-xl p-4 border border-teal-200">
                  <p className="text-sm font-medium mb-3 text-gray-700">📸 Preview:</p>
                  <img src={screenshotPreview} alt="Screenshot preview" className="max-w-full border rounded-lg shadow-sm" />
                  
                  <button
                    onClick={extractFromScreenshot}
                    className="mt-4 w-full bg-gradient-to-r from-orange-600 to-orange-500 text-white px-6 py-3 rounded-xl hover:from-orange-700 hover:to-orange-600 font-bold shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
                  >
                    <Sparkles size={20} />
                    Extract Data with AI
                  </button>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-6 bg-red-50 border-2 border-red-300 rounded-xl p-4 flex items-start gap-3">
              <AlertCircle className="text-red-600 flex-shrink-0" size={20} />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}
        </div>
      </div>
    );
  };

  // Step 1: Review/Edit IPEDS Data
  const Step1 = () => {
    const [editableData, setEditableData] = useState(data.ipedsData);

    const handleBracketChange = (index, field, value) => {
      const newBrackets = [...editableData.brackets];
      newBrackets[index] = { ...newBrackets[index], [field]: value };
      setEditableData({ ...editableData, brackets: newBrackets });
    };

    const handleNext = () => {
      setData({ ...data, ipedsData: editableData });
      setCurrentStep(2);
    };

    return (
      <div className="space-y-6">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-teal-800 mb-3">
            Review IPEDS Data
          </h2>
          <p className="text-gray-600 text-lg">
            Verify the extracted data or make corrections
          </p>
        </div>

        <div className="bg-gradient-to-br from-teal-50 to-teal-100 border-2 border-teal-700 rounded-2xl p-8 shadow-lg">
          <div className="bg-white rounded-xl p-6 mb-6 border border-teal-200">
            <h3 className="font-bold text-teal-900 mb-4">Year & Average Net Price</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Year</label>
                <input
                  type="text"
                  value={editableData.year}
                  onChange={(e) => setEditableData({ ...editableData, year: e.target.value })}
                  className="w-full px-4 py-2 border border-teal-300 rounded-lg focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Average Net Price</label>
                <input
                  type="text"
                  value={editableData.averageNetPrice}
                  onChange={(e) => setEditableData({ ...editableData, averageNetPrice: e.target.value })}
                  className="w-full px-4 py-2 border border-teal-300 rounded-lg focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl p-6 border border-teal-200">
            <h3 className="font-bold text-teal-900 mb-4">Income Brackets</h3>
            <div className="space-y-4">
              {editableData.brackets.map((bracket, index) => (
                <div key={index} className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Range</label>
                    <input
                      type="text"
                      value={bracket.range}
                      onChange={(e) => handleBracketChange(index, 'range', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-teal-700 focus:outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Net Price</label>
                    <input
                      type="text"
                      value={bracket.amount}
                      onChange={(e) => handleBracketChange(index, 'amount', e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:border-teal-700 focus:outline-none text-sm font-semibold"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-4 mt-6">
            <button
              onClick={() => setCurrentStep(0)}
              className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 font-semibold transition-all"
            >
              ← Back
            </button>
            <button
              onClick={handleNext}
              className="flex-1 bg-gradient-to-r from-teal-700 to-teal-600 text-white px-8 py-3 rounded-xl hover:from-teal-800 hover:to-teal-700 font-bold shadow-lg hover:shadow-xl transition-all"
            >
              Continue to State Selection →
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Step 2: Institution State Selection
  const Step2 = () => {
    const [state, setState] = useState(data.institutionState || '');

    const US_STATES = [
      { code: 'AL', name: 'Alabama' },
      { code: 'AK', name: 'Alaska' },
      { code: 'AZ', name: 'Arizona' },
      { code: 'AR', name: 'Arkansas' },
      { code: 'CA', name: 'California' },
      { code: 'CO', name: 'Colorado' },
      { code: 'CT', name: 'Connecticut' },
      { code: 'DC', name: 'District of Columbia' },
      { code: 'DE', name: 'Delaware' },
      { code: 'FL', name: 'Florida' },
      { code: 'GA', name: 'Georgia' },
      { code: 'HI', name: 'Hawaii' },
      { code: 'IA', name: 'Iowa' },
      { code: 'ID', name: 'Idaho' },
      { code: 'IL', name: 'Illinois' },
      { code: 'IN', name: 'Indiana' },
      { code: 'KS', name: 'Kansas' },
      { code: 'KY', name: 'Kentucky' },
      { code: 'LA', name: 'Louisiana' },
      { code: 'MA', name: 'Massachusetts' },
      { code: 'MD', name: 'Maryland' },
      { code: 'ME', name: 'Maine' },
      { code: 'MI', name: 'Michigan' },
      { code: 'MN', name: 'Minnesota' },
      { code: 'MO', name: 'Missouri' },
      { code: 'MS', name: 'Mississippi' },
      { code: 'MT', name: 'Montana' },
      { code: 'NC', name: 'North Carolina' },
      { code: 'ND', name: 'North Dakota' },
      { code: 'NE', name: 'Nebraska' },
      { code: 'NH', name: 'New Hampshire' },
      { code: 'NJ', name: 'New Jersey' },
      { code: 'NM', name: 'New Mexico' },
      { code: 'NV', name: 'Nevada' },
      { code: 'NY', name: 'New York' },
      { code: 'OH', name: 'Ohio' },
      { code: 'OK', name: 'Oklahoma' },
      { code: 'OR', name: 'Oregon' },
      { code: 'PA', name: 'Pennsylvania' },
      { code: 'PR', name: 'Puerto Rico' },
      { code: 'RI', name: 'Rhode Island' },
      { code: 'SC', name: 'South Carolina' },
      { code: 'SD', name: 'South Dakota' },
      { code: 'TN', name: 'Tennessee' },
      { code: 'TX', name: 'Texas' },
      { code: 'UT', name: 'Utah' },
      { code: 'VA', name: 'Virginia' },
      { code: 'VI', name: 'Virgin Islands' },
      { code: 'VT', name: 'Vermont' },
      { code: 'WA', name: 'Washington' },
      { code: 'WI', name: 'Wisconsin' },
      { code: 'WV', name: 'West Virginia' },
      { code: 'WY', name: 'Wyoming' },
      { code: 'Unknown', name: 'Unknown' }
    ];

    const handleNext = () => {
      if (!state.trim()) {
        setError('Please select your institution state');
        return;
      }
      setError(null);
      setData({ ...data, institutionState: state });
      setCurrentStep(3);
    };

    return (
      <div className="space-y-6">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-teal-800 mb-3">
            Institution Information
          </h2>
          <p className="text-gray-600 text-lg">
            Select your institution's state for competitive analysis
          </p>
        </div>

        <div className="bg-gradient-to-br from-teal-50 to-teal-100 border-2 border-teal-700 rounded-2xl p-8 shadow-lg">
          <div className="bg-white rounded-xl p-6 mb-6 border border-teal-200">
            <h3 className="font-bold text-teal-900 mb-4">Institution State</h3>
            <p className="text-gray-700 text-sm mb-4">
              Select the state where your institution is located. This state will be excluded from competitive analysis.
            </p>
            <select
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full px-4 py-3 border-2 border-teal-300 rounded-xl focus:border-teal-700 focus:outline-none text-gray-800 font-semibold text-lg bg-white"
            >
              <option value="">-- Select State --</option>
              {US_STATES.map(s => (
                <option key={s.code} value={s.code}>
                  {s.code === 'Unknown' ? s.name : `${s.name} (${s.code})`}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="mb-6 bg-red-50 border-2 border-red-300 rounded-xl p-4 flex items-start gap-3">
              <AlertCircle className="text-red-600 flex-shrink-0" size={20} />
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          <div className="flex gap-4">
            <button
              onClick={() => setCurrentStep(1)}
              className="px-6 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 font-semibold transition-all"
            >
              ← Back
            </button>
            <button
              onClick={handleNext}
              className="flex-1 bg-gradient-to-r from-teal-700 to-teal-600 text-white px-8 py-3 rounded-xl hover:from-teal-800 hover:to-teal-700 font-bold shadow-lg hover:shadow-xl transition-all"
            >
              Generate Script →
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Step 3: Script Generation
  const Step3 = () => {
    const [scriptGenerated, setScriptGenerated] = useState(false);
    const [copied, setCopied] = useState(false);

    React.useEffect(() => {
      if (!data.generatedScript) {
        generateScript();
      } else {
        setScriptGenerated(true);
      }
    }, []);

    const generateScript = async () => {
      setLoading(true);
      setError(null);

      try {
        // Safely escape IPEDS data for embedding in template literal
        const ipedsDataJson = JSON.stringify(data.ipedsData)
          .replace(/\\/g, '\\\\')  // Escape backslashes first
          .replace(/`/g, '\\`')     // Escape backticks
          .replace(/\$/g, '\\$');   // Escape dollar signs
        
        // Generate IPEDS placeholder replacements
        const ipedsReplacements = data.ipedsData.brackets.map(bracket => {
          const key = 'Y3_' + bracket.range.replace(/\$/g, '$');
          return `  deck.replaceAllText('{{${key}}}', '${bracket.amount}');`;
        }).join('\n');

        const script = `/**
 * EFA Deck Generator - Enhanced Version
 * Generated: ${new Date().toLocaleString()}
 * Institution State: ${data.institutionState}
 * IPEDS Year: ${data.ipedsData.year}
 * Average Net Price: ${data.ipedsData.averageNetPrice}
 * 
 * ENHANCEMENTS:
 * ✓ Fixed chart copying with proper data references
 * ✓ Automatic chart insertion into slides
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
const INSTITUTION_STATE = '${data.institutionState}';
const AVERAGE_NET_PRICE = '${data.ipedsData.averageNetPrice}';
const IPEDS_DATA = JSON.parse('${ipedsDataJson}');

function generateEFADeck() {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const fileName = ss.getName();
    
    const nameMatch = fileName.match(/^(.+?)[-_](\\d{4})/);
    const institutionName = nameMatch ? nameMatch[1].replace(/[-_]/g, ' ').trim() : fileName;
    const year = nameMatch ? nameMatch[2] : new Date().getFullYear().toString();
    
    const dateMatch = fileName.match(/(\\d{4})-(\\d{2})-(\\d{2})(?:\\s*$|[^0-9])/);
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
      '<h2>✅ Deck Created Successfully!</h2>' +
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
    
    // Get all charts from source sheet BEFORE copying
    const sourceCharts = sourceSheet.getCharts();
    Logger.log('Found ' + sourceCharts.length + ' charts in "' + tabName + '"');
    
    const copiedSheet = sourceSheet.copyTo(targetSS);
    copiedSheet.setName(tabName);
    Logger.log('Imported tab: ' + tabName);
    
    // Now copy and rebuild each chart with updated data references
    copyAndRebuildCharts(sourceSheet, copiedSheet, sourceCharts, sourceSS, targetSS);
  });
  
  Logger.log('All tabs imported successfully');
  configureDataAndGraphsSheet(targetSS);
}

/**
 * Copy charts from source sheet to target sheet and rebuild them
 * to reference data in the target spreadsheet instead of source
 */
function copyAndRebuildCharts(sourceSheet, targetSheet, sourceCharts, sourceSS, targetSS) {
  if (sourceCharts.length === 0) {
    Logger.log('No charts to copy for sheet: ' + targetSheet.getName());
    return;
  }
  
  Logger.log('Copying ' + sourceCharts.length + ' charts to "' + targetSheet.getName() + '"...');
  
  const existingCharts = targetSheet.getCharts();
  existingCharts.forEach(function(chart) {
    targetSheet.removeChart(chart);
  });
  Logger.log('Removed ' + existingCharts.length + ' charts with broken references');
  
  sourceCharts.forEach(function(sourceChart, index) {
    try {
      Logger.log('Processing chart ' + (index + 1) + ' of ' + sourceCharts.length);
      
      const containerInfo = sourceChart.getContainerInfo();
      let newChartBuilder = sourceChart.modify();
      newChartBuilder = newChartBuilder.clearRanges();
      
      const ranges = sourceChart.getRanges();
      Logger.log('Chart has ' + ranges.length + ' data ranges');
      
      ranges.forEach(function(range) {
        const a1Notation = range.getA1Notation();
        Logger.log('  Original range: ' + a1Notation);
        
        try {
          const newRange = targetSheet.getRange(a1Notation);
          newChartBuilder = newChartBuilder.addRange(newRange);
          Logger.log('  Mapped to target range: ' + a1Notation);
        } catch (e) {
          Logger.log('  WARNING: Could not map range ' + a1Notation + ': ' + e.toString());
        }
      });
      
      const newChart = newChartBuilder.build();
      
      if (containerInfo.getAnchorColumn() && containerInfo.getAnchorRow()) {
        targetSheet.insertChart(newChart);
        Logger.log('Successfully copied chart ' + (index + 1));
      } else {
        targetSheet.insertChart(newChart);
        Logger.log('Chart ' + (index + 1) + ' copied without position info');
      }
      
    } catch (e) {
      Logger.log('ERROR copying chart ' + (index + 1) + ': ' + e.toString());
    }
  });
  
  Logger.log('Finished copying charts for "' + targetSheet.getName() + '"');
}

/**
 * Insert charts from spreadsheet into slides
 * Automatic detection using data ranges and chart order
 */
function insertChartsIntoSlides(deck, ss) {
  Logger.log('========================================');
  Logger.log('Starting chart insertion into slides...');
  Logger.log('========================================');
  
  const dataGraphsSheet = ss.getSheetByName('Data and Graphs');
  if (!dataGraphsSheet) {
    Logger.log('WARNING: "Data and Graphs" sheet not found, skipping chart insertion');
    return;
  }
  
  const charts = dataGraphsSheet.getCharts();
  Logger.log('Found ' + charts.length + ' total charts in Data and Graphs sheet');
  
  if (charts.length === 0) {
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
  for (let i = 0; i < charts.length; i++) {
    const chart = charts[i];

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
  Logger.log('  GPA Prospects: ' + (gpaProspectsChart ? 'Chart ' + gpaCharts[0].index : 'NOT FOUND'));
  Logger.log('  GPA Enrollments: ' + (gpaEnrollmentsChart ? 'Chart ' + gpaCharts[1].index : 'NOT FOUND'));
  Logger.log('  State Prospects: ' + (stateProspectsChart ? 'Chart ' + stateCharts[0].index : 'NOT FOUND'));
  Logger.log('  State Enrollments: ' + (stateEnrollmentsChart ? 'Chart ' + stateCharts[1].index : 'NOT FOUND'));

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
  
  Logger.log('========================================');
  Logger.log('Chart insertion complete');
  Logger.log('========================================');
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
${ipedsReplacements}
  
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
`;

        setData({ ...data, generatedScript: script });
        setScriptGenerated(true);
        setLoading(false);
      } catch (err) {
        console.error('Script generation error:', err);
        setError(`Failed to generate script: ${err.message}`);
        setLoading(false);
      }
    };

    const downloadScript = () => {
      const blob = new Blob([data.generatedScript], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `efa-deck-generator-${data.institutionState}-${new Date().getTime()}.gs`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    const copyToClipboard = async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          // Modern clipboard API (works in HTTPS)
          await navigator.clipboard.writeText(data.generatedScript);
          setCopied(true);
          setTimeout(() => setCopied(false), 3000);
        } else {
          // Fallback for non-HTTPS or unsupported browsers
          const textArea = document.createElement('textarea');
          textArea.value = data.generatedScript;
          textArea.style.position = 'fixed';
          textArea.style.left = '-999999px';
          textArea.style.top = '0';
          document.body.appendChild(textArea);
          textArea.focus();
          textArea.select();
          
          try {
            const successful = document.execCommand('copy');
            if (successful) {
              setCopied(true);
              setTimeout(() => setCopied(false), 3000);
            } else {
              alert('Please use the Download button - copy not supported in this browser.');
            }
          } finally {
            document.body.removeChild(textArea);
          }
        }
      } catch (err) {
        console.error('Copy failed:', err);
        alert('Please use the Download button instead - clipboard access denied.');
      }
    };

    return (
      <div className="space-y-6">
        <div className="text-center mb-8">
          <h2 className="text-3xl font-bold text-teal-800 mb-3">
            ✨ Script Generated!
          </h2>
          <p className="text-gray-600 text-lg">
            Your enhanced Google Apps Script is ready with chart copying fix and chart insertion
          </p>
        </div>

        {loading ? (
          <div className="bg-gradient-to-br from-teal-50 to-teal-100 border-2 border-teal-700 rounded-2xl p-12 shadow-lg flex items-center justify-center gap-4">
            <Loader className="animate-spin text-teal-700" size={48} />
            <div>
              <p className="font-bold text-teal-900 text-2xl">Generating enhanced script...</p>
              <p className="text-teal-700 mt-2">Including chart fixes and insertion features</p>
            </div>
          </div>
        ) : scriptGenerated ? (
          <>
            <div className="bg-gradient-to-br from-green-50 to-green-100 border-2 border-green-600 rounded-2xl p-8 shadow-lg">
              <div className="flex items-start gap-4 mb-6">
                <div className="bg-green-600 rounded-full p-3">
                  <CheckCircle className="text-white" size={32} />
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-green-900 mb-2">Success!</h3>
                  <p className="text-green-800 text-lg">
                    Your enhanced EFA Deck Generator script includes:
                  </p>
                  <ul className="mt-3 space-y-2 text-green-800">
                    <li className="flex items-center gap-2">
                      <span className="text-green-600">✓</span>
                      <span>Fixed chart copying with proper data references</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-green-600">✓</span>
                      <span>Automatic % of Names chart insertion</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-green-600">✓</span>
                      <span>Automatic % of Deposits chart insertion</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <span className="text-green-600">✓</span>
                      <span>All original features (data extraction, metrics, etc.)</span>
                    </li>
                  </ul>
                </div>
              </div>

              <div className="bg-white rounded-xl p-6 border border-green-200">
                <div className="mb-6">
                  <h3 className="text-xl font-bold text-teal-900 mb-2">Installation Instructions</h3>
                  <ol className="list-decimal list-inside space-y-3 text-gray-700">
                    <li className="pl-2">Download or copy the .gs file below</li>
                    <li className="pl-2">Open your Google Sheet with client data</li>
                    <li className="pl-2">Go to <strong>Extensions → Apps Script</strong></li>
                    <li className="pl-2">Delete any existing code in the editor</li>
                    <li className="pl-2">Paste the contents of the .gs file</li>
                    <li className="pl-2">Click <strong>Save</strong> (💾 icon)</li>
                    <li className="pl-2">Refresh your Google Sheet</li>
                    <li className="pl-2">Look for the new <strong>"EFA Tools"</strong> menu at the top</li>
                    <li className="pl-2">Click <strong>EFA Tools → Generate Deck</strong> to run the script</li>
                  </ol>
                </div>
                
                <div className="bg-amber-50 border-l-4 border-amber-500 p-4 mb-6">
                  <p className="text-amber-900 font-semibold mb-2">📊 Chart Insertion Setup:</p>
                  <p className="text-amber-800 text-sm">
                    For charts to insert properly, add text boxes to your slide template with:<br/>
                    • <code className="bg-amber-100 px-2 py-1 rounded">{"{{NAMES_CHART}}"}</code> where you want the % of Names pie chart<br/>
                    • <code className="bg-amber-100 px-2 py-1 rounded">{"{{DEPOSITS_CHART}}"}</code> where you want the % of Deposits pie chart
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <button
                  onClick={downloadScript}
                  className="bg-gradient-to-r from-teal-700 to-teal-600 text-white px-6 py-4 rounded-xl hover:from-teal-800 hover:to-teal-700 font-bold shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-3"
                >
                  <Download size={24} />
                  Download .gs File
                </button>

                <button
                  onClick={copyToClipboard}
                  className="bg-gradient-to-r from-orange-600 to-orange-500 text-white px-6 py-4 rounded-xl hover:from-orange-700 hover:to-orange-600 font-bold shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-3"
                >
                  {copied ? (
                    <>
                      <Check size={24} />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy size={24} />
                      Copy Script
                    </>
                  )}
                </button>
              </div>

              <div className="mt-6 bg-amber-50 border border-amber-300 rounded-xl p-4">
                <p className="text-sm text-amber-900">
                  <strong>💡 Required tabs:</strong> Your Google Sheet must have "Niche Crossover Conversion" and "First Source Conversion" tabs.
                </p>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={() => {
                  setData({
                    ipedsData: null,
                    institutionState: null,
                    generatedScript: null,
                    screenshot: null
                  });
                  setCurrentStep(0);
                  setCopied(false);
                }}
                className="flex-1 px-6 py-3 bg-gray-200 text-gray-700 rounded-xl hover:bg-gray-300 font-semibold transition-all"
              >
                ← Generate Another Script
              </button>
            </div>
          </>
        ) : null}

        {error && (
          <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4 flex items-start gap-3">
            <AlertCircle className="text-red-600 flex-shrink-0 mt-1" size={24} />
            <div>
              <p className="font-bold text-red-800 mb-1">Error</p>
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          </div>
        )}
      </div>
    );
  };

  const steps = [Step0, Step1, Step2, Step3];
  const CurrentStepComponent = steps[currentStep];

  return (
    <div className="min-h-screen bg-gradient-to-br from-stone-100 to-stone-200 p-4 sm:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center justify-between mb-3">
            {['Upload', 'Review', 'State', 'Generate'].map((label, idx) => (
              <div key={idx} className="flex flex-col items-center flex-1">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${
                  idx <= currentStep 
                    ? 'bg-gradient-to-r from-teal-700 to-teal-600 text-white shadow-lg' 
                    : 'bg-gray-300 text-gray-600'
                }`}>
                  {idx + 1}
                </div>
                <span className={`text-xs mt-2 font-medium ${
                  idx <= currentStep ? 'text-teal-900' : 'text-gray-500'
                }`}>
                  {label}
                </span>
              </div>
            ))}
          </div>
          <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden">
            <div 
              className="absolute top-0 left-0 h-full bg-gradient-to-r from-teal-700 to-teal-600 transition-all duration-500"
              style={{ width: `${(currentStep / 3) * 100}%` }}
            />
          </div>
        </div>

        <CurrentStepComponent />
      </div>
    </div>
  );
};

export default EFAAgentBuilder;
