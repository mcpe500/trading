// Test currency handling for different stocks
const yahooFinance = require('yahoo-finance2').default;
const { DataManager } = require('./utils/dataManager');

async function testCurrencyHandling() {
  console.log('Testing Currency Handling...');
  
  try {
    const dataManager = new DataManager(yahooFinance);
    
    // Test stocks with different currencies
    const testSymbols = [
      { symbol: 'AAPL', name: 'Apple Inc. (USD)' },
      { symbol: 'BBCA.JK', name: 'Bank Central Asia (IDR)' },
      { symbol: 'TLKM.JK', name: 'Telkom Indonesia (IDR)' }
    ];
    
    for (const { symbol, name } of testSymbols) {
      console.log(`\n--- Testing ${name} ---`);
      
      try {
        const quote = await dataManager.getQuote(symbol);
        console.log(`Symbol: ${quote.symbol}`);
        console.log(`Name: ${quote.name}`);
        console.log(`Price: ${quote.price !== null ? quote.price.toFixed(2) : 'N/A'}`);
        console.log(`Currency: ${quote.currency || 'N/A'}`);
        
        // Calculate change percentage if available
        if (quote.price !== null && quote.previousClose !== null) {
          const change = ((quote.price - quote.previousClose) / quote.previousClose * 100).toFixed(2);
          console.log(`Change: ${change}%`);
        }
        
        // Get historical data
        const histData = await dataManager.getHistoricalData(symbol, '1mo');
        console.log(`Historical data points: ${histData.length}`);
        
        if (histData.length > 0) {
          const latest = histData[histData.length - 1];
          console.log(`Latest close: ${latest.close !== null ? latest.close.toFixed(2) : 'N/A'}`);
        }
      } catch (error) {
        console.log(`Error for ${symbol}:`, error.message);
      }
    }
  } catch (error) {
    console.error('Test failed:', error);
  }
}

// Run the test
testCurrencyHandling();