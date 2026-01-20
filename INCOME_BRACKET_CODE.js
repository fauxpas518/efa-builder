/**
 * INCOME BRACKET REVENUE CALCULATIONS
 * Add this code to your EFA script to calculate revenue by income bracket
 */

// ============================================================================
// STEP 1: Add this function AFTER extractAllData() function
// ============================================================================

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
  
  // Income brackets we're looking for
  const brackets = {
    'under30k': { label: '<$30k', nqi: 0, np: 0, nstealth: 0 },
    '30to48k': { label: '$30k-$48k', nqi: 0, np: 0, nstealth: 0 },
    '49to75k': { label: '$49k-$75k', nqi: 0, np: 0, nstealth: 0 },
    '76to110k': { label: '$76k-$110k', nqi: 0, np: 0, nstealth: 0 },
    'over110k': { label: '$110k+', nqi: 0, np: 0, nstealth: 0 }
  };
  
  // Parse each row
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const incomeBracket = row[0] ? row[0].toString().trim() : '';
    const nicheType = row[1] ? row[1].toString().trim() : '';
    const enroll = parseFloat(row[7]) || 0; // Column H = index 7
    
    // Match income bracket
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
    
    // Match niche type and add enrollment
    if (nicheType === 'Niche QI') {
      brackets[bracketKey].nqi += enroll;
    } else if (nicheType === 'Niche Prospect') {
      brackets[bracketKey].np += enroll;
    } else if (nicheType === 'Niche Stealth Prospect') {
      brackets[bracketKey].nstealth += enroll;
    }
  }
  
  Logger.log('Income bracket data extracted:');
  Logger.log('  <$30k: NQI=' + brackets.under30k.nqi + ', NP=' + brackets.under30k.np + ', NStealth=' + brackets.under30k.nstealth);
  Logger.log('  $30-48k: NQI=' + brackets['30to48k'].nqi + ', NP=' + brackets['30to48k'].np + ', NStealth=' + brackets['30to48k'].nstealth);
  Logger.log('  $49-75k: NQI=' + brackets['49to75k'].nqi + ', NP=' + brackets['49to75k'].np + ', NStealth=' + brackets['49to75k'].nstealth);
  Logger.log('  $76-110k: NQI=' + brackets['76to110k'].nqi + ', NP=' + brackets['76to110k'].np + ', NStealth=' + brackets['76to110k'].nstealth);
  Logger.log('  $110k+: NQI=' + brackets.over110k.nqi + ', NP=' + brackets.over110k.np + ', NStealth=' + brackets.over110k.nstealth);
  
  return brackets;
}

// ============================================================================
// STEP 2: Update extractAllData() to include income bracket data
// ============================================================================

// IN extractAllData() function, BEFORE the final return statement, ADD:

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
    incomeBrackets: incomeBrackets  // ADD THIS LINE
  };

// ============================================================================
// STEP 3: Add revenue calculation function AFTER calculateMetrics()
// ============================================================================

/**
 * Calculate revenue by income bracket
 * Multiplies net price by enrollments for each bracket and source type
 */
function calculateIncomeBracketRevenue(ipedsData, incomeBrackets) {
  if (!incomeBrackets) {
    Logger.log('No income bracket data available');
    return null;
  }
  
  Logger.log('Calculating income bracket revenue...');
  
  // Parse IPEDS net prices (they come as strings like "$19,389")
  const parsePrice = function(priceStr) {
    if (!priceStr) return 0;
    return parseInt(priceStr.replace(/[$,]/g, '')) || 0;
  };
  
  // IPEDS data should have 5 brackets matching our income brackets
  const netPrices = {
    under30k: parsePrice(ipedsData.brackets[0].amount),
    '30to48k': parsePrice(ipedsData.brackets[1].amount),
    '49to75k': parsePrice(ipedsData.brackets[2].amount),
    '76to110k': parsePrice(ipedsData.brackets[3].amount),
    over110k: parsePrice(ipedsData.brackets[4].amount)
  };
  
  Logger.log('Net prices: <$30k=' + netPrices.under30k + ', $30-48k=' + netPrices['30to48k'] + 
              ', $49-75k=' + netPrices['49to75k'] + ', $76-110k=' + netPrices['76to110k'] + 
              ', $110k+=' + netPrices.over110k);
  
  // Calculate revenue for each bracket and source type
  const revenue = {};
  
  Object.keys(incomeBrackets).forEach(function(bracketKey) {
    const bracket = incomeBrackets[bracketKey];
    const netPrice = netPrices[bracketKey];
    
    revenue[bracketKey] = {
      label: bracket.label,
      netPrice: netPrice,
      nqi: netPrice * bracket.nqi,
      prospects: netPrice * bracket.np,
      stealth: netPrice * bracket.nstealth,
      total: netPrice * (bracket.nqi + bracket.np + bracket.nstealth)
    };
    
    Logger.log(bracket.label + ' revenue: QI=$' + revenue[bracketKey].nqi.toLocaleString() + 
               ', Prospects=$' + revenue[bracketKey].prospects.toLocaleString() + 
               ', Stealth=$' + revenue[bracketKey].stealth.toLocaleString());
  });
  
  // Calculate totals across all brackets
  revenue.totals = {
    nqi: 0,
    prospects: 0,
    stealth: 0,
    grandTotal: 0
  };
  
  Object.keys(incomeBrackets).forEach(function(bracketKey) {
    revenue.totals.nqi += revenue[bracketKey].nqi;
    revenue.totals.prospects += revenue[bracketKey].prospects;
    revenue.totals.stealth += revenue[bracketKey].stealth;
    revenue.totals.grandTotal += revenue[bracketKey].total;
  });
  
  Logger.log('Total revenue: QI=$' + revenue.totals.nqi.toLocaleString() + 
             ', Prospects=$' + revenue.totals.prospects.toLocaleString() + 
             ', Stealth=$' + revenue.totals.stealth.toLocaleString() + 
             ', Grand Total=$' + revenue.totals.grandTotal.toLocaleString());
  
  return revenue;
}

// ============================================================================
// STEP 4: Update generateEFADeck() to calculate revenue
// ============================================================================

// IN generateEFADeck() function, AFTER calculateMetrics(), ADD:

    const metrics = calculateMetrics(data);
    
    // Calculate income bracket revenue
    const incomeBracketRevenue = calculateIncomeBracketRevenue(
      IPEDS_DATA,  // This comes from the agent-embedded IPEDS data
      data.incomeBrackets
    );

// ============================================================================
// STEP 5: Add placeholders to replaceAllPlaceholders() function
// ============================================================================

// AT THE END of replaceAllPlaceholders() function, BEFORE the final Logger.log, ADD:

  // Income Bracket Revenue placeholders
  if (incomeBracketRevenue) {
    Logger.log('Replacing income bracket revenue placeholders...');
    
    const fmt$ = function(num) {
      return '$' + Math.round(num).toLocaleString();
    };
    
    // <$30K bracket
    deck.replaceAllText('{{Income_Under30k_QI}}', fmt$(incomeBracketRevenue.under30k.nqi));
    deck.replaceAllText('{{Income_Under30k_Prospects}}', fmt$(incomeBracketRevenue.under30k.prospects));
    deck.replaceAllText('{{Income_Under30k_Stealth}}', fmt$(incomeBracketRevenue.under30k.stealth));
    
    // $30-48K bracket
    deck.replaceAllText('{{Income_30to48k_QI}}', fmt$(incomeBracketRevenue['30to48k'].nqi));
    deck.replaceAllText('{{Income_30to48k_Prospects}}', fmt$(incomeBracketRevenue['30to48k'].prospects));
    deck.replaceAllText('{{Income_30to48k_Stealth}}', fmt$(incomeBracketRevenue['30to48k'].stealth));
    
    // $49-75K bracket
    deck.replaceAllText('{{Income_49to75k_QI}}', fmt$(incomeBracketRevenue['49to75k'].nqi));
    deck.replaceAllText('{{Income_49to75k_Prospects}}', fmt$(incomeBracketRevenue['49to75k'].prospects));
    deck.replaceAllText('{{Income_49to75k_Stealth}}', fmt$(incomeBracketRevenue['49to75k'].stealth));
    
    // $76-110K bracket
    deck.replaceAllText('{{Income_76to110k_QI}}', fmt$(incomeBracketRevenue['76to110k'].nqi));
    deck.replaceAllText('{{Income_76to110k_Prospects}}', fmt$(incomeBracketRevenue['76to110k'].prospects));
    deck.replaceAllText('{{Income_76to110k_Stealth}}', fmt$(incomeBracketRevenue['76to110k'].stealth));
    
    // $110K+ bracket
    deck.replaceAllText('{{Income_Over110k_QI}}', fmt$(incomeBracketRevenue.over110k.nqi));
    deck.replaceAllText('{{Income_Over110k_Prospects}}', fmt$(incomeBracketRevenue.over110k.prospects));
    deck.replaceAllText('{{Income_Over110k_Stealth}}', fmt$(incomeBracketRevenue.over110k.stealth));
    
    // Totals
    deck.replaceAllText('{{Income_Total_QI}}', fmt$(incomeBracketRevenue.totals.nqi));
    deck.replaceAllText('{{Income_Total_Prospects}}', fmt$(incomeBracketRevenue.totals.prospects));
    deck.replaceAllText('{{Income_Total_Stealth}}', fmt$(incomeBracketRevenue.totals.stealth));
    deck.replaceAllText('{{Income_GrandTotal}}', fmt$(incomeBracketRevenue.totals.grandTotal));
    
    Logger.log('Income bracket revenue placeholders replaced');
  }

// ============================================================================
// STEP 6: Update generateEFADeck() call to pass revenue data
// ============================================================================

// Change this line:
replaceAllPlaceholders(deck, year, fileDate, metrics, data);

// To this:
replaceAllPlaceholders(deck, year, fileDate, metrics, data, incomeBracketRevenue);

// And update the function signature:
function replaceAllPlaceholders(deck, year, fileDate, metrics, data, incomeBracketRevenue) {

// ============================================================================
// PLACEHOLDERS YOU CAN NOW USE IN YOUR SLIDE TEMPLATE
// ============================================================================

/*
QI Revenue by Bracket:
{{Income_Under30k_QI}}
{{Income_30to48k_QI}}
{{Income_49to75k_QI}}
{{Income_76to110k_QI}}
{{Income_Over110k_QI}}
{{Income_Total_QI}}

Prospect Revenue by Bracket:
{{Income_Under30k_Prospects}}
{{Income_30to48k_Prospects}}
{{Income_49to75k_Prospects}}
{{Income_76to110k_Prospects}}
{{Income_Over110k_Prospects}}
{{Income_Total_Prospects}}

Stealth Revenue by Bracket:
{{Income_Under30k_Stealth}}
{{Income_30to48k_Stealth}}
{{Income_49to75k_Stealth}}
{{Income_76to110k_Stealth}}
{{Income_Over110k_Stealth}}
{{Income_Total_Stealth}}

Grand Total:
{{Income_GrandTotal}}
*/
